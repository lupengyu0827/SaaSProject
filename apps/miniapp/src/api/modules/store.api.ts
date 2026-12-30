import type { VisitResponse } from '@saas/contracts';
import type { PublicStoreResponse, PublicStoreCategoryResponse } from '@saas/contracts';
import { requestPublicApi } from '../client';

export function getPublicStore(code: string): Promise<PublicStoreResponse> {
  return requestPublicApi<PublicStoreResponse>({
    path: '/public/stores/' + encodeURIComponent(code),
  });
}

export function listPublicCategories(code: string): Promise<PublicStoreCategoryResponse[]> {
  return requestPublicApi<PublicStoreCategoryResponse[]>({
    path: '/public/stores/' + encodeURIComponent(code) + '/categories',
  });
}

import { requestApi } from '../client';
import type { Offer, OrderResponse, CouponCheckout } from '@saas/contracts';
const base = '/miniapp/purchase-intents/';
export const wallet = (offerId?: string): Promise<Offer[]> =>
  requestApi<Offer[]>({
    path: base + 'coupons',
    method: offerId ? 'POST' : 'GET',
    body: offerId ? { offerId } : undefined,
  });
export const visit = (productId: string): Promise<VisitResponse> =>
  requestApi<VisitResponse>({ path: base + 'visits', method: 'POST', body: { productId } });
export const checkout = (input: CouponCheckout): Promise<OrderResponse> =>
  requestApi<OrderResponse>({ path: base + 'checkout', method: 'POST', body: { ...input } });
export const myOrders = (): Promise<OrderResponse[]> =>
  requestApi<OrderResponse[]>({ path: base + 'checkout' });
