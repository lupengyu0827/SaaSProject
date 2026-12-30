import type { ProductActivityResponse, ProductActivityType } from '@saas/contracts';

export interface ProductActivitySource {
  id: string;
  action: string;
  actorId: string | null;
  actorName: string | null;
  occurredAt: Date;
  requestId?: string | null;
  metadata?: Record<string, unknown>;
  reservationNo?: string | null;
  quantity?: number;
}

const ACTION_TYPES: Readonly<Record<string, ProductActivityType>> = {
  'product.created': 'product_created',
  'product.stocked': 'product_created',
  'product.restocked': 'inventory_restocked',
  'product.updated': 'product_updated',
  'product.appraiser.updated': 'product_updated',
  'product.reservation.updated': 'product_updated',
  'product.draft.saved': 'product_updated',
  'product.draft.media_bound': 'media_added',
  'product.reservation.created': 'reservation_created',
  'product.reservation.canceled': 'reservation_canceled',
  'product.reservation.expired': 'reservation_canceled',
  'inventory.lock': 'inventory_locked',
  'inventory.unlock': 'inventory_unlocked',
  'product.published': 'published',
  'product.unlisted': 'unlisted',
  'product.relisted': 'relisted',
  'product.sold': 'sold',
  'product.price.changed': 'price_changed',
};

/** 将内部审计/库存记录映射为稳定、可直接展示的商品经营活动。 */
export function toProductActivity(source: ProductActivitySource): ProductActivityResponse | null {
  let type = ACTION_TYPES[source.action];
  if (
    source.action === 'product.draft.saved' &&
    Array.isArray(source.metadata?.fields) &&
    source.metadata.fields.includes('price')
  ) {
    type = 'price_changed';
  }
  if (!type) return null;

  return {
    id: source.id,
    type,
    actor: { id: source.actorId, displayName: source.actorName },
    occurredAt: source.occurredAt.toISOString(),
    summary: activitySummary(source, type),
    ...(source.requestId ? { requestId: source.requestId } : {}),
    ...(source.metadata ? { metadata: source.metadata } : {}),
  };
}

function activitySummary(source: ProductActivitySource, type: ProductActivityType): string {
  const actor = source.actorName || (source.actorId ? '员工' : '系统');
  const reservation = source.reservationNo ? `（${source.reservationNo}）` : '';
  const quantity = source.quantity ? ` ${source.quantity} 件` : '';
  const restockQuantity =
    source.action === 'product.restocked' && typeof source.metadata?.quantity === 'number'
      ? ` ${source.metadata.quantity} 件`
      : '';
  const summaries: Record<ProductActivityType, string> = {
    product_created:
      source.action === 'product.stocked' ? `${actor} 完成商品入库` : `${actor} 创建了商品`,
    product_updated:
      source.action === 'product.reservation.updated'
        ? `${actor} 更新了锁单资料${reservation}`
        : source.action === 'product.appraiser.updated'
          ? `${actor} 修改了鉴定人员`
          : `${actor} 更新了商品资料`,
    media_added: `${actor} 更新了商品图片或视频`,
    price_changed: `${actor} 调整了商品价格`,
    inventory_locked: `${actor} 锁定库存${quantity}${reservation}`,
    inventory_unlocked: `${actor} 释放库存${quantity}${reservation}`,
    inventory_restocked: `${actor} 为商品重新入库${restockQuantity}`,
    reservation_created: `${actor} 创建锁单${reservation}`,
    reservation_canceled:
      source.action === 'product.reservation.expired'
        ? `锁单已过期并释放库存${reservation}`
        : `${actor} 取消锁单${reservation}`,
    published: `${actor} 发布了商品`,
    unlisted: `${actor} 下架了商品`,
    relisted: `${actor} 重新上架商品`,
    sold: `${actor} 将商品标记为已售`,
  };
  return summaries[type];
}
