export type ProductRestockAction = 'stock_only' | 'stock_and_publish';

/** 为已有商品新增库存；不修改首次入库档案。 */
export interface CreateProductRestockRequest {
  idempotencyKey: string;
  /** 商品乐观锁版本。 */
  version: number;
  variantId: string;
  quantity: number;
  action: ProductRestockAction;
  storageLocation?: string;
  /** 本次重新入库批次总成本。 */
  totalCostPrice?: string;
  appraiserEmployeeId?: string;
  recyclingTypeId?: string;
  recyclingEmployeeId?: string;
  recyclingNotes?: string;
  recycledAt?: string;
  receiptMediaIds?: string[];
  reason?: string;
}

export interface ProductRestockResponse {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
  action: ProductRestockAction;
  status: 'stocked' | 'published';
  totalCostPrice: string | null;
  storageLocation: string | null;
  stockQty: number;
  availableStockQty: number;
  /** 重新入库完成后的商品版本，供后续写操作使用。 */
  productVersion: number;
  stockedAt: string;
  operator: { id: string; displayName: string | null };
}

export enum ProductRestockErrorCode {
  IDEMPOTENCY_CONFLICT = 40930,
  VERSION_CONFLICT = 40931,
  INVALID_STATUS = 40932,
  INVALID_RELATION = 40933,
  INVALID_MEDIA = 40934,
}
