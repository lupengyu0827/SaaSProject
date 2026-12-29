import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { MerchantPurchaseIntentController, MiniappPurchaseIntentController } from '../src/purchase-intent/purchase-intent.controller.js';
import type { SaasRequest } from '../src/pipeline/request-context.js';

describe('purchase intent gateway boundary', () => {
  it('forwards consumer identity only from verified context', async () => {
    const core = { request: vi.fn().mockResolvedValue({ intents: [] }) };
    await new MiniappPurchaseIntentController(core as never).create(request('customer'), { source:'cart', idempotencyKey:'intent-001', riskAcknowledged:true });
    expect(core.request).toHaveBeenCalledWith('/purchase-intents', { tenantId:'tenant-a', actorId:'actor-a', requestId:'request-a' }, expect.objectContaining({ method:'POST' }));
  });

  it('rejects merchant identity on the consumer endpoint', () => {
    const controller = new MiniappPurchaseIntentController({ request: vi.fn() } as never);
    expect(() => controller.create(request('merchant_owner'), { source:'cart', idempotencyKey:'intent-001', riskAcknowledged:true })).toThrow(UnauthorizedException);
  });

  it('rejects customer identity on merchant monitoring endpoints', () => {
    const controller = new MerchantPurchaseIntentController({ request: vi.fn() } as never);
    expect(() => controller.getContact(request('customer'))).toThrow(UnauthorizedException);
  });

  it('forwards sale confirmation with trusted merchant context', async () => {
    const core = { request: vi.fn().mockResolvedValue({ receipt:{}, reused:false }) };
    await new MerchantPurchaseIntentController(core as never).confirmSale(
      request('merchant_owner'),
      'intent-a',
      { idempotencyKey:'sale-key-001', declarationAcknowledged:true },
    );
    expect(core.request).toHaveBeenCalledWith(
      '/purchase-intents/intent-a/confirm-sale',
      { tenantId:'tenant-a', actorId:'actor-a', requestId:'request-a' },
      expect.objectContaining({ method:'POST' }),
    );
  });
});

function request(type: 'customer' | 'merchant_owner'): SaasRequest {
  return { tenantId:'tenant-a', actor:{ id:'actor-a', type }, requestId:'request-a' } as unknown as SaasRequest;
}
