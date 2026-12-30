import type { OrderStatus } from '@saas/contracts';
export const orderLabels: Record<OrderStatus, string> = {
  pending: '待付款',
  paid: '待发货',
  fulfilled: '已完成发货',
  partially_refunded: '部分退款',
  refunded: '已退款',
  canceled: '已取消',
  expired: '已过期',
};
