import type { PlatformMerchant, UpdatePlatformMerchant } from '@saas/contracts';
import { requestAdminTenantApi } from '../client';
export const merchants = {
  list: (): Promise<PlatformMerchant[]> => requestAdminTenantApi<PlatformMerchant[]>('/merchants'),
  detail: (id: string): Promise<PlatformMerchant> =>
    requestAdminTenantApi<PlatformMerchant>('/merchants/' + encodeURIComponent(id)),
  update: (id: string, body: UpdatePlatformMerchant): Promise<{ updated: boolean }> =>
    requestAdminTenantApi<{ updated: boolean }>('/merchants/' + encodeURIComponent(id), {
      method: 'PATCH',
      body,
    }),
};
