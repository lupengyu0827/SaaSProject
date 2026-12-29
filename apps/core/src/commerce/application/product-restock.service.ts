import { createHash } from 'node:crypto';

import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateProductRestockRequest,
  InventoryBalanceResponse,
  ProductRestockResponse,
} from '@saas/contracts';
import { ProductRestockErrorCode } from '@saas/contracts';

import { Prisma } from '../../generated/prisma/index.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import { calculateInventoryBalance } from '../domain/inventory.rules.js';

const MONEY = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

@Injectable()
export class ProductRestockService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  create(
    tenantId: string,
    actorId: string,
    productId: string,
    input: CreateProductRestockRequest,
  ): Promise<ProductRestockResponse> {
    validate(input);
    const fingerprint = fingerprintOf(input);
    return this.prisma.$transaction(
      async (tx) => {
        await this.tenant(tx, tenantId);
        const existing = await tx.productRestock.findUnique({
          where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: input.idempotencyKey } },
        });
        if (existing) {
          if (existing.requestFingerprint !== fingerprint)
            throw conflict(
              ProductRestockErrorCode.IDEMPOTENCY_CONFLICT,
              '幂等键已被不同重新入库请求使用',
            );
          return this.response(tx, tenantId, existing);
        }

        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${input.variantId}`}, 0))`;
        const product = await tx.product.findFirst({
          where: { id: productId, tenantId, deletedAt: null },
          include: { variants: { where: { id: input.variantId, deletedAt: null } } },
        });
        if (!product) throw new NotFoundException('商品不存在');
        if (!product.variants.length)
          throw new NotFoundException({
            code: ProductRestockErrorCode.INVALID_RELATION,
            message: '商品规格不存在或不属于该商品',
          });
        if (product.status === 'draft')
          throw conflict(ProductRestockErrorCode.INVALID_STATUS, '草稿商品不能重新入库');
        if (product.version !== input.version)
          throw conflict(ProductRestockErrorCode.VERSION_CONFLICT, '商品已被其他操作修改，请刷新后重试');

        const [operator, appraiser, recycler, recyclingType] = await Promise.all([
          this.employee(tx, tenantId, actorId, '操作人'),
          input.appraiserEmployeeId
            ? this.employee(tx, tenantId, input.appraiserEmployeeId, '鉴定人员')
            : null,
          input.recyclingEmployeeId
            ? this.employee(tx, tenantId, input.recyclingEmployeeId, '回收人员')
            : null,
          input.recyclingTypeId
            ? tx.recyclingType.findFirst({
                where: { id: input.recyclingTypeId, tenantId, status: 'active' },
                select: { id: true },
              })
            : null,
        ]);
        if (input.recyclingTypeId && !recyclingType)
          throw new NotFoundException({
            code: ProductRestockErrorCode.INVALID_RELATION,
            message: '回收类型不存在或不属于当前租户',
          });
        await this.assertReceiptMedia(tx, tenantId, input.receiptMediaIds);

        const restock = await tx.productRestock.create({
          data: {
            tenantId,
            productId,
            variantId: input.variantId,
            idempotencyKey: input.idempotencyKey,
            requestFingerprint: fingerprint,
            action: input.action,
            quantity: input.quantity,
            totalCostPrice: input.totalCostPrice,
            storageLocation: input.storageLocation?.trim() || null,
            appraiserEmployeeId: appraiser?.id,
            appraiserName: appraiser?.displayName,
            recyclingTypeId: recyclingType?.id,
            recyclingEmployeeId: recycler?.id,
            recyclingEmployeeName: recycler?.displayName,
            recyclingNotes: input.recyclingNotes?.trim(),
            recycledAt: input.recycledAt ? new Date(input.recycledAt) : null,
            receiptMediaIds: input.receiptMediaIds ?? [],
            reason: input.reason?.trim(),
            operatorId: actorId,
            operatorName: operator.displayName,
          },
        });
        await tx.inventoryTransaction.create({
          data: {
            tenantId,
            variantId: input.variantId,
            type: 'in',
            qtyChange: input.quantity,
            referenceType: 'product_restock',
            referenceId: restock.id,
            reason: input.reason?.trim() || '商品重新入库',
            operatorId: actorId,
          },
        });
        const nextStatus = input.action === 'stock_and_publish' ? 'active' : 'archived';
        const updated = await tx.product.updateMany({
          where: { id: productId, tenantId, version: input.version, deletedAt: null },
          data: {
            status: nextStatus,
            ...(input.storageLocation !== undefined
              ? { storageLocation: input.storageLocation.trim() || null }
              : {}),
            updatedBy: actorId,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1)
          throw conflict(ProductRestockErrorCode.VERSION_CONFLICT, '商品已被其他操作修改，请刷新后重试');

        await this.record(tx, tenantId, actorId, productId, restock.id, input);
        return this.response(tx, tenantId, restock, input.version + 1);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 },
    );
  }

  private async response(
    tx: Prisma.TransactionClient,
    tenantId: string,
    row: {
      id: string;
      productId: string;
      variantId: string;
      quantity: number;
      action: string;
      totalCostPrice: Prisma.Decimal | null;
      storageLocation: string | null;
      stockedAt: Date;
      operatorId: string;
      operatorName: string | null;
    },
    productVersion?: number,
  ): Promise<ProductRestockResponse> {
    const [balance, product] = await Promise.all([
      this.balance(tx, tenantId, row.variantId),
      tx.product.findFirstOrThrow({
        where: { id: row.productId, tenantId },
        select: { version: true, storageLocation: true },
      }),
    ]);
    return {
      id: row.id,
      productId: row.productId,
      variantId: row.variantId,
      quantity: row.quantity,
      action: row.action as ProductRestockResponse['action'],
      status: row.action === 'stock_and_publish' ? 'published' : 'stocked',
      totalCostPrice: row.totalCostPrice?.toFixed(2) ?? null,
      storageLocation: product.storageLocation,
      stockQty: balance.onHand,
      availableStockQty: balance.available,
      productVersion: productVersion ?? product.version,
      stockedAt: row.stockedAt.toISOString(),
      operator: { id: row.operatorId, displayName: row.operatorName },
    };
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

  private async employee(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
    label: string,
  ): Promise<{ id: string; displayName: string }> {
    const row = await tx.adminUser.findFirst({
      where: { id, tenantId, status: 'active' },
      select: { id: true, displayName: true },
    });
    if (!row)
      throw new NotFoundException({
        code: ProductRestockErrorCode.INVALID_RELATION,
        message: `${label}不存在或不属于当前租户`,
      });
    return row;
  }

  private async assertReceiptMedia(
    tx: Prisma.TransactionClient,
    tenantId: string,
    ids?: string[],
  ): Promise<void> {
    if (ids === undefined) return;
    const uniqueIds = [...new Set(ids)];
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
    if (count !== uniqueIds.length)
      throw conflict(ProductRestockErrorCode.INVALID_MEDIA, '凭证媒体无效或不属于当前租户');
    if (uniqueIds.length)
      await tx.mediaAsset.updateMany({
        where: { id: { in: uniqueIds }, tenantId },
        data: { status: 'attached' },
      });
  }

  private async record(
    tx: Prisma.TransactionClient,
    tenantId: string,
    actorId: string,
    productId: string,
    restockId: string,
    input: CreateProductRestockRequest,
  ): Promise<void> {
    const payload: Prisma.InputJsonValue = {
      restockId,
      variantId: input.variantId,
      quantity: input.quantity,
      action: input.action,
    };
    await tx.auditLog.create({
      data: {
        tenantId,
        actorId,
        actorType: 'merchant',
        action: 'product.restocked',
        resourceType: 'product',
        resourceId: productId,
        diff: payload,
      },
    });
    await tx.domainEventOutbox.create({
      data: {
        tenantId,
        aggregateType: 'product',
        aggregateId: productId,
        eventType: 'product.restocked',
        payload,
      },
    });
    if (input.action === 'stock_and_publish') {
      const lifecyclePayload: Prisma.InputJsonValue = {
        restockId,
        source: 'product_restock',
      };
      await tx.auditLog.create({
        data: {
          tenantId,
          actorId,
          actorType: 'merchant',
          action: 'product.relisted',
          resourceType: 'product',
          resourceId: productId,
          diff: lifecyclePayload,
        },
      });
      await tx.domainEventOutbox.create({
        data: {
          tenantId,
          aggregateType: 'product',
          aggregateId: productId,
          eventType: 'product.relisted',
          payload: lifecyclePayload,
        },
      });
    }
  }

  private tenant(tx: Prisma.TransactionClient, tenantId: string): Promise<number> {
    return tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
  }
}

