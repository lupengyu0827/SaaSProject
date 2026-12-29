/**
 * 商家端统一 API Client。
 * 所有业务模块的 HTTP 请求必须经过本 Client（页面禁止直接发 HTTP，见 AGENTS.md）：
 * - 统一注入 Authorization / X-Tenant-Id / X-Request-Id 与 15s 超时；
 * - 业务请求 401 时轮换一次 Refresh Token，并仅重试原请求一次；
 * - 统一解析 Gateway 信封（unwrapApiData）与错误 message；
 * - 登录 / 刷新等未登录场景传 `credentials: {}` 跳过认证头。
 */
import type { MerchantSessionResponse } from '@saas/contracts';

import {
  clearMerchantSession,
  getMerchantAccessToken,
  getMerchantApiBaseUrl,
  getMerchantRefreshToken,
  getMerchantTenantId,
  saveMerchantSession,
  saveMerchantTenantId,
} from '../config/runtime';
import { isErrorEnvelope, unwrapApiData } from './envelope';
import { MerchantApiError } from './errors';

export interface MerchantRequestOptions {
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: unknown;
  /** URL 查询参数；undefined/null 值自动剔除。 */
  query?: object;
  /** 显式凭据；登录 / 刷新等未登录场景传 `{}`。缺省时自动从 runtime 读取并校验。 */
  credentials?: { accessToken?: string; tenantId?: string };
  /** X-Request-Id 前缀，便于链路追踪。 */
  source?: string;
  timeout?: number;
  /** 非 2xx 且响应无 message 时的兜底文案，可传函数按状态码区分。 */
  fallbackMessage?: string | ((statusCode: number) => string);
}

const REQUEST_TIMEOUT_MS = 15_000;
let refreshPromise: Promise<{ accessToken: string; tenantId: string }> | null = null;

/** 发起带认证的 HTTP 请求并解出业务数据。 */
export async function request<T>(options: MerchantRequestOptions): Promise<T> {
  const explicitCredentials = options.credentials !== undefined;
  const credentials = explicitCredentials
    ? options.credentials!
    : {
        accessToken: getMerchantAccessToken() ?? undefined,
        tenantId: getMerchantTenantId() ?? undefined,
      };
  if (!credentials.accessToken || !credentials.tenantId) {
    if (!explicitCredentials) throw new MerchantApiError('请先登录店铺');
  }
  try {
    return await executeRequest<T>(options, credentials);
  } catch (error: unknown) {
    if (explicitCredentials || !(error instanceof MerchantApiError) || error.statusCode !== 401) {
      throw error;
    }
    const recovered = await recoverMerchantCredentials();
    return executeRequest<T>(options, recovered);
  }
}

function executeRequest<T>(
  options: MerchantRequestOptions,
  credentials: { accessToken?: string; tenantId?: string },
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const {
      path,
      method = 'GET',
      data,
      query,
      source = 'merchant',
      timeout = REQUEST_TIMEOUT_MS,
    } = options;
    void uni.request({
      url: `${getMerchantApiBaseUrl()}${path}${buildQueryString(query)}`,
      method: method as UniApp.RequestOptions['method'],
      data: data as UniApp.RequestOptions['data'],
      header: buildAuthHeaders(source, credentials),
      timeout,
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(unwrapApiData(response.data) as T);
          return;
        }
        const fallback =
          typeof options.fallbackMessage === 'function'
            ? options.fallbackMessage(response.statusCode)
            : options.fallbackMessage;
        reject(
          new MerchantApiError(
            extractErrorMessage(response.data, fallback),
            response.statusCode,
            isErrorEnvelope(response.data) ? response.data.traceId : undefined,
            isErrorEnvelope(response.data) ? (response.data as { data?: unknown }).data : undefined,
          ),
        );
      },
      fail: (failure) => reject(new MerchantApiError(getNetworkMessage(failure.errMsg))),
    });
  });
}

/** 并发 401 共用同一次 Refresh 轮换，避免一次性 Refresh Token 被并发消费。 */
function recoverMerchantCredentials(): Promise<{ accessToken: string; tenantId: string }> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = rotateMerchantSession();
  return refreshPromise.finally(() => {
    refreshPromise = null;
  });
}

async function rotateMerchantSession(): Promise<{ accessToken: string; tenantId: string }> {
  const refreshToken = getMerchantRefreshToken();
  if (!refreshToken) {
    clearMerchantSession();
    throw new MerchantApiError('登录状态已失效，请重新登录', 401);
  }
  try {
    const session = await executeRequest<MerchantSessionResponse>(
      {
        path: '/merchant/auth/refresh',
        method: 'POST',
        data: { refreshToken },
        credentials: {},
        source: 'merchant-auth-refresh',
        fallbackMessage: '登录状态已失效，请重新登录',
      },
      {},
    );
    saveMerchantTenantId(session.tenant.id);
    saveMerchantSession(session.accessToken, session.refreshToken);
    return { accessToken: session.accessToken, tenantId: session.tenant.id };
  } catch (error: unknown) {
    clearMerchantSession();
    throw error;
  }
}

/** 构建带认证的请求头；凭据缺失时跳过对应头（供 uni.uploadFile 等场景复用）。
 * 注意：不设置默认 content-type——uni.request 默认即 application/json，
 * 而 uni.uploadFile 必须由框架自动生成 multipart/form-data 边界，手动声明 JSON 会破坏文件上传。 */
export function buildAuthHeaders(
  source = 'merchant',
  credentials?: { accessToken?: string; tenantId?: string },
): Record<string, string> {
  const resolved = credentials ?? {
    accessToken: getMerchantAccessToken() ?? undefined,
    tenantId: getMerchantTenantId() ?? undefined,
  };
  const header: Record<string, string> = {
    'X-Request-Id': `${source}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  };
  if (resolved.accessToken) header.Authorization = `Bearer ${resolved.accessToken}`;
  if (resolved.tenantId) header['X-Tenant-Id'] = resolved.tenantId;
  return header;
}

function buildQueryString(query?: object): string {
  if (!query) return '';
  const queryString = Object.entries(query)
    .filter((entry): entry is [string, unknown] => entry[1] !== undefined && entry[1] !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return queryString ? `?${queryString}` : '';
}

function extractErrorMessage(value: unknown, fallback = '服务暂时不可用，请稍后重试'): string {
  const payload = isErrorEnvelope(value) ? value : null;
  if (payload?.code === 40100) return '账号或密码错误';
  if (payload?.message) return payload.message;
  if (typeof value === 'object' && value !== null && 'message' in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return fallback;
}

function getNetworkMessage(message: string): string {
  return message.includes('timeout') ? '请求超时，请检查网络' : '网络连接失败，请稍后重试';
}
