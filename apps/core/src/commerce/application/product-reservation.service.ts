/** 人工锁单应用服务：锁单记录与库存 lock/unlock 流水始终在同一事务内。 */
import { createHash, randomUUID } from 'node:crypto';

import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CancelProductReservationRequest,
  CreateProductReservationRequest,
  InventoryBalanceResponse,
  ProductReservationListQuery,
  ProductReservationListResponse,
  ProductReservationResponse,
  UpdateProductReservationRequest,
} from '@saas/contracts';
import { ProductReservationErrorCode } from '@saas/contracts';

import { Prisma } from '../../generated/prisma/index.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import { calculateInventoryBalance } from '../domain/inventory.rules.js';

const MONEY = /^\d{1,10}(?:\.\d{1,2})?$/;

@Injectable()
export class ProductReservationService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  create(
    tenantId: string,
    actorId: string,
    input: CreateProductReservationRequest,
  ): Promise<ProductReservationResponse> {
    validateCreate(input);
    const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    return this.prisma.$transaction(
      async (tx) => {
        await this.tenant(tx, tenantId);
        const existing = await tx.productReservation.findUnique({
          where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: input.idempotencyKey } },
          include: responseInclude,
        });
        if (existing) {
          if (existing.requestFingerprint !== fingerprint)
            throw conflict(40915, '幂等键已被不同锁单请求使用');
          return response(existing);
        }
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${input.variantId}`}, 0))`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${input.productId}:private-sale`}, 0))`;
        const product = await tx.product.findFirst({
          where: { id: input.productId, tenantId, deletedAt: null, status: { not: 'sold' } },
          include: { variants: { where: { id: input.variantId, deletedAt: null } } },
        });
        if (!product)
          throw new NotFoundException({
            code: ProductReservationErrorCode.PRODUCT_NOT_FOUND,
            message: '商品不存在',
          });
        if (!product.variants.length)
          throw new NotFoundException({
            code: ProductReservationErrorCode.VARIANT_NOT_FOUND,
            message: '商品规格不存在',
          });
        const balance = await this.balance(tx, tenantId, input.variantId);
        if (balance.available < input.quantity)
          throw conflict(ProductReservationErrorCode.INSUFFICIENT_STOCK, '可售库存不足');
        const actor = await tx.adminUser.findFirst({
          where: { id: actorId, tenantId, status: 'active' },
          select: { displayName: true },
        });
        const salesperson = input.salespersonId
          ? await this.salesperson(tx, tenantId, input.salespersonId)
          : null;
        await this.assertReceiptMedia(tx, tenantId, input.receiptMediaIds);
        const reservation = await tx.productReservation.create({
          data: {
            tenantId,
            reservationNo: `RES-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`,
            idempotencyKey: input.idempotencyKey,
            requestFingerprint: fingerprint,
            productId: input.productId,
            variantId: input.variantId,
            quantity: input.quantity,
            lockedBy: actorId,
            lockedByName: actor?.displayName,
            expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
            customerSnapshot: input.customerSnapshot as Prisma.InputJsonValue | undefined,
            reason: input.reason?.trim(),
            depositDeclaredAmount: input.depositDeclaredAmount,
            depositStatus: input.depositStatus,
            expectedDealAt: input.expectedDealAt ? new Date(input.expectedDealAt) : null,
            salespersonId: salesperson?.id,
            salespersonName: salesperson?.displayName,
            expectedDealAmount: input.expectedDealAmount,
            deliveryAddress: input.deliveryAddress?.trim(),
            receiptMediaIds: input.receiptMediaIds ?? [],
          },
          include: responseInclude,
        });
        await tx.inventoryTransaction.create({
          data: {
            tenantId,
            variantId: input.variantId,
            type: 'lock',
            qtyChange: -input.quantity,
            referenceType: 'product_reservation',
            referenceId: reservation.id,
            reason: input.reason?.trim() || '人工锁单',
            operatorId: actorId,
          },
        });
        await this.record(tx, tenantId, actorId, reservation.id, 'product.reservation.created');
        return response(reservation);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 },
    );
  }

  list(
    tenantId: string,
    actorId: string,
    query: ProductReservationListQuery,
  ): Promise<ProductReservationListResponse> {
    const page = Math.max(Number(query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(query.pageSize) || 20, 1), 100);
    return this.prisma.$transaction(async (tx) => {
      await this.tenant(tx, tenantId);
      const where: Prisma.ProductReservationWhereInput = {
        productId: query.productId,
        tenantId,
        status: query.status && query.status !== 'all' ? query.status : undefined,
        depositStatus: query.depositStatus,
        lockedAt: {
          gte: query.lockedStartAt ? new Date(query.lockedStartAt) : undefined,
          lte: query.lockedEndAt ? new Date(query.lockedEndAt) : undefined,
        },
        product: {
          categoryId: query.categoryId,
          OR: query.keyword
            ? [
                { name: { contains: query.keyword, mode: 'insensitive' } },
                { description: { contains: query.keyword, mode: 'insensitive' } },
                { code: { contains: query.keyword, mode: 'insensitive' } },
                { intake: { uniqueCode: { contains: query.keyword, mode: 'insensitive' } } },
              ]
            : undefined,
        },
        OR: query.lockedBy
          ? [
              { lockedBy: isUuid(query.lockedBy) ? query.lockedBy : undefined },
              { lockedByName: { contains: query.lockedBy, mode: 'insensitive' } },
            ]
          : undefined,
      };
      const expiringAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const [total, rows, activeCount, myActiveCount, depositPendingCount, expiringSoonCount] =
        await Promise.all([
          tx.productReservation.count({ where }),
          tx.productReservation.findMany({
            where,
            include: responseInclude,
            orderBy: orderBy(query),
            skip: (page - 1) * pageSize,
            take: pageSize,
          }),
          tx.productReservation.count({ where: { tenantId, status: 'active' } }),
          tx.productReservation.count({ where: { tenantId, status: 'active', lockedBy: actorId } }),
          tx.productReservation.count({
            where: {
              tenantId,
              status: 'active',
              OR: [{ depositStatus: null }, { depositStatus: 'unpaid' }],
            },
          }),
          tx.productReservation.count({
            where: { tenantId, status: 'active', expiresAt: { gt: new Date(), lte: expiringAt } },
          }),
        ]);
      return {
        list: rows.map(response),
        total,
        summary: { activeCount, myActiveCount, depositPendingCount, expiringSoonCount },
      };
    });
  }

  get(tenantId: string, id: string): Promise<ProductReservationResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.tenant(tx, tenantId);
      const reservation = await tx.productReservation.findFirst({
        where: { id, tenantId },
        include: responseInclude,
      });
      if (!reservation)
        throw new NotFoundException({
          code: ProductReservationErrorCode.RESERVATION_NOT_FOUND,
          message: '锁单不存在',
        });
      return response(reservation);
    });
  }

  update(
    tenantId: string,
    actorId: string,
    id: string,
    input: UpdateProductReservationRequest,
  ): Promise<ProductReservationResponse> {
    validateUpdate(input);
    return this.prisma.$transaction(async (tx) => {
      await this.tenant(tx, tenantId);
      const current = await tx.productReservation.findFirst({ where: { id, tenantId } });
      if (!current)
        throw new NotFoundException({
          code: ProductReservationErrorCode.RESERVATION_NOT_FOUND,
          message: '锁单不存在',
        });
      if (current.status !== 'active')
        throw conflict(ProductReservationErrorCode.VERSION_CONFLICT, '仅有效锁单允许修改');
      const salesperson = input.salespersonId
        ? await this.salesperson(tx, tenantId, input.salespersonId)
        : undefined;
      await this.assertReceiptMedia(tx, tenantId, input.receiptMediaIds);
      const changed = await tx.productReservation.updateMany({
        where: { id, tenantId, status: 'active', version: input.version },
        data: {
          salespersonId: salesperson?.id,
          salespersonName: salesperson?.displayName,
          depositDeclaredAmount: input.depositDeclaredAmount,
          expectedDealAmount: input.expectedDealAmount,
          deliveryAddress: input.deliveryAddress?.trim(),
          receiptMediaIds: input.receiptMediaIds,
          reason: input.reason?.trim(),
          version: { increment: 1 },
        },
      });
      if (changed.count !== 1)
        throw conflict(ProductReservationErrorCode.VERSION_CONFLICT, '锁单版本已变化，请刷新重试');
      await this.record(tx, tenantId, actorId, id, 'product.reservation.updated');
      const updated = await tx.productReservation.findFirst({
        where: { id, tenantId },
        include: responseInclude,
      });
      if (!updated) throw new NotFoundException('锁单不存在');
      return response(updated);
    });
  }

  cancel(
    tenantId: string,
    actorId: string,
    id: string,
    input: CancelProductReservationRequest,
  ): Promise<ProductReservationResponse> {
    if (!input.reason.trim() || input.reason.trim().length > 200)
      throw new ConflictException('取消原因长度必须为 1 到 200 个字符');
    return this.release(tenantId, actorId, id, input.version, 'canceled', input.reason.trim());
  }

  async expireDue(tenantId: string, limit = 100): Promise<number> {
    const ids = await this.prisma.$transaction(async (tx) => {
      await this.tenant(tx, tenantId);
      return tx.productReservation.findMany({
        where: { tenantId, status: 'active', expiresAt: { lte: new Date() } },
        select: { id: true, version: true },
        orderBy: { expiresAt: 'asc' },
        take: Math.min(Math.max(limit, 1), 100),
      });
    });
    let expired = 0;
    for (const item of ids) {
      try {
        await this.release(tenantId, null, item.id, item.version, 'expired', '锁单到期自动释放');
        expired += 1;
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
      }
    }
    return expired;
  }

  private release(
    tenantId: string,
    actorId: string | null,
    id: string,
    version: number,
    target: 'canceled' | 'expired',
    reason: string,
  ): Promise<ProductReservationResponse> {
    return this.prisma.$transaction(
      async (tx) => {
        await this.tenant(tx, tenantId);
        const current = await tx.productReservation.findFirst({
          where: { id, tenantId },
          include: responseInclude,
        });
        if (!current) throw new NotFoundException('锁单不存在');
        if (current.status === target) return response(current);
        if (current.status !== 'active')
          throw conflict(statusCode(current.status), `锁单已${statusText(current.status)}`);
        if (current.version !== version)
          throw conflict(
            ProductReservationErrorCode.VERSION_CONFLICT,
            '锁单版本已变化，请刷新重试',
          );
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${current.variantId}`}, 0))`;
        const changed = await tx.productReservation.updateMany({
          where: { id, tenantId, status: 'active', version },
          data: {
            status: target,
            canceledAt: target === 'canceled' ? new Date() : undefined,
            canceledBy: target === 'canceled' ? actorId : undefined,
            cancelReason: reason,
            version: { increment: 1 },
          },
        });
        if (changed.count !== 1)
          throw conflict(
            ProductReservationErrorCode.VERSION_CONFLICT,
            '锁单版本已变化，请刷新重试',
          );
        await tx.inventoryTransaction.create({
          data: {
            tenantId,
            variantId: current.variantId,
            type: 'unlock',
            qtyChange: current.quantity,
            referenceType: 'product_reservation',
            referenceId: current.id,
            reason,
            operatorId: actorId,
          },
        });
        await this.record(tx, tenantId, actorId, id, `product.reservation.${target}`);
        const updated = await tx.productReservation.findFirst({
          where: { id, tenantId },
          include: responseInclude,
        });
        if (!updated) throw new NotFoundException('锁单不存在');
        return response(updated);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 },
    );
  }

  private async balance(
    tx: Prisma.TransactionClient,
    tenantId: string,
    variantId: string,
  ): Promise<InventoryBalanceResponse> {
    const entries = await tx.inventoryTransaction.findMany({
      where: { tenantId, variantId },
      select: { type: true, qtyChange: true },
    });
    return calculateInventoryBalance(variantId, entries);
  }

  private async salesperson(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
  ): Promise<{ id: string; displayName: string }> {
    const employee = await tx.adminUser.findFirst({
      where: { id, tenantId, status: 'active' },
      select: { id: true, displayName: true },
    });
    if (!employee) throw new NotFoundException('销售人员不存在或不属于当前租户');
    return employee;
  }

  private async assertReceiptMedia(
    tx: Prisma.TransactionClient,
    tenantId: string,
    ids?: string[],
  ): Promise<void> {
    if (ids === undefined) return;
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length || ids.length > 9)
      throw new ConflictException('凭证媒体不能重复且最多 9 张');
    const count = await tx.mediaAsset.count({
      where: {
        id: { in: uniqueIds },
        tenantId,
        purpose: 'receipt',
        status: { in: ['confirmed', 'attached'] },
        mimeType: { in: ['image/jpeg', 'image/png', 'image/webp'] },
        deletedAt: null,
      },
    });
    if (count !== uniqueIds.length) throw new ConflictException('凭证媒体无效或不属于当前租户');
    if (uniqueIds.length)
      await tx.mediaAsset.updateMany({
        where: { id: { in: uniqueIds }, tenantId },
        data: { status: 'attached' },
      });
  }

  private tenant(tx: Prisma.TransactionClient, tenantId: string): Promise<number> {
    return tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
  }

  private async record(
    tx: Prisma.TransactionClient,
    tenantId: string,
    actorId: string | null,
    id: string,
    eventType: string,
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        tenantId,
        actorId,
        actorType: actorId ? 'admin' : 'system',
        action: eventType,
        resourceType: 'product_reservation',
        resourceId: id,
      },
    });
    await tx.domainEventOutbox.create({
      data: {
        tenantId,
        aggregateType: 'product_reservation',
        aggregateId: id,
        eventType,
        payload: { reservationId: id },
      },
    });
  }
}

