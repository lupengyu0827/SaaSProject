import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpException,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
} from '@nestjs/common';
import type { PlatformMerchant, UpdatePlatformMerchant } from '@saas/contracts';
import type { SaasRequest } from '../pipeline/request-context.js';
import { TenantStateClient } from '../pipeline/tenant-state.client.js';

@Controller('admin/tenant/merchants')
export class PlatformMerchantsController {
  constructor(@Inject(TenantStateClient) private readonly states: TenantStateClient) {}
  @Get() @ApiOperation({ summary: '查询平台商家列表' }) list(
    @Req() req: SaasRequest,
  ): Promise<PlatformMerchant[]> {
    return this.proxy<PlatformMerchant[]>(req);
  }
  @Get(':id') @ApiOperation({ summary: '查询商家详情' }) detail(
    @Req() req: SaasRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PlatformMerchant> {
    return this.proxy<PlatformMerchant>(req, '/' + id);
  }
  @Patch(':id') @ApiOperation({ summary: '修改商家名称和状态' }) async update(
    @Req() req: SaasRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdatePlatformMerchant,
  ): Promise<{ updated: boolean }> {
    if (!input) throw new ForbiddenException();
    const result = await this.proxy<{ updated: boolean }>(req, '/' + id, input);
    await this.states.invalidate(id.toLowerCase());
    return result;
  }
  private async proxy<T>(req: SaasRequest, path = '', body?: UpdatePlatformMerchant): Promise<T> {
    if (req.actor?.type !== 'admin_user' || !req.headers.authorization)
      throw new ForbiddenException();
    const response = await fetch(
      (process.env.CORE_BASE_URL ?? 'http://localhost:3101') + '/api/platform/merchants' + path,
      {
        method: body ? 'PATCH' : 'GET',
        headers: { authorization: req.headers.authorization, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    const payload = (await response.json()) as object;
    if (!response.ok) throw new HttpException(payload, response.status);
    return payload as T;
  }
}
