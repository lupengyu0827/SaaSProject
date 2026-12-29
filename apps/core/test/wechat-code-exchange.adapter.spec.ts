/** 微信身份适配器测试：覆盖手机号 code 交换、token 缓存与隐私安全错误。 */
import { BadGatewayException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WechatCodeExchangeAdapter } from '../src/auth/infrastructure/adapters/wechat-code-exchange.adapter.js';

describe('WechatCodeExchangeAdapter phone number exchange', () => {
  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.WECHAT_MINI_APP_ID = 'test-app-id';
    process.env.WECHAT_MINI_APP_SECRET = 'test-app-secret';
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.NODE_ENV;
    delete process.env.WECHAT_MINI_APP_ID;
    delete process.env.WECHAT_MINI_APP_SECRET;
    delete process.env.WECHAT_DEVELOPMENT_MOCK_PHONE;
    delete process.env.WECHAT_DEVELOPMENT_MOCK_OPEN_ID;
    vi.unstubAllGlobals();
  });

  it('returns a stable mock identity with explicit opt-in without calling WeChat', async () => {
    process.env.NODE_ENV = 'production';
    vi.stubEnv('WECHAT_ALLOW_DEVELOPMENT_MOCK', 'true');
    process.env.WECHAT_DEVELOPMENT_MOCK_OPEN_ID = 'local-customer';
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      new WechatCodeExchangeAdapter().exchangeCode('wx-code', { allowDevelopmentMock: true }),
    ).resolves.toEqual({ openId: 'local-customer' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires real WeChat credentials when identity mock is not allowed', async () => {
    delete process.env.WECHAT_MINI_APP_SECRET;

    await expect(new WechatCodeExchangeAdapter().exchangeCode('wx-code')).rejects.toThrow(
      '微信登录尚未配置',
    );
  });

  it('returns the configured mock phone only with explicit opt-in', async () => {
    process.env.NODE_ENV = 'production';
    vi.stubEnv('WECHAT_ALLOW_DEVELOPMENT_MOCK', 'true');
    process.env.WECHAT_DEVELOPMENT_MOCK_PHONE = '18812345678';
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      new WechatCodeExchangeAdapter().exchangePhoneCode('dev-mock-phone-authorized'),
    ).resolves.toEqual({ phoneNumber: '18812345678', countryCode: '86' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['production', 'development'])('rejects mock by default in %s', async (env) => {
    vi.stubEnv('WECHAT_ALLOW_DEVELOPMENT_MOCK', undefined);
    process.env.NODE_ENV = env;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'server-token', expires_in: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ errcode: 40029 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      new WechatCodeExchangeAdapter().exchangePhoneCode('dev-mock-phone-authorized'),
    ).rejects.toThrow('微信手机号授权凭证已失效');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('exchanges phone codes and reuses the server access token', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'server-token', expires_in: 7200 }))
      .mockResolvedValueOnce(
        jsonResponse({
          errcode: 0,
          phone_info: { purePhoneNumber: '13800138000', countryCode: '86' },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          errcode: 0,
          phone_info: { purePhoneNumber: '13900139000', countryCode: '86' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const adapter = new WechatCodeExchangeAdapter();

    await expect(adapter.exchangePhoneCode('phone-code-1')).resolves.toEqual({
      phoneNumber: '13800138000',
      countryCode: '86',
    });
    await expect(adapter.exchangePhoneCode('phone-code-2')).resolves.toEqual({
      phoneNumber: '13900139000',
      countryCode: '86',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns a safe error when the phone code has expired', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(jsonResponse({ access_token: 'server-token', expires_in: 7200 }))
        .mockResolvedValueOnce(jsonResponse({ errcode: 40029 })),
    );

    await expect(new WechatCodeExchangeAdapter().exchangePhoneCode('expired-code')).rejects.toThrow(
      new BadGatewayException('微信手机号授权凭证已失效，请重新授权'),
    );
  });

  it('refreshes an invalid server token once before retrying the same phone code', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'expired-token', expires_in: 7200 }))
      .mockResolvedValueOnce(jsonResponse({ errcode: 42001 }))
      .mockResolvedValueOnce(jsonResponse({ access_token: 'fresh-token', expires_in: 7200 }))
      .mockResolvedValueOnce(
        jsonResponse({
          errcode: 0,
          phone_info: { purePhoneNumber: '13800138000', countryCode: '86' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(new WechatCodeExchangeAdapter().exchangePhoneCode('phone-code')).resolves.toEqual({
      phoneNumber: '13800138000',
      countryCode: '86',
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

function jsonResponse(payload: object): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}
