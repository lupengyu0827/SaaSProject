import type { PublicStoreResponse } from '@saas/contracts';
import { requestPublicApi } from '../client';

export function getPublicStore(code: string): Promise<PublicStoreResponse> {
  return requestPublicApi<PublicStoreResponse>({
    path: '/public/stores/' + encodeURIComponent(code),
  });
}
