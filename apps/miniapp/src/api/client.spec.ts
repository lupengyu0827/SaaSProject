/** 小程序统一 API Client 单元测试。 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requestApi } from './client';
import { ApiClientError } from './errors';

const storage = new Map<string, string>();

describe('miniapp api client', () => {
  beforeEach(() => {
    storage.clear();
    storage.set('saas.accessToken', 'access-1');
  });

  it('injects signed token and request id without trusting a client tenant header', async () => {
    const request = vi.fn((options: UniApp.RequestOptions) => {
      options.success?.({
        data: { code: 0, message: 'ok', data: { ok: true }, traceId: 'trace-1' },
        statusCode: 200,
        header: {},
        cookies: [],
      });
      return {} as UniApp.RequestTask;
    });
    installUniMock(request);

    await expect(
      requestApi<{ ok: boolean }>({ path: '/orders', method: 'POST', body: { sku: 'SKU-1' } }),
    ).resolves.toEqual({ ok: true });

    const options = request.mock.calls[0]?.[0];
    expect(options?.header).toMatchObject({
      Authorization: 'Bearer access-1',
      'content-type': 'application/json',
    });
    expect((options?.header as Record<string, string>)['X-Tenant-Id']).toBeUndefined();
    expect((options?.header as Record<string, string>)['X-Request-Id']).toMatch(/^mini-/);
    expect(options?.data).toEqual({ sku: 'SKU-1' });
  });

  it('passes through bare payloads without an envelope', async () => {
    const request = vi.fn((options: UniApp.RequestOptions) => {
      options.success?.({ data: { list: [] }, statusCode: 200, header: {}, cookies: [] });
      return {} as UniApp.RequestTask;
    });
    installUniMock(request);

    await expect(requestApi<{ list: unknown[] }>({ path: '/products' })).resolves.toEqual({
      list: [],
    });
  });

  it('surfaces backend message from an error envelope', async () => {
    const request = vi.fn((options: UniApp.RequestOptions) => {
      options.success?.({
        data: { code: 40300, message: '无权限', data: null, traceId: 'trace-2' },
        statusCode: 403,
        header: {},
        cookies: [],
      });
      return {} as UniApp.RequestTask;
    });
    installUniMock(request);

    const error = await requestApi({ path: '/products' }).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ message: '无权限', code: 40300, traceId: 'trace-2' });
  });

  it('rotates an expired customer session once and retries with the new token', async () => {
    storage.set('saas.currentStoreCode', 's_0123456789abcdef');
    storage.set('saas.refreshToken', 'refresh-1');
    const request = vi.fn((options: UniApp.RequestOptions) => {
      const authorization = (options.header as Record<string, string> | undefined)?.Authorization;
      if (options.url.includes('/miniapp/auth/refresh')) {
        options.success?.({
          data: {
            code: 0,
            message: 'ok',
            data: { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900 },
            traceId: 'trace-refresh',
          },
          statusCode: 200,
          header: {},
          cookies: [],
        });
      } else if (authorization === 'Bearer access-1') {
        options.success?.({
          data: {
            code: 40100,
            message: 'Authentication required',
            data: null,
            traceId: 'trace-401',
          },
          statusCode: 401,
          header: {},
          cookies: [],
        });
      } else {
        options.success?.({
          data: { code: 0, message: 'ok', data: { ok: true }, traceId: 'trace-ok' },
          statusCode: 200,
          header: {},
          cookies: [],
        });
      }
      return {} as UniApp.RequestTask;
    });
    installUniMock(request);

    await expect(requestApi<{ ok: boolean }>({ path: '/cart' })).resolves.toEqual({ ok: true });
    expect(request).toHaveBeenCalledTimes(3);
    expect(storage.get('saas.accessToken')).toBe('access-2');
    expect(storage.get('saas.refreshToken')).toBe('refresh-2');
    expect(request.mock.calls[2]?.[0]?.header).toMatchObject({
      Authorization: 'Bearer access-2',
    });
  });

  it('maps timeout failures to a page-safe error', async () => {
    const request = vi.fn((options: UniApp.RequestOptions) => {
      options.fail?.({ errMsg: 'request:fail timeout' });
      return {} as UniApp.RequestTask;
    });
    installUniMock(request);

    await expect(requestApi({ path: '/products' })).rejects.toThrow('请求超时，请检查网络后重试');
  });
});

function installUniMock(request: ReturnType<typeof vi.fn>): void {
  vi.stubGlobal('uni', {
    getStorageSync: (key: string) => storage.get(key) ?? '',
    setStorageSync: (key: string, value: string) => storage.set(key, value),
    removeStorageSync: (key: string) => storage.delete(key),
    request,
  });
}
