import type { PrivateSaleReceiptListResponse, PurchaseIntentListResponse, PurchaseIntentStatus } from '@saas/contracts';
import { requestApi } from '../client';

export function listPurchaseIntents(status?: PurchaseIntentStatus): Promise<PurchaseIntentListResponse> {
  const query = new URLSearchParams({ page: '1', pageSize: '100' });
  if (status) query.set('status', status);
  return requestApi<PurchaseIntentListResponse>(`/purchase-intents?${query.toString()}`);
}

export function listPrivateSales(): Promise<PrivateSaleReceiptListResponse> {
  return requestApi<PrivateSaleReceiptListResponse>('/private-sales');
}
