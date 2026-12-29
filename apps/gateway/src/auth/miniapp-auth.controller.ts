/** Gateway 小程序认证入口，只转发身份交换，不持有微信密钥。 */
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  LogoutResponse,
  MiniappSessionContextResponse,
  MiniappSessionResponse,
} from '@saas/contracts';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../pipeline/pipeline.metadata.js';
import { MiniappLoginDto, RefreshSessionDto } from '../http/dto/auth.dto.js';
import type { SaasRequest } from '../pipeline/request-context.js';

@Controller('miniapp/auth')
@ApiTags('消费者小程序认证')
export class MiniappAuthController {
  /** 转发微信登录到 Core，由 Core 根据公开店铺码解析可信租户。 */
  @Public()
  @Post('login')
  @ApiOperation({
    summary: '消费者微信登录 / 手机号快捷登录',
    description:
      'code 为 wx.login 临时凭证；可同时传入 getPhoneNumber 返回的 phoneCode，在建立消费者会话时绑定手机号。不传 phoneCode 时保持静默登录。',
  })
  async login(
    @Req() request: SaasRequest,
    @Headers('x-store-code') storeCode: string | undefined,
    @Body() input: MiniappLoginDto,
  ): Promise<MiniappSessionResponse> {
    return this.forward('/login', input, {
      ...this.requestContext(request),
      storeCode: requireStoreCode(storeCode),
    });
  }

  /** 轮换一次性消费者 Refresh Token。 */
  @Public()
  @Post('refresh')
  @ApiOperation({
    summary: '刷新消费者令牌',
    description: '轮换消费者会话的一次性 Refresh Token。',
  })
  refresh(
    @Req() request: SaasRequest,
    @Headers('x-store-code') storeCode: string | undefined,
    @Body() input: RefreshSessionDto,
  ): Promise<MiniappSessionResponse> {
    return this.forward('/refresh', input, {
      ...this.requestContext(request),
      storeCode: requireStoreCode(storeCode),
    });
  }

  /** 幂等撤销消费者 Refresh Token。 */
  @Public()
  @Post('logout')
  @ApiOperation({ summary: '消费者退出登录', description: '幂等撤销消费者 Refresh Token。' })
  logout(
    @Req() request: SaasRequest,
    @Headers('x-store-code') storeCode: string | undefined,
    @Body() input: RefreshSessionDto,
  ): Promise<LogoutResponse> {
    return this.forward('/logout', input, {
      ...this.requestContext(request),
      storeCode: requireStoreCode(storeCode),
    });
  }

  /** 返回当前消费者会话；拒绝商家和管理员 Token。 */
  @Get('session')
  @ApiOperation({ summary: '查询消费者会话', description: '返回当前消费者身份和店铺租户上下文。' })
  session(@Req() request: SaasRequest): Promise<MiniappSessionContextResponse> {
    if (!request.tenantId || !request.actor || request.actor.type !== 'customer') {
      throw new UnauthorizedException('Customer authentication context is unavailable');
    }
    return this.forward('/session', undefined, {
      tenantId: request.tenantId,
      actorId: request.actor.id,
      requestId: request.requestId,
      userAgent: request.header('user-agent'),
    });
  }

  private requestContext(request: SaasRequest): { requestId?: string; userAgent?: string } {
    return { requestId: request.requestId, userAgent: request.header('user-agent') };
  }

  private async forward<T>(
    path: string,
    body?: unknown,
    context: {
      actorId?: string;
      requestId?: string;
      userAgent?: string;
      tenantId?: string;
      storeCode?: string;
    } = {},
  ): Promise<T> {
    const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
    const response = await fetch(`${coreBaseUrl}/api/auth/miniapp${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'content-type': 'application/json',
        'x-tenant-id': context.tenantId ?? '',
        'x-store-code': context.storeCode ?? '',
        'x-actor-id': context.actorId ?? '',
        'x-request-id': context.requestId ?? '',
        'user-agent': context.userAgent ?? '',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const payload = text ? (JSON.parse(text) as T) : null;
    if (!response.ok) {
      throw new HttpException(
        payload && typeof payload === 'object' ? payload : { message: 'Core 服务返回空响应' },
        response.status,
      );
    }
    if (payload === null) throw new HttpException('Core 服务返回空响应', 502);
    return payload;
  }
}

function requireStoreCode(storeCode: string | undefined): string {
  if (!storeCode || !/^s_[a-f0-9]{16}$/.test(storeCode)) {
    throw new BadRequestException('Valid X-Store-Code header is required');
  }
  return storeCode;
}
