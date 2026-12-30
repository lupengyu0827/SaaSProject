import { ConflictException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { MerchantStore, StaffInput, MerchantOverview, StaffMember } from '@saas/contracts';
import { hashPassword } from '../../auth/password-hasher.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/index.js';
import { MerchantPort } from '../domain/ports/merchant.port.js';

const staffRole = 'store_staff';
function fields(value: Prisma.JsonValue): Prisma.JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
@Injectable()
export class PrismaMerchant extends MerchantPort {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {
    super();
  }
  private run<T>(
    tenantId: string,
    actorId: string | null,
    task: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      if (actorId !== null) {
        const owner =
          actorId &&
          (await tx.adminUser.findFirst({
            where: {
              tenantId,
              id: actorId,
              status: 'active',
              userRoles: { some: { role: { tenantId, code: 'owner' } } },
            },
          }));
        if (!owner) throw new ForbiddenException('仅店主可管理');
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${tenantId + ':settings'},0))`;
      }
      return task(tx);
    });
  }
  overview(tenantId: string): Promise<MerchantOverview> {
    return this.run(tenantId, null, async (tx) => {
      const day = 86400000,
        offset = 8 * 3600000;
      const gte = new Date(Math.floor((Date.now() + offset) / day) * day - offset);
      const sales = (
        today: boolean,
      ): Promise<{ _count: number; _sum: { displayPrice: Prisma.Decimal | null } }> =>
        tx.privateSaleReceipt.aggregate({
          where: { tenantId, ...(today && { confirmedAt: { gte } }) },
          _sum: { displayPrice: true },
          _count: true,
        });
      const [today, total, todayOrders, awaitingShipment, newIntents] = await Promise.all([
        sales(true),
        sales(false),
        tx.order.count({ where: { tenantId, createdAt: { gte } } }),
        tx.order.count({ where: { tenantId, status: 'paid' } }),
        tx.purchaseIntent.count({ where: { tenantId, status: 'new' } }),
      ]);
      return {
        todayAmount: today._sum.displayPrice?.toFixed(2) ?? '0.00',
        todaySales: today._count,
        totalAmount: total._sum.displayPrice?.toFixed(2) ?? '0.00',
        totalSales: total._count,
        todayOrders,
        awaitingShipment,
        newIntents,
      };
    });
  }
  store(tenantId: string, actorId: string, input?: MerchantStore): Promise<MerchantStore> {
    return this.run(tenantId, actorId, async (tx) => {
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const settings = fields(tenant.settings);
      if (!input) return { name: tenant.name, open: settings.storeOpen !== false };
      const name = input.name.trim();
      if (!name || typeof input.open !== 'boolean')
        throw new ConflictException('请填写店名和营业状态');
      const result = { name, open: input.open };
      await tx.tenant.update({
        where: { id: tenantId },
        data: { name, settings: { ...settings, storeOpen: input.open } },
      });
      await record(tx, tenantId, actorId, 'store.updated', tenantId, result);
      return result;
    });
  }
  staff(tenantId: string, actorId: string, command?: StaffInput | string): Promise<StaffMember[]> {
    return this.run(tenantId, actorId, async (tx) => {
      const where = {
        tenantId,
        userRoles: {
          some: { role: { tenantId, code: { notIn: ['owner', 'platform_admin'] } } },
          none: { role: { code: { in: ['owner', 'platform_admin'] } } },
        },
      };
      if (typeof command === 'string') {
        const changed = await tx.adminUser.updateMany({
          where: { ...where, id: command, status: 'active' },
          data: { status: 'disabled' },
        });
        if (!changed.count) throw new ConflictException('员工不存在或已停用');
        await tx.refreshSession.updateMany({
          where: { userId: command, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await record(tx, tenantId, actorId, 'staff.disabled', command, { status: 'disabled' });
      } else if (command) {
        const tenant = await tx.tenant.findUniqueOrThrow({
          where: { id: tenantId },
          include: { plan: true },
        });
        const limit = fields(tenant.plan?.quotas ?? null).staffs;
        const count = await tx.adminUser.count({
          where: { tenantId, status: 'active', userRoles: { none: { role: { code: 'owner' } } } },
        });
        if (typeof limit !== 'number' || (limit !== -1 && count >= limit))
          throw new ConflictException('员工名额不足');
        const email = command.email.trim().toLowerCase(),
          displayName = command.displayName.trim();
        if (!displayName || (await tx.adminUser.findFirst({ where: { tenantId, email } })))
          throw new ConflictException('姓名为空或邮箱已使用');
        const keys = [
          'products.read',
          'products.write',
          'inventory.read',
          'inventory.write',
          'orders.read',
          'shipments.read',
          'shipments.write',
        ];
        const permissions = await tx.permission.findMany({ where: { key: { in: keys } } });
        if (permissions.length !== keys.length) throw new ConflictException('请先初始化角色权限');
        const role = await tx.role.upsert({
          where: { tenantId_code: { tenantId, code: staffRole } },
          update: {},
          create: {
            tenantId,
            code: staffRole,
            name: '门店员工',
            isSystem: true,
            permissions: { createMany: { data: permissions.map((p) => ({ permissionId: p.id })) } },
          },
        });
        const user = await tx.adminUser.create({
          data: {
            tenantId,
            email,
            displayName,
            passwordHash: await hashPassword(command.password),
            userRoles: { create: { roleId: role.id } },
          },
        });
        await record(tx, tenantId, actorId, 'staff.created', user.id, { status: 'active' });
      }
      return tx.adminUser.findMany({
        where,
        select: { id: true, email: true, displayName: true, status: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}
async function record(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  action: string,
  id: string,
  payload: Prisma.InputJsonObject,
): Promise<void> {
  const kind = action.split('.')[0]!;
  await tx.auditLog.create({
    data: {
      tenantId,
      actorId,
      actorType: 'merchant',
      action,
      resourceType: kind,
      resourceId: id,
      diff: payload,
    },
  });
  await tx.domainEventOutbox.create({
    data: { tenantId, aggregateType: kind, aggregateId: id, eventType: action, payload },
  });
}
