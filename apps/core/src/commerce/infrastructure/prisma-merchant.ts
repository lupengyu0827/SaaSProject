import { storefrontAssetId } from '@saas/contracts';
import type { VisitResponse } from '@saas/contracts';
import type { StoreCampaign, CampaignReport, Offer } from '@saas/contracts';
import { campaign, normalize, terms, uuid } from '../domain/campaign.js';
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
  manage(tenantId: string, actor: string, input?: StoreCampaign): Promise<CampaignReport> {
    return this.run(tenantId, actor, async (tx) => {
      const settings = fields(
        (await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } })).settings,
      );
      let current = campaign(settings);
      if (input !== undefined) {
        const next = normalize(input);
        if (current.revision !== next.revision)
          throw new ConflictException('配置已更新，请重新加载');
        const ids = [...new Set(next.storefront.groups.flatMap((g) => g.productIds))];
        const cats = next.storefront.categories.map((g) => g.id);
        if (
          (await tx.product.count({
            where: { tenantId, id: { in: ids }, deletedAt: null, status: 'active' },
          })) !== ids.length ||
          (await tx.category.count({
            where: { tenantId, id: { in: cats }, deletedAt: null, status: 'active' },
          })) !== cats.length ||
          (await tx.adminUser.count({
            where: {
              tenantId,
              id: { in: next.sellers },
              status: 'active',
              userRoles: { some: { role: { tenantId, code: staffRole } } },
            },
          })) !== next.sellers.length
        )
          throw new ConflictException('商品、分类或员工不可用');
        const images = (store: StoreCampaign['storefront']) => [
          ...new Set(
            [store.banner, store.shareImage, ...store.categories.map((c) => c.icon)].flatMap(
              (value) => storefrontAssetId(value) ?? [],
            ),
          ),
        ];
        const assets = images(next.storefront);
        const removed = images(current.storefront).filter((id) => !assets.includes(id));
        if (assets.length) {
          const attached = await tx.mediaAsset.updateMany({
            where: {
              tenantId,
              purpose: 'storefront',
              id: { in: assets },
              deletedAt: null,
              mimeType: { startsWith: 'image/' },
              status: { in: ['temporary', 'attached'] },
            },
            data: { status: 'attached' },
          });
          if (attached.count !== assets.length)
            throw new ConflictException('店铺图片不可用，请重新上传');
        }
        if (removed.length)
          await tx.mediaAsset.updateMany({
            where: { tenantId, purpose: 'storefront', id: { in: removed }, status: 'attached' },
            data: { status: 'temporary' },
          });
        next.revision++;
        await tx.tenant.update({
          where: { id: tenantId },
          data: {
            settings: {
              ...settings,
              campaign: JSON.parse(JSON.stringify(next)) as Prisma.InputJsonObject,
            },
          },
        });
        await record(tx, tenantId, actor, 'campaign.updated', tenantId, {
          revision: next.revision,
        });
        current = next;
      }
      const visits = await tx.$queryRaw<
        CampaignReport['visits']
      >`SELECT p.name AS product,count(distinct v.customer_id)::int AS visitors,count(*)::int AS views FROM commerce.product_visits v JOIN commerce.products p ON p.id=v.product_id AND p.tenant_id=v.tenant_id WHERE v.tenant_id=${tenantId}::uuid GROUP BY p.id,p.name ORDER BY views DESC LIMIT 100`;
      const sales = await tx.$queryRaw<
        CampaignReport['sales']
      >`SELECT operator_id AS id,(array_agg(operator_name ORDER BY confirmed_at DESC))[1] AS name,count(*)::int AS count,sum(display_price)::text AS amount FROM commerce.private_sale_receipts WHERE tenant_id=${tenantId}::uuid AND product_snapshot->>'sellerName' IS NOT NULL GROUP BY operator_id ORDER BY sum(display_price) DESC`;
      return { ...current, visits, sales };
    });
  }
  private async shopper(tx: Prisma.TransactionClient, tenantId: string, id: string): Promise<void> {
    if (!(await tx.customer.count({ where: { tenantId, id, status: 'active' } })))
      throw new ForbiddenException();
  }
  wallet(tenantId: string, customerId: string, id?: string): Promise<Offer[]> {
    return this.run(tenantId, null, async (tx) => {
      await this.shopper(tx, tenantId, customerId);
      if (id !== undefined) {
        const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
        const offer = campaign(tenant.settings).storefront.offers.find((o) => o.id === id);
        if (!offer || fields(tenant.settings).storeOpen === false)
          throw new ConflictException('不可领取');
        const added = await tx.couponClaim.createMany({
          data: [{ tenantId, customerId, offerId: id, terms: { ...offer } }],
          skipDuplicates: true,
        });
        if (added.count)
          await record(
            tx,
            tenantId,
            customerId,
            'coupon.claimed',
            customerId,
            { offerId: id },
            'customer',
          );
      }
      return (
        await tx.couponClaim.findMany({ where: { tenantId, customerId, orderId: null } })
      ).map((c) => terms(c.terms as unknown as Offer));
    });
  }
  visit(tenantId: string, customerId: string, id: string): Promise<VisitResponse> {
    return this.run(tenantId, null, async (tx) => {
      await this.shopper(tx, tenantId, customerId);
      const productId = uuid(id);
      if (
        !(await tx.product.count({
          where: { tenantId, id: productId, status: 'active', deletedAt: null },
        }))
      )
        throw new ForbiddenException();
      const minute = new Date(Math.floor(Date.now() / 60000) * 60000);
      const result = await tx.productVisit.createMany({
        data: [{ tenantId, customerId, productId, minute }],
        skipDuplicates: true,
      });
      return { recorded: result.count > 0 };
    });
  }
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
  actorType = 'merchant',
): Promise<void> {
  const kind = action.split('.')[0]!;
  await tx.auditLog.create({
    data: {
      tenantId,
      actorId,
      actorType,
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
