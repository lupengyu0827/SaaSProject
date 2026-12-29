import type {
  ConfirmPrivateSaleRequest,
  ConfirmPrivateSaleResponse,
  PrivateSaleReceiptListQuery,
  PrivateSaleReceiptListResponse,
} from '@saas/contracts';

export const PRIVATE_SALE_REPOSITORY = Symbol('PRIVATE_SALE_REPOSITORY');

export type ConfirmPrivateSaleResult =
  | ConfirmPrivateSaleResponse
  | 'intent_not_found'
  | 'intent_not_active'
  | 'product_sold'
  | 'insufficient_stock'
  | 'idempotency_conflict';

export interface PrivateSaleRepository {
  confirm(
    tenantId: string,
    actorId: string,
    intentId: string,
    input: ConfirmPrivateSaleRequest,
  ): Promise<ConfirmPrivateSaleResult>;
  list(
    tenantId: string,
    query: PrivateSaleReceiptListQuery,
  ): Promise<PrivateSaleReceiptListResponse>;
}
