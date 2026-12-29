/** 购物车条目的实时可购买状态。 */
export type CartItemAvailability = 'available' | 'unlisted' | 'sold' | 'out_of_stock';

/** 购物车条目；商品、价格和库存均由服务端按当前租户实时生成。 */
export interface CartItemResponse {
  /** 购物车条目 ID。 */
  id: string;
  /** 商品公开读模型 ID。 */
  productId: string;
  /** 规格（variant）ID。 */
  variantId: string;
  /** 商品名称。 */
  productName: string;
  /** 系列/材质标签，用于卡片副标题。 */
  seriesLabel: string | null;
  /** SKU 规格文本。 */
  specsText: string;
  /** 主图 URL。 */
  imageUrl: string | null;
  /** 单价（现价）。 */
  unitPrice: string;
  /** 划线价（原价），可选。 */
  originalPrice: string | null;
  /** 首批仅支持一物一件，恒为 1。 */
  quantity: 1;
  /** 是否被勾选参与结算。 */
  selected: boolean;
  /** 行小计 = unitPrice * quantity（后端计算，前端仅展示）。 */
  lineTotal: string;
  availability: CartItemAvailability;
  /** 加购后商家调价时为 true；当前价仍以 unitPrice 为准。 */
  priceChanged: boolean;
  addedAt: string;
}

/** 购物车汇总。 */
export interface CartSummaryResponse {
  /** 勾选商品件数。 */
  selectedCount: number;
  /** 勾选商品合计（不含运费/优惠）。 */
  selectedTotal: string;
  /** 是否全选。 */
  allSelected: boolean;
  invalidSelectedCount: number;
}

/** 购物车读模型。 */
export interface CartResponse {
  items: CartItemResponse[];
  summary: CartSummaryResponse;
}

/** 加入购物车请求。 */
export interface AddCartItemRequest {
  variantId: string;
  quantity: 1;
}

/** 更新购物车条目数量请求。 */
export interface UpdateCartItemRequest {
  quantity?: 1;
  selected?: boolean;
}

/** 批量变更选中态请求。 */
export interface UpdateCartSelectionRequest {
  /** 全量设置选中的条目 ID；空数组表示全不选。 */
  selectedItemIds: string[];
}

/** 幂等删除结果。 */
export interface RemoveCartItemResponse {
  removed: boolean;
}

/** 联系购买前的实时重算结果；本操作不锁库存、不创建订单。 */
export interface RecalculateCartResponse extends CartResponse {
  canProceed: boolean;
  recalculatedAt: string;
}

/** 稳定购物车业务错误码。 */
export enum CartErrorCode {
  ITEM_NOT_FOUND = 40420,
  PRODUCT_NOT_AVAILABLE = 40920,
  INVALID_QUANTITY = 40921,
  NO_VALID_SELECTION = 40922,
}
