import { describe, expect, it } from 'vitest';

import { toProductActivity } from '../src/commerce/application/product-activity.mapper.js';

describe('product activity mapper', () => {
  it('builds a backend-owned summary for product restocking', () => {
    expect(
      toProductActivity({
        id: 'audit:10',
        action: 'product.restocked',
        actorId: 'actor-1',
        actorName: '林晓',
        occurredAt: new Date('2026-09-09T01:00:00.000Z'),
        metadata: { quantity: 2, restockId: 'restock-1' },
      }),
    ).toMatchObject({
      type: 'inventory_restocked',
      summary: '林晓 为商品重新入库 2 件',
    });
  });

  const occurredAt = new Date('2026-09-08T03:00:00.000Z');

  it('generates a merchant-ready reservation summary', () => {
    expect(
      toProductActivity({
        id: 'audit:1',
        action: 'product.reservation.created',
        actorId: 'actor-1',
        actorName: '林晓',
        occurredAt,
        requestId: 'request-1',
        reservationNo: 'RES-001',
      }),
    ).toEqual({
      id: 'audit:1',
      type: 'reservation_created',
      actor: { id: 'actor-1', displayName: '林晓' },
      occurredAt: '2026-09-08T03:00:00.000Z',
      summary: '林晓 创建锁单（RES-001）',
      requestId: 'request-1',
    });
  });

  it('distinguishes price changes and expired reservations', () => {
    expect(
      toProductActivity({
        id: 'audit:2',
        action: 'product.draft.saved',
        actorId: 'actor-1',
        actorName: null,
        occurredAt,
        metadata: { fields: ['name', 'price'] },
      }),
    ).toMatchObject({ type: 'price_changed', summary: '员工 调整了商品价格' });
    expect(
      toProductActivity({
        id: 'audit:3',
        action: 'product.reservation.expired',
        actorId: null,
        actorName: null,
        occurredAt,
        reservationNo: 'RES-002',
      }),
    ).toMatchObject({
      type: 'reservation_canceled',
      summary: '锁单已过期并释放库存（RES-002）',
    });
  });

  it('ignores unsupported internal audit actions', () => {
    expect(
      toProductActivity({
        id: 'audit:4',
        action: 'product.internal.unknown',
        actorId: null,
        actorName: null,
        occurredAt,
      }),
    ).toBeNull();
  });
});
