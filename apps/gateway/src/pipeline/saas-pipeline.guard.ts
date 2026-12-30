import { CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { GatewayPolicyEngine } from './gateway-policy.engine.js';
import {
  IS_PUBLIC,
  QUOTA_METRIC,
  REQUIRED_FEATURE,
  REQUIRED_PERMISSION,
} from './pipeline.metadata.js';
import { RbacClient } from './rbac.client.js';
import { AuthTokenVerifier } from './auth-token.verifier.js';
import type { SaasRequest } from './request-context.js';
import { TenantStateClient } from './tenant-state.client.js';

@Injectable()
export class SaasPipelineGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(TenantStateClient)
    private readonly stateClient: TenantStateClient,
    @Inject(GatewayPolicyEngine)
    private readonly policy: GatewayPolicyEngine,
    @Inject(RbacClient)
    private readonly rbac: RbacClient,
    @Inject(AuthTokenVerifier)
    private readonly tokens: AuthTokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<SaasRequest>();
    const requestedTenantId = request.header('x-tenant-id');
    const claims = this.tokens.verify(request.header('authorization'), requestedTenantId);
    const tenantId = claims.tenantId;
    request.tenantId = tenantId;
    request.actor = { id: claims.sub, type: claims.actorType };
    request.tenantState = await this.stateClient.get(tenantId);
    this.policy.enforce(request.tenantState, {
      method: request.method,
      requiredFeature: this.reflector.getAllAndOverride<string>(REQUIRED_FEATURE, [
        context.getHandler(),
        context.getClass(),
      ]),
      quotaMetric: this.reflector.getAllAndOverride<string>(QUOTA_METRIC, [
        context.getHandler(),
        context.getClass(),
      ]),
    });
    await this.rbac.enforce(
      tenantId,
      request.actor.id,
      this.reflector.getAllAndOverride<string>(REQUIRED_PERMISSION, [
        context.getHandler(),
        context.getClass(),
      ]),
      request.actor.type === 'merchant_staff',
    );
    return true;
  }
}
