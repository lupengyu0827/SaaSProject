/** Gateway 认证入口角色边界测试。 */
import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { AdminAuthController } from '../src/auth/admin-auth.controller.js';
import { AdminTenantController } from '../src/auth/admin-tenant.controller.js';
import { CoreProxyService } from '../src/infrastructure/core-proxy.service.js';
import { MerchantAuthController } from '../src/auth/merchant-auth.controller.js';
import { MiniappAuthController } from '../src/auth/miniapp-auth.controller.js';
import type { SaasRequest } from '../src/pipeline/request-context.js';

function createRequest(actorType: NonNullable<SaasRequest['actor']>['type']): SaasRequest {
  return {
    tenantId: 'tenant-a',
    actor: { id: 'actor-a', type: actorType },
  } as SaasRequest;
}

describe('authentication role boundaries', () => {
  it('rejects a customer token from the merchant session endpoint', () => {
    expect(() => new MerchantAuthController().session(createRequest('customer'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a merchant token from the legacy admin session endpoint', () => {
    expect(() => new AdminAuthController().session(createRequest('merchant_owner'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a merchant token from the PC tenant usage endpoint', () => {
    expect(() =>
      new AdminTenantController(new CoreProxyService()).accessState(
        createRequest('merchant_owner'),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a merchant token from the customer session endpoint', () => {
    expect(() => new MiniappAuthController().session(createRequest('merchant_owner'))).toThrow(
      UnauthorizedException,
    );
  });
});
