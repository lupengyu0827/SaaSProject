import { Body, Controller, Get, Headers, Inject, Post } from '@nestjs/common';
import type {
  AdminSessionResponse,
  AuthTokensResponse,
  LoginRequest,
  LogoutResponse,
  MerchantLoginRequest,
  MerchantSessionResponse,
  MiniappLoginRequest,
  MiniappSessionContextResponse,
  MiniappSessionResponse,
  RefreshSessionRequest,
} from '@saas/contracts';

import { AuthService } from './auth.service.js';
import { CustomerAuthService } from './application/customer-auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService)
    private readonly auth: AuthService,
    @Inject(CustomerAuthService)
    private readonly customerAuth: CustomerAuthService,
  ) {}

  /** 微信小程序消费者登录。Core 根据公开店铺码解析可信租户。 */
  @Post('miniapp/login')
  miniappLogin(
    @Headers('x-store-code') storeCode: string,
    @Body() input: MiniappLoginRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<MiniappSessionResponse> {
    return this.customerAuth.login(storeCode, input.code, input.phoneCode, {
      requestId,
      userAgent,
    });
  }

  /** 一次性轮换消费者 Refresh Token。 */
  @Post('miniapp/refresh')
  miniappRefresh(
    @Headers('x-store-code') storeCode: string,
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<MiniappSessionResponse> {
    return this.customerAuth.refresh(storeCode, input.refreshToken, { requestId, userAgent });
  }

  /** 幂等撤销消费者 Refresh Token。 */
  @Post('miniapp/logout')
  miniappLogout(
    @Headers('x-store-code') storeCode: string,
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<LogoutResponse> {
    return this.customerAuth.logout(storeCode, input.refreshToken, { requestId, userAgent });
  }

  /** 查询 Gateway 已校验的消费者会话。 */
  @Get('miniapp/session')
  miniappSession(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-actor-id') actorId: string,
  ): Promise<MiniappSessionContextResponse> {
    return this.customerAuth.session(tenantId, actorId);
  }

  /** 商家小程序账号密码登录。 */
  @Post('merchant/login')
  merchantLogin(
    @Body() input: MerchantLoginRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<MerchantSessionResponse> {
    return this.auth.merchantLogin(input, { requestId, userAgent });
  }

  /** 商家小程序轮换 Refresh Token。 */
  @Post('merchant/refresh')
  merchantRefresh(
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<MerchantSessionResponse> {
    return this.auth.merchantRefresh(input.refreshToken, { requestId, userAgent });
  }

  /** 商家小程序退出。 */
  @Post('merchant/logout')
  async merchantLogout(
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<LogoutResponse> {
    await this.auth.logout(input.refreshToken, { requestId, userAgent });
    return { loggedOut: true };
  }

  /** 查询 Gateway 已校验的商家会话。 */
  @Get('merchant/session')
  merchantSession(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-actor-id') actorId: string,
  ): Promise<Omit<MerchantSessionResponse, keyof AuthTokensResponse>> {
    return this.auth.merchantSession(tenantId, actorId);
  }

  @Post('login')
  login(
    @Body() input: LoginRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<AuthTokensResponse> {
    return this.auth.login(input, { requestId, userAgent });
  }

  @Post('refresh')
  refresh(
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<AuthTokensResponse> {
    return this.auth.refresh(input.refreshToken, { requestId, userAgent });
  }

  @Post('logout')
  async logout(
    @Body() input: RefreshSessionRequest,
    @Headers('x-request-id') requestId?: string,
    @Headers('user-agent') userAgent?: string,
  ): Promise<LogoutResponse> {
    await this.auth.logout(input.refreshToken, { requestId, userAgent });
    return { loggedOut: true };
  }

  /** 查询已通过 Gateway 校验的当前管理员会话。 */
  @Get('session')
  session(
    @Headers('x-tenant-id') tenantId: string,
    @Headers('x-actor-id') actorId: string,
  ): Promise<AdminSessionResponse> {
    return this.auth.session(tenantId, actorId);
  }
}
