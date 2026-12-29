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
