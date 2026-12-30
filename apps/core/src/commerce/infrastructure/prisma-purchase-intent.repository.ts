import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { PurchaseIntentErrorCode } from '@saas/contracts';
import type {
  PurchaseIntentListQuery,
  PurchaseIntentResponse,
  PurchaseIntentStatus,
  PurchaseIntentStatusHistoryItem,
  StoreContactProfileResponse,
  UpdateStoreContactProfileRequest,
} from '@saas/contracts';

import { Prisma } from '../../generated/prisma/index.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import type {
  CreateSelectedIntentResult,
  PurchaseIntentRepository,
} from '../domain/ports/purchase-intent.repository.port.js';

const rowInclude = {
  customer: { select: { phoneNumber: true } },
  product: {
    select: {
      images: { where: { deletedAt: null }, orderBy: { sortOrder: 'asc' as const } },
    },
  },
  tenant: { select: { publicStoreCode: true } },
  privateSaleReceipt: { select: { saleNo: true } },
} satisfies Prisma.PurchaseIntentInclude;

type IntentRow = Prisma.PurchaseIntentGetPayload<{ include: typeof rowInclude }>;

@Injectable()
export class PrismaPurchaseIntentRepository implements PurchaseIntentRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getContact(tenantId: string): Promise<StoreContactProfileResponse | null> {
    const row = await this.prisma.$transaction(async (tx) => {
      await setTenant(tx, tenantId);
      return tx.storeContactProfile.findUnique({
        where: { tenantId },
        include: { tenant: { select: { publicStoreCode: true } } },
      });
    });
    return row
      ? {
          wechatId: row.wechatId,
          qrMediaAssetId: row.qrMediaAssetId,
          qrImageUrl: publicMediaUrl(row.tenant.publicStoreCode, row.qrMediaAssetId),
          enabled: row.enabled,
          updatedAt: row.updatedAt.toISOString(),
        }
      : null;
  }

  async saveContact(
    tenantId: string,
    actorId: string,
    input: UpdateStoreContactProfileRequest,
  ): Promise<StoreContactProfileResponse | null> {
    const saved = await this.prisma.$transaction(async (tx) => {
      await setTenant(tx, tenantId);
      const asset = await tx.mediaAsset.findFirst({
        where: {
          id: input.qrMediaAssetId,
          tenantId,
          purpose: 'store_branding',
          status: { in: ['confirmed', 'attached'] },
          deletedAt: null,
        },
      });
      if (!asset) return null;
      const profile = await tx.storeContactProfile.upsert({
        where: { tenantId },
        create: { tenantId, updatedBy: actorId, ...input },
        update: { updatedBy: actorId, ...input },
      });
      await tx.mediaAsset.update({ where: { id: asset.id }, data: { status: 'attached' } });
      await audit(tx, tenantId, actorId, 'store.contact.updated', 'store_contact', tenantId, {
        enabled: input.enabled,
        qrMediaAssetId: input.qrMediaAssetId,
      });
      return profile;
    });
    if (!saved) return null;
    return this.getContact(tenantId);
  }

  createFromSelectedCart(input: {
    tenantId: string;
    customerId: string;
    idempotencyKey: string;
    source: 'cart' | 'product_detail';
    now: Date;
  }): Promise<CreateSelectedIntentResult> {
    return this.prisma.$transaction(async (tx) => {
      await setTenant(tx, input.tenantId);
      const tenant = await tx.tenant.findUniqueOrThrow({
        where: { id: input.tenantId },
        select: { settings: true },
      });
      if (
        tenant.settings &&
        typeof tenant.settings === 'object' &&
        !Array.isArray(tenant.settings) &&
        tenant.settings.storeOpen === false
      )
        throw new ConflictException({
          code: PurchaseIntentErrorCode.STORE_CLOSED,
          message: '店铺休息中，暂不接收新意向',
        });
      const customer = await tx.customer.findFirst({
        where: { id: input.customerId, tenantId: input.tenantId, status: 'active' },
        select: { id: true },
      });
      if (!customer) return { intents: [], invalidProductNames: [], reused: false };
      // Serialize selected items with POS before validating availability.
      const selected = await tx.cartItem.findMany({
        where: { tenantId: input.tenantId, customerId: input.customerId, selected: true },
        select: { productId: true },
      });
      const idsToLock = [...new Set(selected.map((item) => item.productId))].sort();
      for (const productId of idsToLock) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${input.tenantId}:${productId}:private-sale`},0))`;
      }
      const cart = await tx.cartItem.findMany({
        where: {
          tenantId: input.tenantId,
          customerId: input.customerId,
          selected: true,
          productId: { in: idsToLock },
        },
        include: {
          product: true,
          variant: { include: { inventoryTransactions: true } },
        },
      });
      const invalid = cart.filter(
        (item) =>
          item.product.status !== 'active' ||
          item.product.deletedAt !== null ||
          item.variant.deletedAt !== null ||
          stockOf(item.variant.inventoryTransactions) <= 0,
      );
      if (invalid.length) {
        return {
          intents: [],
          invalidProductNames: invalid.map((item) => item.product.name),
          reused: false,
        };
      }

      const dedupeWindowStart = floorTenMinutes(input.now);
      const ids: string[] = [];
      let reused = false;
      for (const item of cart) {
        const existing = await tx.purchaseIntent.findUnique({
          where: {
            tenantId_customerId_variantId_dedupeWindowStart: {
              tenantId: input.tenantId,
              customerId: input.customerId,
              variantId: item.variantId,
              dedupeWindowStart,
            },
          },
        });
        if (existing) {
          reused = true;
          const updated = await tx.purchaseIntent.update({
            where: { id: existing.id },
            data: { duplicateHitCount: { increment: 1 } },
          });
          ids.push(updated.id);
          continue;
        }
        const history: PurchaseIntentStatusHistoryItem[] = [
          { status: 'new', changedAt: input.now.toISOString(), changedByType: 'customer' },
        ];
        const created = await tx.purchaseIntent.create({
          data: {
            tenantId: input.tenantId,
            customerId: input.customerId,
            productId: item.productId,
            variantId: item.variantId,
            idempotencyKey: input.idempotencyKey,
            dedupeWindowStart,
            source: input.source,
            displayPrice: item.variant.price,
            productName: item.product.name,
            productCode: item.product.code,
            statusHistory: history as unknown as Prisma.InputJsonValue,
          },
        });
        ids.push(created.id);
        await audit(
          tx,
          input.tenantId,
          input.customerId,
          'purchase_intent.created',
          'purchase_intent',
          created.id,
          {
            productId: item.productId,
            variantId: item.variantId,
            source: input.source,
          },
          'customer',
        );
      }
      const rows = await tx.purchaseIntent.findMany({
        where: { id: { in: ids } },
        include: rowInclude,
      });
      return { intents: rows.map(toResponse), invalidProductNames: [], reused };
    });
  }

  async list(
    tenantId: string,
    query: PurchaseIntentListQuery,
  ): Promise<{ list: PurchaseIntentResponse[]; total: number; page: number; pageSize: number }> {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
    const where: Prisma.PurchaseIntentWhereInput = {
      tenantId,
      ...(query.status ? { status: query.status } : {}),
    };
    const [rows, total] = await this.prisma.$transaction(async (tx) => {
      await setTenant(tx, tenantId);
      return Promise.all([
        tx.purchaseIntent.findMany({
          where,
          include: rowInclude,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        tx.purchaseIntent.count({ where }),
      ]);
    });
    return { list: rows.map(toResponse), total, page, pageSize };
  }

  async listForCustomer(tenantId: string, customerId: string): Promise<PurchaseIntentResponse[]> {
    const rows = await this.prisma.$transaction(async (tx) => {
      await setTenant(tx, tenantId);
      return tx.purchaseIntent.findMany({
        where: { tenantId, customerId },
        include: rowInclude,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    });
    return rows.map(toResponse);
  }

  updateStatus(
    tenantId: string,
    actorId: string,
    id: string,
    status: 'contacted' | 'closed',
    reason?: string,
  ): Promise<PurchaseIntentResponse | 'invalid_transition' | null> {
    return this.prisma.$transaction(async (tx) => {
      await setTenant(tx, tenantId);
      const source = await tx.purchaseIntent.findFirst({
        where: { id, tenantId },
        select: { productId: true },
      });
      if (!source) return null;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${source.productId}:private-sale`},0))`;
      const current = await tx.purchaseIntent.findFirst({ where: { id, tenantId } });
      if (!current) return null;
      if (current.status === status) {
        const same = await tx.purchaseIntent.findUnique({ where: { id }, include: rowInclude });
        return same ? toResponse(same) : null;
      }
      if (
        current.status === 'completed' ||
        current.status === 'closed' ||
        (status === 'contacted' && current.status !== 'new')
      ) {
        return 'invalid_transition';
      }
      const history = parseHistory(current.statusHistory);
      history.push({ status, changedAt: new Date().toISOString(), changedByType: 'merchant' });
      const updated = await tx.purchaseIntent.update({
        where: { id },
        data: {
          status,
          statusReason: reason,
          statusHistory: history as unknown as Prisma.InputJsonValue,
        },
        include: rowInclude,
      });
      await audit(tx, tenantId, actorId, 'purchase_intent.status_changed', 'purchase_intent', id, {
        from: current.status,
        to: status,
        reason: reason ?? null,
      });
      return toResponse(updated);
    });
  }
}

function toResponse(row: IntentRow): PurchaseIntentResponse {
  const image = row.product.images.find((item) => item.isPrimary) ?? row.product.images[0];
  return {
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    productName: row.productName,
    productCode: row.productCode,
    imageUrl: image ? publicMediaUrl(row.tenant.publicStoreCode, image.mediaAssetId) : null,
    displayPrice: row.displayPrice.toFixed(2),
    source: row.source as PurchaseIntentResponse['source'],
    status: row.status as PurchaseIntentStatus,
    consumerPhoneMasked: maskPhone(row.customer.phoneNumber),
    duplicateHitCount: row.duplicateHitCount,
    statusReason: row.statusReason,
    privateSaleReceiptNo: row.privateSaleReceipt?.saleNo ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    history: parseHistory(row.statusHistory),
  };
}

function parseHistory(value: Prisma.JsonValue): PurchaseIntentStatusHistoryItem[] {
  if (!Array.isArray(value)) return [];
  const result: PurchaseIntentStatusHistoryItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const status = item.status;
    const changedAt = item.changedAt;
    const changedByType = item.changedByType;
    if (
      (status === 'new' ||
        status === 'contacted' ||
        status === 'completed' ||
        status === 'closed') &&
      typeof changedAt === 'string' &&
      (changedByType === 'customer' || changedByType === 'merchant' || changedByType === 'system')
    ) {
      result.push({ status, changedAt, changedByType });
    }
  }
  return result;
}

function floorTenMinutes(value: Date): Date {
  const result = new Date(value);
  result.setUTCMinutes(Math.floor(result.getUTCMinutes() / 10) * 10, 0, 0);
  return result;
}

function stockOf(rows: Array<{ qtyChange: number }>): number {
  return rows.reduce((sum, row) => sum + row.qtyChange, 0);
}

function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  return phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : '***';
}

function publicMediaUrl(storeCode: string, assetId: string | null): string {
  return assetId
    ? `/api/public/stores/${encodeURIComponent(storeCode)}/media/${encodeURIComponent(assetId)}/content`
    : '';
}

function setTenant(tx: Prisma.TransactionClient, tenantId: string): Promise<number> {
  return tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
}

async function audit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  diff: Prisma.InputJsonValue,
  actorType = 'merchant',
): Promise<void> {
  await tx.auditLog.create({
    data: { tenantId, actorId, actorType, action, resourceType, resourceId, diff },
  });
  await tx.domainEventOutbox.create({
    data: {
      tenantId,
      aggregateType: resourceType,
      aggregateId: resourceId,
      eventType: action,
      payload: diff,
    },
  });
}
