import type { ProductStatus } from '@saas/contracts';

export type MerchantProductAction =
  'edit' | 'lock' | 'unlock' | 'unlist' | 'relist' | 'restock' | 'order';

/**
 * 商家商品状态矩阵。一物一件仍以服务端库存为准：零库存禁止锁单/开单，
 * draft 只能编辑，sold 只能重新入库，状态迁移只能走专用用例。
 */
export function allowedMerchantProductActions(input: {
  status: ProductStatus;
  availableStockQty: number;
  hasLockedStock: boolean;
}): MerchantProductAction[] {
  if (input.status === 'draft') return ['edit'];
  if (input.status === 'sold') return ['restock'];
  if (input.status === 'archived') {
    return input.availableStockQty > 0 ? ['relist', 'restock'] : ['restock'];
  }

  const actions: MerchantProductAction[] = [];
  if (input.availableStockQty > 0 || input.hasLockedStock) {
    actions.push(input.hasLockedStock ? 'unlock' : 'lock');
  }
  actions.push('unlist');
  if (input.availableStockQty <= 0) actions.push('restock');
  if (input.availableStockQty > 0) actions.push('order');
  return actions;
}
