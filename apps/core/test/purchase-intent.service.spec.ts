import { ConflictException } from '@nestjs/common';
import type {
  PurchaseIntentListQuery,
  PurchaseIntentResponse,
  CreatePurchaseIntentRequest,
  StoreContactProfileResponse,
} from '@saas/contracts';
import { describe, expect, it } from 'vitest';

import { PurchaseIntentService } from '../src/commerce/application/purchase-intent.service.js';
import type { PurchaseIntentRepository } from '../src/commerce/domain/ports/purchase-intent.repository.port.js';

class MemoryRepository implements PurchaseIntentRepository {
  contact: StoreContactProfileResponse | null = contact();
  result = { intents: [intent()], invalidProductNames: [] as string[], reused: false };
  getContact(): Promise<StoreContactProfileResponse | null> { return Promise.resolve(this.contact); }
  saveContact(): Promise<StoreContactProfileResponse | null> { return Promise.resolve(this.contact); }
  createFromSelectedCart(): Promise<typeof this.result> { return Promise.resolve(this.result); }
  list(tenantId: string, query: PurchaseIntentListQuery): Promise<{ list: PurchaseIntentResponse[]; total: number; page: number; pageSize: number }> { void tenantId; return Promise.resolve({ list: this.result.intents, total: 1, page: query.page ?? 1, pageSize: query.pageSize ?? 20 }); }
  listForCustomer(): Promise<PurchaseIntentResponse[]> { return Promise.resolve(this.result.intents); }
  updateStatus(): Promise<PurchaseIntentResponse | 'invalid_transition' | null> { return Promise.resolve(this.result.intents[0]!); }
}

describe('PurchaseIntentService', () => {
  it('requires trusted store contact configuration', async () => {
    const repository = new MemoryRepository();
    repository.contact = null;
    await expect(new PurchaseIntentService(repository).create('tenant-a', 'customer-a', request())).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns the trusted contact and explicit private-trade warning', async () => {
    const result = await new PurchaseIntentService(new MemoryRepository()).create('tenant-a', 'customer-a', request());
    expect(result.contact.wechatId).toBe('official-store');
    expect(result.riskNotice).toContain('平台不代收款');
  });

  it('rejects unavailable products instead of partially creating intents', async () => {
    const repository = new MemoryRepository();
    repository.result = { intents: [], invalidProductNames: ['已售商品'], reused: false };
    await expect(new PurchaseIntentService(repository).create('tenant-a', 'customer-a', request())).rejects.toBeInstanceOf(ConflictException);
  });
});

function request(): CreatePurchaseIntentRequest { return { source: 'cart', idempotencyKey: 'intent-key-001', riskAcknowledged: true }; }
function contact(): StoreContactProfileResponse { return { wechatId: 'official-store', qrMediaAssetId: 'asset-a', qrImageUrl: '/qr', enabled: true, updatedAt: new Date().toISOString() }; }
function intent(): PurchaseIntentResponse { return { id:'intent-a', productId:'product-a', variantId:'variant-a', productName:'藏品 A', productCode:'P-A', imageUrl:null, displayPrice:'100.00', source:'cart', status:'new', consumerPhoneMasked:'138****0000', duplicateHitCount:0, statusReason:null, privateSaleReceiptNo:null, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), history:[] }; }