const responseInclude = {
  product: {
    include: {
      images: { where: { deletedAt: null }, orderBy: { sortOrder: 'asc' as const } },
      variants: { where: { deletedAt: null }, include: { inventoryTransactions: true } },
    },
  },
} as const;
type ReservationRow = Prisma.ProductReservationGetPayload<{ include: typeof responseInclude }>;

function response(row: ReservationRow): ProductReservationResponse {
  const prices = row.product.variants.map((item) => item.price.toFixed(2));
  return {
    id: row.id,
    tenantId: row.tenantId,
    reservationNo: row.reservationNo,
    productId: row.productId,
    variantId: row.variantId,
    quantity: row.quantity,
    status: row.status as ProductReservationResponse['status'],
    lockedBy: row.lockedBy,
    lockedByName: row.lockedByName,
    lockedAt: row.lockedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    customerSnapshot: row.customerSnapshot as ProductReservationResponse['customerSnapshot'],
    reason: row.reason,
    depositDeclaredAmount: row.depositDeclaredAmount?.toFixed(2) ?? null,
    depositStatus: row.depositStatus as ProductReservationResponse['depositStatus'],
    expectedDealAt: row.expectedDealAt?.toISOString() ?? null,
    salespersonId: row.salespersonId,
    salespersonName: row.salespersonName,
    expectedDealAmount: row.expectedDealAmount?.toFixed(2) ?? null,
    deliveryAddress: row.deliveryAddress,
    receiptMediaIds: Array.isArray(row.receiptMediaIds)
      ? row.receiptMediaIds.filter((id): id is string => typeof id === 'string')
      : [],
    convertedIntentId: row.convertedIntentId,
    convertedOrderId: row.convertedOrderId,
    canceledAt: row.canceledAt?.toISOString() ?? null,
    canceledBy: row.canceledBy,
    cancelReason: row.cancelReason,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    product: {
      id: row.product.id,
      name: row.product.name,
      code: row.product.code,
      primaryImage:
        row.product.images.find((item) => item.isPrimary)?.url ??
        row.product.images[0]?.url ??
        null,
      minimumPrice: prices.length
        ? prices.reduce((a, b) => (Number(a) <= Number(b) ? a : b))
        : '0.00',
      maximumPrice: prices.length
        ? prices.reduce((a, b) => (Number(a) >= Number(b) ? a : b))
        : '0.00',
    },
  };
}

