import { PlatformMerchants } from './infrastructure/platform-merchants.js';
import { PlatformMerchantsController } from './interfaces/platform-merchants.controller.js';
import { Module } from '@nestjs/common';

import { RegisterTenantService } from './application/register-tenant.service.js';
import { TenantAccessService } from './application/tenant-access.service.js';
import { TenantContextResolver } from './application/tenant-context.resolver.js';
import { TenantController } from './interfaces/tenant.controller.js';
import { RbacService } from './application/rbac.service.js';
import { AuditLogService } from './application/audit-log.service.js';
import { RbacController } from './interfaces/rbac.controller.js';
import { AuditController } from './interfaces/audit.controller.js';
import { RlsTenantProbeService } from './application/rls-tenant-probe.service.js';
import { RlsProbeController } from './interfaces/rls-probe.controller.js';
import { BillingModule } from '../billing/billing.module.js';
import { PublicTenantResolverService } from './application/public-tenant-resolver.service.js';

@Module({
  imports: [BillingModule],
  controllers: [
    PlatformMerchantsController,
    TenantController,
    RbacController,
    AuditController,
    RlsProbeController,
  ],
  providers: [
    PlatformMerchants,
    RegisterTenantService,
    TenantAccessService,
    TenantContextResolver,
    RbacService,
    AuditLogService,
    RlsTenantProbeService,
    PublicTenantResolverService,
  ],
  exports: [TenantContextResolver, PublicTenantResolverService],
})
export class TenantModule {}
