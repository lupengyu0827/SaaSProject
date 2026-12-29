import type { CreatePurchaseIntentResponse, CustomerPurchaseIntentListResponse } from '@saas/contracts';

import { requestApi } from '../client';
import { absolutePublicMediaUrl } from '../../utils/product-view';

export function createPurchaseIntent(idempotencyKey: string): Promise<CreatePurchaseIntentResponse> {
  return requestApi<CreatePurchaseIntentResponse>({
    path: '/miniapp/purchase-intents',
    method: 'POST',
    body: { source: 'cart', idempotencyKey, riskAcknowledged: true },
  }).then((result) => ({
    ...result,
    contact: {
      ...result.contact,
      qrImageUrl: absolutePublicMediaUrl(result.contact.qrImageUrl),
    },
  }));
}

export function getMyPurchaseIntents(): Promise<CustomerPurchaseIntentListResponse> {
  return requestApi<CustomerPurchaseIntentListResponse>({ path: '/miniapp/purchase-intents' }).then((result) => ({
    list: result.list.map((item) => ({
      ...item,
      imageUrl: item.imageUrl ? absolutePublicMediaUrl(item.imageUrl) : null,
    })),
  }));
}
