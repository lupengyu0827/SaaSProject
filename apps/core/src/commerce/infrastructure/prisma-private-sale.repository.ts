import { createHash, randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type {
  ConfirmPrivateSaleRequest,
  PrivateSaleReceiptListQuery,
  PrivateSaleReceiptListResponse,
  PrivateSaleReceiptResponse,
  PurchaseIntentStatusHistoryItem,
} from '@saas/contracts';

import { Prisma } from '../../generated/prisma/index.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import type {
  ConfirmPrivateSaleResult,
  PrivateSaleRepository,
} from '../domain/ports/private-sale.repository.port.js';

export const PRIVATE_SALE_DECLARATION =
  '本单仅证明商家登记了线下成交；平台未代收款，不提供交易担保、物流或退款承诺。';

const receiptInclude = {
  intent: { select: { productName: true, productCode: true } },
} satisfies Prisma.PrivateSaleReceiptInclude;
type ReceiptRow = Prisma.PrivateSaleReceiptGetPayload<{ include: typeof receiptInclude }>;

@Injectable()
export class PrismaPrivateSaleRepository implements PrivateSaleRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  confirm(
    tenantId: string,
    actorId: string,
    intentId: string,
    input: ConfirmPrivateSaleRequest,
  ): Promise<ConfirmPrivateSaleResult> {
    const normalizedNote = input.note?.trim() || null;
    const fingerprint = createHash('sha256')
      .update(JSON.stringify({ intentId, note: normalizedNote }))
      .digest('hex');
    return this.prisma.$transaction(
      async (tx) => {
        await setTenant(tx, tenantId);
        const byKey = await tx.privateSaleReceipt.findUnique({
          where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: input.idempotencyKey } },
          include: receiptInclude,
        });
        if (byKey) {
          return byKey.requestFingerprint === fingerprint
            ? { receipt: receiptResponse(byKey), reused: true }
            : 'idempotency_conflict';
        }

        const intent = await tx.purchaseIntent.findFirst({
          where: { id: intentId, tenantId },
          include: {
            customer: { select: { displayName: true, phoneNumber: true } },
            product: true,
            variant: { include: { inventoryTransactions: true } },
            privateSaleReceipt: { include: receiptInclude },
          },
        });
        if (!intent) return 'intent_not_found';
        if (intent.privateSaleReceipt) {
          return { receipt: receiptResponse(intent.privateSaleReceipt), reused: true };
        }
        if (intent.status !== 'new' && intent.status !== 'contacted') return 'intent_not_active';

        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${tenantId}:${intent.productId}:private-sale`}, 0))`;
        const existingSale = await tx.privateSaleReceipt.findFirst({
          where: { tenantId, productId: intent.productId },
          include: receiptInclude,
        });
        if (existingSale || intent.product.status === 'sold') return 'product_sold';
        if (intent.product.deletedAt || intent.variant.deletedAt) return 'intent_not_active';

        const operator = await tx.adminUser.findFirst({
          where: { id: actorId, tenantId, status: 'active' },
          select: { displayName: true },
        });
        if (!operator) return 'intent_not_active';

        const activeReservation = await tx.productReservation.findFirst({
          where: { tenantId, productId: intent.productId, variantId: intent.variantId, status: 'active' },
          orderBy: { lockedAt: 'asc' },
        });
        const balance = inventoryBalance(intent.variant.inventoryTransactions);
        if (activeReservation) {
          if (balance.locked < 1 || balance.onHand < 1) return 'insufficient_stock';
        } else if (balance.available < 1) {
          return 'insufficient_stock';
        }

        const productChanged = await tx.product.updateMany({
          where: { id: intent.productId, tenantId, status: { not: 'sold' }, deletedAt: null },
          data: { status: 'sold', updatedBy: actorId, version: { increment: 1 } },
        });
        if (productChanged.count !== 1) return 'product_sold';

        const receiptId = randomUUID();
        if (activeReservation) {
          await tx.productReservation.update({
            where: { id: activeReservation.id },
            data: {
              status: 'converted',
              convertedIntentId: intent.id,
              version: { increment: 1 },
            },
          });
          await tx.inventoryTransaction.create({
            data: {
              tenantId,
              variantId: intent.variantId,
              type: 'unlock',
              qtyChange: 1,
              referenceType: 'private_sale',
              referenceId: receiptId,
              reason: '锁单转私域成交',
              operatorId: actorId,
            },
          });
        }
        const inventoryOut = await tx.inventoryTransaction.create({
          data: {
            tenantId,
            variantId: intent.variantId,
            type: 'out',
            qtyChange: -1,
            referenceType: 'private_sale',
            referenceId: receiptId,
            reason: '私域成交出库',
            operatorId: actorId,
          },
        });

        const confirmedAt = new Date();
        const winnerHistory = parseHistory(intent.statusHistory);
        winnerHistory.push({ status: 'completed', changedAt: confirmedAt.toISOString(), changedByType: 'merchant' });
        await tx.purchaseIntent.update({
          where: { id: intent.id },
          data: {
            status: 'completed',
            statusReason: 'private_sale_confirmed',
            statusHistory: winnerHistory as unknown as Prisma.InputJsonValue,
          },
        });

        const others = await tx.purchaseIntent.findMany({
          where: {
            tenantId,
            productId: intent.productId,
            id: { not: intent.id },
            status: { in: ['new', 'contacted'] },
          },
          select: { id: true, statusHistory: true },
        });
        for (const other of others) {
          const history = parseHistory(other.statusHistory);
          history.push({ status: 'closed', changedAt: confirmedAt.toISOString(), changedByType: 'system' });
          await tx.purchaseIntent.update({
            where: { id: other.id },
            data: {
              status: 'closed',
              statusReason: 'product_sold',
              statusHistory: history as unknown as Prisma.InputJsonValue,
            },
          });
        }

        const receipt = await tx.privateSaleReceipt.create({
          data: {
            id: receiptId,
            tenantId,
            saleNo: `PS-${confirmedAt.toISOString().slice(0, 10).replaceAll('-', '')}-${randomUUID().slice(0, 8).toUpperCase()}`,
            idempotencyKey: input.idempotencyKey,
            requestFingerprint: fingerprint,
            intentId: intent.id,
            reservationId: activeReservation?.id,
            productId: intent.productId,
            variantId: intent.variantId,
            customerId: intent.customerId,
            displayPrice: intent.displayPrice,
            productSnapshot: { name: intent.productName, code: intent.productCode },
            consumerSnapshot: {
              displayName: intent.customer.displayName,
              phoneMasked: maskPhone(intent.customer.phoneNumber),
            },
            operatorId: actorId,
            operatorName: operator.displayName,
            inventoryTransactionId: inventoryOut.id,
            closedOtherIntentCount: others.length,
            declaration: PRIVATE_SALE_DECLARATION,
            note: normalizedNote,
            confirmedAt,
          },
          include: receiptInclude,
        });
        await recordEvents(tx, tenantId, actorId, receipt, others.map((item) => item.id));
        return { receipt: receiptResponse(receipt), reused: false };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 10_000 },
    );
  }

  async list(
    tenantId: string,
    query: PrivateSaleReceiptListQuery,
  ): Promise<PrivateSaleReceiptListResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.privateSaleReceipt.findMany({
        where: { tenantId },
        include: receiptInclude,
        orderBy: { confirmedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.privateSaleReceipt.count({ where: { tenantId } }),
    ]);
    return { list: rows.map(receiptResponse), total, page, pageSize };
  }
}