function validate(input: CreateProductRestockRequest): void {
  if (input.idempotencyKey.trim().length < 8 || input.idempotencyKey.length > 100)
    throw new ConflictException('幂等键长度必须为 8 到 100 个字符');
  if (!Number.isSafeInteger(input.version) || input.version < 0)
    throw new ConflictException('商品版本无效');
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0 || input.quantity > 1_000_000)
    throw new ConflictException('重新入库数量必须为正整数且不超过 1000000');
  if (!['stock_only', 'stock_and_publish'].includes(input.action))
    throw new ConflictException('重新入库方式无效');
  if (input.totalCostPrice !== undefined && !MONEY.test(input.totalCostPrice))
    throw new ConflictException('本次总成本金额格式无效');
  if (input.storageLocation && input.storageLocation.trim().length > 100)
    throw new ConflictException('库位最多 100 个字符');
  if (input.recyclingNotes && input.recyclingNotes.trim().length > 250)
    throw new ConflictException('回收备注最多 250 个字符');
  if (input.reason && input.reason.trim().length > 200)
    throw new ConflictException('重新入库原因最多 200 个字符');
  if (input.recycledAt && Number.isNaN(new Date(input.recycledAt).getTime()))
    throw new ConflictException('回收时间格式无效');
  if (input.receiptMediaIds && new Set(input.receiptMediaIds).size !== input.receiptMediaIds.length)
    throw new ConflictException('凭证媒体不能重复');
  if ((input.receiptMediaIds?.length ?? 0) > 9)
    throw new ConflictException('凭证媒体最多 9 张');
}

function fingerprintOf(input: CreateProductRestockRequest): string {
  return createHash('sha256').update(stableStringify(input)).digest('hex');
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
      .join(',')}}`;
  return JSON.stringify(value);
}

function conflict(code: ProductRestockErrorCode, message: string): ConflictException {
  return new ConflictException({ code, message });
}
