import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { MiniappCartController } from '../src/cart/miniapp-cart.controller.js';
import type { SaasRequest } from '../src/pipeline/request-context.js';

describe('MiniappCartController', () => {
  it('forwards only the trusted customer and tenant context', async () => {
    const core = { request: vi.fn().mockResolvedValue({ items: [], summary: {} }) };
    await new MiniappCartController(core as never).add(request('customer'), {
      variantId: '11111111-1111-4111-8111-111111111111', quantity: 1,
    });
    expect(core.request).toHaveBeenCalledWith('/cart/items', {
      tenantId: 'tenant-a', actorId: 'customer-a', requestId: 'request-a',
    }, expect.objectContaining({ method: 'POST' }));
  });

  it('rejects merchant tokens at the consumer cart boundary', () => {
    const controller = new MiniappCartController({ request: vi.fn() } as never);
    expect(() => controller.get(request('merchant_owner'))).toThrow(UnauthorizedException);
  });
});

function request(type: 'customer' | 'merchant_owner'): SaasRequest {
  return {
    tenantId: 'tenant-a', actor: { id: 'customer-a', type }, requestId: 'request-a',
  } as unknown as SaasRequest;
}
