/** 小程序认证 API：微信登录、Refresh 轮换、退出与会话查询。所有请求直连 Gateway，不经过 client 以避免循环依赖。 */
import type {
  LogoutResponse,
  MiniappLoginRequest,
  MiniappSessionContextResponse,
  MiniappSessionResponse,
} from '@saas/contracts';

import {
  clearCustomerSession,
  getAccessToken,
  getApiBaseUrl,
  getCurrentStoreCode,
  getRefreshToken,
  saveCustomerSession,
} from '../../config/runtime';
import { ApiClientError } from '../errors';
import { isErrorEnvelope, unwrapApiData } from '../envelope';

let loginPromise: Promise<string> | null = null;
let loginPromiseHasPhoneCode = false;
let refreshPromise: Promise<MiniappSessionResponse> | null = null;

/**
 * 确保本地存在消费者 Access Token，并在需要时执行微信登录。
 *
 * `phoneCode` 来自「手机号快速验证」组件回调；不传时按静默登录处理。
 * 并发去重只在「不降级」时复用：不带手机号的调用可以复用任何在途登录，
 * 但带手机号的调用不能复用一个未携带手机号的在途请求，否则用户刚授权的手机号会被丢弃。
 */
export async function ensureCustomerAccessToken(phoneCode?: string): Promise<string> {
  if (loginPromise && (loginPromiseHasPhoneCode || !phoneCode)) return loginPromise;
  const pending = createCustomerSession(phoneCode);
  loginPromise = pending;
  loginPromiseHasPhoneCode = Boolean(phoneCode);
  try {
    return await pending;
  } finally {
    if (loginPromise === pending) {
      loginPromise = null;
      loginPromiseHasPhoneCode = false;
    }
  }
}

/** 轮换一次性 Refresh Token，返回并持久化新会话。并发调用共享同一次轮换。 */
export function refreshCustomerSession(): Promise<MiniappSessionResponse> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = rotateCustomerSession();
  return refreshPromise.finally(() => {
    refreshPromise = null;
  });
}

/** 幂等撤销消费者 Refresh Token，并清理本地会话。 */
export async function logoutCustomerSession(): Promise<void> {
  const storeCode = getCurrentStoreCode();
  const refreshToken = getRefreshToken();
  if (!storeCode || !refreshToken) {
    clearCustomerSession();
    return;
  }
  try {
    await requestAuthJson<LogoutResponse>(
      '/miniapp/auth/logout',
      { refreshToken },
      undefined,
      storeCode,
    );
  } catch {
    // 退出接口幂等；即使服务端拒绝也照常清理本地会话。
  } finally {
    clearCustomerSession();
  }
}

/** 查询当前消费者会话，用于恢复登录态或校验身份。 */
export async function getCustomerSession(): Promise<MiniappSessionContextResponse> {
  const accessToken = getAccessToken();
  if (!accessToken) throw new ApiClientError('尚未登录，请先完成微信登录');
  return requestAuthJson<MiniappSessionContextResponse>(
    '/miniapp/auth/session',
    undefined,
    accessToken,
  );
}

async function createCustomerSession(phoneCode?: string): Promise<string> {
  const storeCode = getCurrentStoreCode();
  if (!storeCode) throw new ApiClientError('尚未配置当前精品店');
  const loginResult = await loginWithWechat();
  const payload: MiniappLoginRequest = { code: loginResult.code };
  // 仅在拿到手机号令牌时才携带该字段，静默登录的请求体与旧版保持完全一致。
  if (phoneCode) payload.phoneCode = phoneCode;
  const data = await requestAuthJson<unknown>('/miniapp/auth/login', payload, undefined, storeCode);
  if (!isSession(data)) throw new ApiClientError('登录服务返回了无效会话，请稍后重试');
  saveCustomerSession(data.accessToken, data.refreshToken);
  return data.accessToken;
}

async function rotateCustomerSession(): Promise<MiniappSessionResponse> {
  const storeCode = getCurrentStoreCode();
  const refreshToken = getRefreshToken();
  if (!storeCode || !refreshToken) throw new ApiClientError('会话已过期，请重新登录');
  const data = await requestAuthJson<unknown>(
    '/miniapp/auth/refresh',
    { refreshToken },
    undefined,
    storeCode,
  );
  if (!isSession(data)) throw new ApiClientError('登录服务返回了无效会话，请稍后重试');
  saveCustomerSession(data.accessToken, data.refreshToken);
  return data;
}

function loginWithWechat(): Promise<UniApp.LoginRes> {
  return new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: resolve,
      fail: () => reject(new ApiClientError('无法唤起微信登录，请稍后重试')),
    });
  });
}

/** 认证类直连请求：公开接口只带租户，受保护接口带 Bearer；解包 Gateway 信封。 */
function requestAuthJson<T>(
  path: string,
  body?: UniApp.RequestOptions['data'],
  accessToken?: string,
  storeCode?: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const header: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (storeCode) header['X-Store-Code'] = storeCode;
    if (accessToken) header.Authorization = `Bearer ${accessToken}`;
    uni.request({
      url: `${getApiBaseUrl()}${path}`,
      method: body === undefined ? 'GET' : 'POST',
      header,
      data: body,
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(unwrapApiData(response.data) as T);
          return;
        }
        const payload = isErrorEnvelope(response.data) ? response.data : null;
        reject(
          new ApiClientError(
            payload?.message ?? '请求失败，请稍后重试',
            response.statusCode,
            payload?.traceId,
          ),
        );
      },
      fail: () => reject(new ApiClientError('无法连接登录服务，请检查 Gateway 是否启动')),
    });
  });
}

function isSession(value: unknown): value is MiniappSessionResponse {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Record<string, unknown>;
  return typeof session.accessToken === 'string' && typeof session.refreshToken === 'string';
}