function validateCreate(input: CreateProductReservationRequest): void {
  if (input.idempotencyKey.trim().length < 8 || input.idempotencyKey.length > 100)
    throw new ConflictException('幂等键长度必须为 8 到 100 个字符');
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0)
    throw new ConflictException('锁单数量必须为正整数');
  if (input.depositDeclaredAmount !== undefined && !MONEY.test(input.depositDeclaredAmount))
    throw new ConflictException('定金金额格式无效');
  if (input.expectedDealAmount !== undefined && !MONEY.test(input.expectedDealAmount))
    throw new ConflictException('预计成交金额格式无效');
  if (input.deliveryAddress && input.deliveryAddress.trim().length > 500)
    throw new ConflictException('收货地址最多 500 个字符');
  if (input.reason && input.reason.trim().length > 200)
    throw new ConflictException('锁单备注最多 200 个字符');
  if (input.expiresAt && new Date(input.expiresAt).getTime() <= Date.now())
    throw new ConflictException('锁单到期时间必须晚于当前时间');
}
function validateUpdate(input: UpdateProductReservationRequest): void {
  if (!Number.isSafeInteger(input.version) || input.version < 0)
    throw new ConflictException('锁单版本无效');
  if (input.depositDeclaredAmount !== undefined && !MONEY.test(input.depositDeclaredAmount))
    throw new ConflictException('定金金额格式无效');
  if (input.expectedDealAmount !== undefined && !MONEY.test(input.expectedDealAmount))
    throw new ConflictException('预计成交金额格式无效');
  if (input.deliveryAddress && input.deliveryAddress.trim().length > 500)
    throw new ConflictException('收货地址最多 500 个字符');
  if (input.reason && input.reason.trim().length > 200)
    throw new ConflictException('锁单备注最多 200 个字符');
}
function conflict(code: number, message: string): ConflictException {
  return new ConflictException({ code, message });
}
function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function statusCode(status: string): number {
  return status === 'converted'
    ? ProductReservationErrorCode.ALREADY_CONVERTED
    : status === 'expired'
      ? ProductReservationErrorCode.ALREADY_EXPIRED
      : ProductReservationErrorCode.ALREADY_CANCELED;
}
function statusText(status: string): string {
  return status === 'converted' ? '转成交' : status === 'expired' ? '过期' : '取消';
}
function orderBy(
  query: ProductReservationListQuery,
): Prisma.ProductReservationOrderByWithRelationInput[] {
  const direction = query.sortOrder ?? 'desc';
  if (query.sortBy === 'expectedDealAt')
    return [{ expectedDealAt: { sort: direction, nulls: 'last' } }, { id: 'desc' }];
  if (query.sortBy === 'updatedAt') return [{ updatedAt: direction }, { id: 'desc' }];
  return [{ lockedAt: direction }, { id: 'desc' }];
}
