/** 商家端统一 API Client：鉴权恢复、弱网文案与租户头边界。 */
import type { MerchantSessionResponse } from '@saas/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { request } from './client';
import { MerchantApiError } from './errors';

const storage = new Map<string, string>();

describe('merchant api client', () => {
  beforeEach(() => {
    storage.clear();
    storage.set('saas.merchant.currentTenantId', 'tenant-a');
    storage.set('saas.merchant.accessToken', 'expired-access');
    storage.set('saas.merchant.refreshToken', 'refresh-1');
  });

  it('rotates once after 401 and retries with the server-confirmed tenant', async () => {
    const requestMock = vi.fn((options: UniApp.RequestOptions) => {
      const authorization = (options.header as Record<string, string> | undefined)?.Authorization;
      if (options.url.includes('/merchant/auth/refresh')) {
        options.success?.({
          data: {
            code: 0,
            message: 'ok',
            data: sessionResponse('access-2', 'refresh-2', 'tenant-a'),
            traceId: 'trace-refresh-1',
          },
          statusCode: 200,
          header: {},
          cookies: [],
        });
      } else if (authorization === 'Bearer expired-access') {
        options.success?.({
          data: {
            code: 40100,
            message: 'Authentication required',
            data: null,
            traceId: 'trace-401-1',
          },
          statusCode: 401,
          header: {},
          cookies: [],
        });
      } else {
        options.success?.({
          data: { code: 0, message: 'ok', data: { ok: true }, traceId: 'trace-ok-1' },
          statusCode: 200,
          header: {},
          cookies: [],
        });
      }
      return {} as UniApp.RequestTask;
    });
    installUniMock(requestMock);

    await expect(request<{ ok: boolean }>({ path: '/commerce/products' })).resolves.toEqual({
      ok: true,
    });
    expect(requestMock).toHaveBeenCalledTimes(3);
    expect(storage.get('saas.merchant.accessToken')).toBe('access-2');
    expect(storage.get('saas.merchant.refreshToken')).toBe('refresh-2');
    const retry = requestMock.mock.calls[2]?.[0];
    expect(retry?.header).toMatchObject({
      Authorization: 'Bearer access-2',
      'X-Tenant-Id': 'tenant-a',
    });
  });

  it('shares one refresh across concurrent 401 responses', async () => {
    let releaseRefresh: (() => void) | undefined;
    const refreshGate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    let refreshCount = 0;
    const requestMock = vi.fn((options: UniApp.RequestOptions) => {
      const authorization = (options.header as Record<string, string> | undefined)?.Authorization;
      if (options.url.includes('/merchant/auth/refresh')) {
        refreshCount += 1;
        void refreshGate.then(() =>
          options.success?.({
            data: {
              code: 0,
              message: 'ok',
              data: sessionResponse('access-2', 'refresh-2', 'tenant-a'),
              traceId: 'trace-refresh-2',
            },
            statusCode: 200,
            header: {},
            cookies: [],
          }),
        );
      } else if (authorization === 'Bearer expired-access') {
        options.success?.({
          data: {
            code: 40100,
            message: 'Authentication required',
            data: null,
            traceId: 'trace-401-2',
          },
          statusCode: 401,
          header: {},
          cookies: [],
        });
      } else {
        options.success?.({
          data: { code: 0, message: 'ok', data: { ok: true }, traceId: 'trace-ok-2' },
          statusCode: 200,
          header: {},
          cookies: [],
        });
      }
      return {} as UniApp.RequestTask;
    });
    installUniMock(requestMock);

    const requests = [
      request<{ ok: boolean }>({ path: '/commerce/products' }),
      request<{ ok: boolean }>({ path: '/commerce/private-sales' }),
    ];
    await vi.waitFor(() => expect(refreshCount).toBe(1));
    releaseRefresh?.();
    await expect(Promise.all(requests)).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(refreshCount).toBe(1);
  });

  it('clears stale credentials when refresh is rejected', async () => {
    const requestMock = vi.fn((options: UniApp.RequestOptions) => {
      options.success?.({
        data: {
          code: 40100,
          message: 'Authentication required',
          data: null,
          traceId: 'trace-401-3',
        },
        statusCode: 401,
        header: {},
        cookies: [],
      });
      return {} as UniApp.RequestTask;
    });
    installUniMock(requestMock);

    const error = await request({ path: '/commerce/products' }).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(MerchantApiError);
    expect(storage.has('saas.merchant.accessToken')).toBe(false);
    expect(storage.has('saas.merchant.refreshToken')).toBe(false);
    expect(storage.has('saas.merchant.currentTenantId')).toBe(false);
  });

  it('reports timeout without retrying a write as successful', async () => {
    const requestMock = vi.fn((options: UniApp.RequestOptions) => {
      options.fail?.({ errMsg: 'request:fail timeout' });
      return {} as UniApp.RequestTask;
    });
    installUniMock(requestMock);

    await expect(
      request({ path: '/commerce/purchase-intents/intent-1/confirm-sale', method: 'POST' }),
    ).rejects.toThrow('请求超时，请检查网络');
    expect(requestMock).toHaveBeenCalledTimes(1);
  });
});

function sessionResponse(
  accessToken: string,
  refreshToken: string,
  tenantId: string,
): MerchantSessionResponse {
  return {
    accessToken,
    refreshToken,
    expiresIn: 900,
    merchant: {
      id: 'merchant-a',
      email: 'merchant@example.com',
      displayName: '商家 A',
      actorType: 'merchant_owner',
    },
    tenant: { id: tenantId, name: '店铺 A', subdomain: 'store-a', status: 'active' },
    permissions: ['*'],
  };
}

function installUniMock(requestMock: ReturnType<typeof vi.fn>): void {
  vi.stubGlobal('uni', {
    getStorageSync: (key: string) => storage.get(key) ?? '',
    setStorageSync: (key: string, value: string) => storage.set(key, value),
    removeStorageSync: (key: string) => storage.delete(key),
    request: requestMock,
  });
}
