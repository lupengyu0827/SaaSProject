import type {
  PurchaseIntentListResponse,
  PurchaseIntentResponse,
  StoreContactProfileResponse,
  UpdatePurchaseIntentStatusRequest,
  UpdateStoreContactProfileRequest,
  ConfirmPrivateSaleResponse,
  PrivateSaleReceiptListResponse,
} from '@saas/contracts';

import { request } from '../client';
import { absoluteMediaUrl } from '../../utils/media-url';

export async function getStoreContact(): Promise<StoreContactProfileResponse | null> {
  const result = await request<StoreContactProfileResponse | null>({
    path: '/commerce/store-contact',
  });
  return result ? { ...result, qrImageUrl: absoluteMediaUrl(result.qrImageUrl) } : null;
}

export function saveStoreContact(
  input: UpdateStoreContactProfileRequest,
): Promise<StoreContactProfileResponse> {
  return request<StoreContactProfileResponse>({
    path: '/commerce/store-contact',
    method: 'PUT',
    data: input,
  });
}

export function listPurchaseIntents(
  status?: string,
  page = 1,
): Promise<PurchaseIntentListResponse> {
  return request<PurchaseIntentListResponse>({
    path: '/commerce/purchase-intents',
    query: { status, page, pageSize: 50 },
  });
}

export function updatePurchaseIntentStatus(
  id: string,
  input: UpdatePurchaseIntentStatusRequest,
): Promise<PurchaseIntentResponse> {
  return request<PurchaseIntentResponse>({
    path: `/commerce/purchase-intents/${encodeURIComponent(id)}/status`,
    method: 'PATCH',
    data: input,
  });
}

export function confirmPrivateSale(
  id: string,
  idempotencyKey: string,
): Promise<ConfirmPrivateSaleResponse> {
  return request<ConfirmPrivateSaleResponse>({
    path: `/commerce/purchase-intents/${encodeURIComponent(id)}/confirm-sale`,
    method: 'POST',
    data: { idempotencyKey, declarationAcknowledged: true },
    source: 'merchant-private-sale',
  });
}

export function listPrivateSales(page = 1): Promise<PrivateSaleReceiptListResponse> {
  return request<PrivateSaleReceiptListResponse>({
    path: '/commerce/private-sales',
    query: { page },
  });
}
