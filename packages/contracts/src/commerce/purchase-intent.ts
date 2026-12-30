/** 私域联系购买契约；仅记录联系意向，不代表订单、付款或库存预留。 */
export type PurchaseIntentStatus = 'new' | 'contacted' | 'completed' | 'closed';
export type PurchaseIntentSource = 'cart' | 'product_detail';

export enum PurchaseIntentErrorCode {
  STORE_CLOSED = 'PURCHASE_INTENT_STORE_CLOSED',
  CONTACT_NOT_CONFIGURED = 'PURCHASE_INTENT_CONTACT_NOT_CONFIGURED',
  PRODUCT_NOT_AVAILABLE = 'PURCHASE_INTENT_PRODUCT_NOT_AVAILABLE',
  NO_VALID_SELECTION = 'PURCHASE_INTENT_NO_VALID_SELECTION',
  NOT_FOUND = 'PURCHASE_INTENT_NOT_FOUND',
  INVALID_STATUS_TRANSITION = 'PURCHASE_INTENT_INVALID_STATUS_TRANSITION',
  CONTACT_MEDIA_INVALID = 'PURCHASE_INTENT_CONTACT_MEDIA_INVALID',
}

export interface StoreContactProfileResponse {
  wechatId: string;
  qrMediaAssetId: string;
  qrImageUrl: string;
  enabled: boolean;
  updatedAt: string;
}

export interface UpdateStoreContactProfileRequest {
  wechatId: string;
  qrMediaAssetId: string;
  enabled: boolean;
}

export interface CreatePurchaseIntentRequest {
  source: PurchaseIntentSource;
  idempotencyKey: string;
  riskAcknowledged: true;
}

export interface PurchaseIntentStatusHistoryItem {
  status: PurchaseIntentStatus;
  changedAt: string;
  changedByType: 'customer' | 'merchant' | 'system';
}

export interface PurchaseIntentResponse {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  productCode: string;
  imageUrl: string | null;
  displayPrice: string;
  source: PurchaseIntentSource;
  status: PurchaseIntentStatus;
  consumerPhoneMasked: string | null;
  duplicateHitCount: number;
  statusReason: string | null;
  privateSaleReceiptNo: string | null;
  createdAt: string;
  updatedAt: string;
  history: PurchaseIntentStatusHistoryItem[];
}

export interface CreatePurchaseIntentResponse {
  intents: PurchaseIntentResponse[];
  contact: StoreContactProfileResponse;
  consultationSummary: string;
  riskNotice: string;
  reused: boolean;
}

export interface PurchaseIntentListQuery {
  status?: PurchaseIntentStatus;
  page?: number;
  pageSize?: number;
}

export interface CustomerPurchaseIntentListResponse {
  list: PurchaseIntentResponse[];
}

export interface PurchaseIntentListResponse {
  list: PurchaseIntentResponse[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UpdatePurchaseIntentStatusRequest {
  status: 'contacted' | 'closed';
  reason?: string;
}
