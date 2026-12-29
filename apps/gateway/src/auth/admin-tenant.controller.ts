import { Controller, Get, Inject, Req, UnauthorizedException } from '@nestjs/common';
import type { TenantAccessState } from '@saas/contracts';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { CoreProxyService } from '../infrastructure/core-proxy.service.js';
import { RequirePermission } from '../pipeline/pipeline.metadata.js';
import type { SaasRequest } from '../pipeline/request-context.js';

/** PC 监管端当前租户套餐与用量，只接受管理员可信会话。 */
@Controller('admin/tenant')
@ApiTags('PC 租户监管')
export class AdminTenantController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Get('access-state')
  @RequirePermission('products.read')
  @ApiOperation({ summary: '查询当前租户商品额度与用量' })
  accessState(@Req() request: SaasRequest): Promise<TenantAccessState> {
    if (!request.tenantId || !request.actor || request.actor.type !== 'admin_user') {
      throw new UnauthorizedException('Authentication context is unavailable');
    }
    return this.core.tenantAccessState(request.tenantId, request.requestId ?? '');
  }
}
