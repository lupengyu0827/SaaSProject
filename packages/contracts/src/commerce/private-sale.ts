/** 私域成交登记：证明商家完成了线下成交登记，不代表平台收款、担保或提供退款。 */
export enum PrivateSaleErrorCode {
  INTENT_NOT_FOUND = 'PRIVATE_SALE_INTENT_NOT_FOUND',
  INTENT_NOT_ACTIVE = 'PRIVATE_SALE_INTENT_NOT_ACTIVE',
  PRODUCT_ALREADY_SOLD = 'PRIVATE_SALE_PRODUCT_ALREADY_SOLD',
  INSUFFICIENT_STOCK = 'PRIVATE_SALE_INSUFFICIENT_STOCK',
  IDEMPOTENCY_CONFLICT = 'PRIVATE_SALE_IDEMPOTENCY_CONFLICT',
}

export interface ConfirmPrivateSaleRequest {
  idempotencyKey: string;
  declarationAcknowledged: true;
  note?: string;
}

export interface PrivateSaleReceiptResponse {
  id: string;
  saleNo: string;
  intentId: string;
  reservationId: string | null;
  productId: string;
  variantId: string;
  productName: string;
  productCode: string;
  displayPrice: string;
  consumerPhoneMasked: string | null;
  operatorId: string;
  operatorName: string;
  inventoryTransactionId: string;
  closedOtherIntentCount: number;
  declaration: string;
  note: string | null;
  confirmedAt: string;
}

export interface ConfirmPrivateSaleResponse {
  receipt: PrivateSaleReceiptResponse;
  reused: boolean;
}

export interface PrivateSaleReceiptListQuery {
  page?: number;
  pageSize?: number;
}

export interface PrivateSaleReceiptListResponse {
  list: PrivateSaleReceiptResponse[];
  total: number;
  page: number;
  pageSize: number;
}
