/** 微信 jscode2session 适配器，密钥只从服务端环境变量读取。 */
import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MINIAPP_DEVELOPMENT_MOCK_PHONE_CODE } from '@saas/contracts';
import type {
  WechatCodeExchangeOptions,
  WechatIdentity,
  WechatIdentityPort,
  WechatPhoneNumber,
} from '../../application/ports/wechat-identity.port.js';

interface WechatSessionPayload {
  openid?: string;
  unionid?: string;
  errcode?: number;
}

interface WechatAccessTokenPayload {
  access_token?: string;
  expires_in?: number;
  errcode?: number;
}

interface WechatPhonePayload {
  errcode?: number;
  phone_info?: {
    phoneNumber?: string;
    purePhoneNumber?: string;
    countryCode?: string;
  };
}

const DEFAULT_DEVELOPMENT_MOCK_PHONE = '18800008820';
const DEFAULT_DEVELOPMENT_MOCK_OPEN_ID = 'development-mock-customer';

@Injectable()
export class WechatCodeExchangeAdapter implements WechatIdentityPort {
  private cachedAccessToken?: { value: string; expiresAt: number };

  /** 使用临时 code 向微信服务端交换稳定身份。 */
  async exchangeCode(
    code: string,
    options: WechatCodeExchangeOptions = {},
  ): Promise<WechatIdentity> {
    if (options.allowDevelopmentMock && isNonProductionRuntime()) {
      return {
        openId: process.env.WECHAT_DEVELOPMENT_MOCK_OPEN_ID ?? DEFAULT_DEVELOPMENT_MOCK_OPEN_ID,
      };
    }
    const { appId, appSecret } = this.credentials();
    const query = new URLSearchParams({
      appid: appId,
      secret: appSecret,
      js_code: code,
      grant_type: 'authorization_code',
    });
    const response = await fetch(
      `https://api.weixin.qq.com/sns/jscode2session?${query.toString()}`,
    );
    const payload = (await response.json()) as WechatSessionPayload;
    if (!response.ok || payload.errcode || !payload.openid)
      throw new BadGatewayException('微信登录服务暂时不可用');
    return { openId: payload.openid, unionId: payload.unionid };
  }

  /** 使用手机号快速验证的一次性 code 换取手机号；不记录 code、access token 或手机号。 */
  async exchangePhoneCode(phoneCode: string): Promise<WechatPhoneNumber> {
    if (isDevelopmentMockPhoneCode(phoneCode)) {
      return {
        phoneNumber: readDevelopmentMockPhone(),
        countryCode: '86',
      };
    }
    return this.requestPhoneNumber(phoneCode, true);
  }

  private async requestPhoneNumber(
    phoneCode: string,
    retryExpiredToken: boolean,
  ): Promise<WechatPhoneNumber> {
    const accessToken = await this.getAccessToken();
    const response = await fetch(
      `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: phoneCode }),
      },
    );
    const payload = (await response.json()) as WechatPhonePayload;
    if (retryExpiredToken && (payload.errcode === 40014 || payload.errcode === 42001)) {
      this.cachedAccessToken = undefined;
      return this.requestPhoneNumber(phoneCode, false);
    }
    if (!response.ok || payload.errcode || !payload.phone_info?.purePhoneNumber) {
      if (payload.errcode === 40029 || payload.errcode === 40163) {
        throw new BadGatewayException('微信手机号授权凭证已失效，请重新授权');
      }
      if (payload.errcode === 45011) {
        throw new BadGatewayException('微信手机号验证请求过于频繁，请稍后重试');
      }
      throw new BadGatewayException('微信手机号验证服务暂时不可用');
    }
    return {
      phoneNumber: payload.phone_info.purePhoneNumber,
      countryCode: payload.phone_info.countryCode ?? '86',
    };
  }

  /** 获取并短时缓存服务端 access_token，提前 5 分钟失效以避免临界请求失败。 */
  private async getAccessToken(): Promise<string> {
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAt > Date.now()) {
      return this.cachedAccessToken.value;
    }
    const { appId, appSecret } = this.credentials();
    const query = new URLSearchParams({
      grant_type: 'client_credential',
      appid: appId,
      secret: appSecret,
    });
    const response = await fetch(`https://api.weixin.qq.com/cgi-bin/token?${query.toString()}`);
    const payload = (await response.json()) as WechatAccessTokenPayload;
    if (!response.ok || payload.errcode || !payload.access_token) {
      if (payload.errcode === 40013 || payload.errcode === 40125) {
        throw new ServiceUnavailableException(
          '微信登录配置有误：appid 或 appsecret 不正确，请核对服务端配置',
        );
      }
      throw new BadGatewayException('微信手机号验证服务暂时不可用');
    }
    const ttlSeconds = Math.max(60, (payload.expires_in ?? 7200) - 300);
    this.cachedAccessToken = {
      value: payload.access_token,
      expiresAt: Date.now() + ttlSeconds * 1000,
    };
    return payload.access_token;
  }

  private credentials(): { appId: string; appSecret: string } {
    const appId = process.env.WECHAT_MINI_APP_ID;
    const appSecret = process.env.WECHAT_MINI_APP_SECRET;
    if (!appId || !appSecret) {
      throw new ServiceUnavailableException(
        '微信登录尚未配置：请在根目录 .env 填写 WECHAT_MINI_APP_ID 与 WECHAT_MINI_APP_SECRET 后重启 Core',
      );
    }
    return { appId, appSecret };
  }
}

/**
 * 个人主体无法开通手机号快速验证时的本地联调入口。
 * 专用模拟 code 在生产环境永远无效，生产请求仍必须经过微信服务端交换。
 */
function isDevelopmentMockPhoneCode(phoneCode: string): boolean {
  return isNonProductionRuntime() && phoneCode === MINIAPP_DEVELOPMENT_MOCK_PHONE_CODE;
}

function isNonProductionRuntime(): boolean {
  return process.env.NODE_ENV !== 'production';
}

function readDevelopmentMockPhone(): string {
  const phoneNumber = process.env.WECHAT_DEVELOPMENT_MOCK_PHONE ?? DEFAULT_DEVELOPMENT_MOCK_PHONE;
  if (!/^1\d{10}$/.test(phoneNumber)) {
    throw new ServiceUnavailableException('开发环境模拟手机号格式无效');
  }
  return phoneNumber;
}