function receiptResponse(row: ReceiptRow): PrivateSaleReceiptResponse {
  const consumer = asRecord(row.consumerSnapshot);
  return {
    id: row.id,
    saleNo: row.saleNo,
    intentId: row.intentId,
    reservationId: row.reservationId,
    productId: row.productId,
    variantId: row.variantId,
    productName: row.intent.productName,
    productCode: row.intent.productCode,
    displayPrice: row.displayPrice.toFixed(2),
    consumerPhoneMasked: typeof consumer.phoneMasked === 'string' ? consumer.phoneMasked : null,
    operatorId: row.operatorId,
    operatorName: row.operatorName,
    inventoryTransactionId: row.inventoryTransactionId.toString(),
    closedOtherIntentCount: row.closedOtherIntentCount,
    declaration: row.declaration,
    note: row.note,
    confirmedAt: row.confirmedAt.toISOString(),
  };
}

function inventoryBalance(entries: Array<{ type: string; qtyChange: number }>): {
  onHand: number;
  locked: number;
  available: number;
} {
  let onHand = 0;
  let lockDelta = 0;
  for (const entry of entries) {
    if (['initial', 'in', 'out', 'adjustment', 'refund'].includes(entry.type)) onHand += entry.qtyChange;
    if (['lock', 'unlock'].includes(entry.type)) lockDelta += entry.qtyChange;
  }
  const locked = Math.max(0, -lockDelta);
  return { onHand, locked, available: onHand - locked };
}

function parseHistory(value: Prisma.JsonValue): PurchaseIntentStatusHistoryItem[] {
  if (!Array.isArray(value)) return [];
  const result: PurchaseIntentStatusHistoryItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    if (
      (item.status === 'new' || item.status === 'contacted' || item.status === 'completed' || item.status === 'closed') &&
      typeof item.changedAt === 'string' &&
      (item.changedByType === 'customer' || item.changedByType === 'merchant' || item.changedByType === 'system')
    ) result.push({ status: item.status, changedAt: item.changedAt, changedByType: item.changedByType });
  }
  return result;
}

function asRecord(value: Prisma.JsonValue): Record<string, Prisma.JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

function maskPhone(phone: string | null): string | null {
  if (!phone) return null;
  return phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : '***';
}

function setTenant(tx: Prisma.TransactionClient, tenantId: string): Promise<number> {
  return tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
}

async function recordEvents(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  receipt: ReceiptRow,
  closedIntentIds: string[],
): Promise<void> {
  const payload = {
    saleId: receipt.id,
    saleNo: receipt.saleNo,
    intentId: receipt.intentId,
    productId: receipt.productId,
    reservationId: receipt.reservationId,
    inventoryTransactionId: receipt.inventoryTransactionId.toString(),
    closedIntentIds,
  };
  await tx.auditLog.create({
    data: { tenantId, actorId, actorType: 'merchant', action: 'private_sale.confirmed', resourceType: 'private_sale', resourceId: receipt.id, diff: payload },
  });
  await tx.domainEventOutbox.createMany({
    data: [
      { tenantId, aggregateType: 'private_sale', aggregateId: receipt.id, eventType: 'private_sale.confirmed', payload },
      { tenantId, aggregateType: 'product', aggregateId: receipt.productId, eventType: 'product.sold', payload },
      ...closedIntentIds.map((id) => ({ tenantId, aggregateType: 'purchase_intent', aggregateId: id, eventType: 'purchase_intent.closed', payload })),
    ],
  });
}
