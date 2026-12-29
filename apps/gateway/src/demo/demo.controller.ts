import { Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import {
  EnforceQuota,
  MeterUsage,
  RequireFeature,
  RequirePermission,
} from '../pipeline/pipeline.metadata.js';

@Controller('demo')
@ApiTags('演示能力')
export class DemoController {
  @Get('advanced-report')
  @ApiOperation({ summary: '查询高级报表演示', description: '演示 Feature、Quota、RBAC 和计量管道。' })
  @RequireFeature('reports.advanced')
  @EnforceQuota('api_calls')
  @MeterUsage('api_calls')
  @RequirePermission('reports.read')
  getAdvancedReport(): { message: string } {
    return { message: 'Advanced report access granted' };
  }

  @Post('advanced-report/refresh')
  @ApiOperation({ summary: '刷新高级报表演示', description: '演示受权限和配额控制的写操作。' })
  @RequireFeature('reports.advanced')
  @EnforceQuota('api_calls')
  @MeterUsage('api_calls')
  @RequirePermission('reports.refresh')
  refreshAdvancedReport(): { message: string } {
    return { message: 'Advanced report refresh accepted' };
  }
}
