import { Controller, Get } from '@nestjs/common';
import { SERVICE_NAMES, type HealthResponse } from '@saas/contracts';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../pipeline/pipeline.metadata.js';

@Controller('health')
@ApiTags('系统状态')
@Public()
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Gateway 健康检查', description: '用于部署探针确认 Gateway HTTP 服务正常运行。' })
  getHealth(): HealthResponse {
    return {
      service: SERVICE_NAMES.GATEWAY,
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
