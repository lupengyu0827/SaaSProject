import { Controller, Delete, ForbiddenException, Headers, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from './pipeline.metadata.js';
import { TenantStateClient } from './tenant-state.client.js';

@Controller('internal/cache')
@ApiTags('内部缓存管理')
@Public()
export class CacheInvalidationController {
  constructor(private readonly stateClient: TenantStateClient) {}

  @Delete('tenants/:tenantId')
  @ApiOperation({ summary: '清除租户策略缓存', description: '仅供内部服务在租户或套餐配置变更后主动失效缓存。' })
  async invalidate(
    @Param('tenantId') tenantId: string,
    @Headers('x-internal-key') internalKey?: string,
  ): Promise<{ invalidated: true }> {
    if (internalKey !== (process.env.INTERNAL_API_KEY ?? 'local-internal-key')) {
      throw new ForbiddenException('Invalid internal key');
    }
    await this.stateClient.invalidate(tenantId);
    return { invalidated: true };
  }
}
