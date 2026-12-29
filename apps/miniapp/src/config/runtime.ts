/** 小程序运行时配置：集中管理环境配置与消费者会话存储。 */
const ACCESS_TOKEN_STORAGE_KEY = 'saas.accessToken';
const REFRESH_TOKEN_STORAGE_KEY = 'saas.refreshToken';
const DEFAULT_API_BASE_URL = 'http://101.201.141.72/saas-api';
const DEFAULT_DEMO_STORE_CODE = 's_ffcf4f72d9a94c1c';
const STORE_CODE_STORAGE_KEY = 'saas.currentStoreCode';

/** 获取 API Gateway 基础地址。 */
export function getApiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/$/, '');
}

/** 获取消费者当前公开店铺码；本地开发可由环境变量直接指定。 */
export function getCurrentStoreCode(): string | null {
  return (
    uni.getStorageSync<string>(STORE_CODE_STORAGE_KEY) ||
    import.meta.env.VITE_DEMO_STORE_CODE ||
    DEFAULT_DEMO_STORE_CODE
  );
}

/** 切换当前公开店铺；店铺变化时必须清理旧租户消费者会话。 */
/** 店铺码失效时清掉本地缓存，回落到默认演示店；已是默认店则返回 false。 */
export function resetToDefaultStoreCode(): boolean {
  const fallback = import.meta.env.VITE_DEMO_STORE_CODE || DEFAULT_DEMO_STORE_CODE;
  if (getCurrentStoreCode() === fallback) return false;
  uni.removeStorageSync(STORE_CODE_STORAGE_KEY);
  clearCustomerSession();
  return true;
}

export function switchCurrentStoreCode(storeCode: string): boolean {
  if (!/^s_[a-f0-9]{16}$/.test(storeCode)) return false;
  const current = getCurrentStoreCode();
  if (current === storeCode) return true;
  clearCustomerSession();
  uni.setStorageSync(STORE_CODE_STORAGE_KEY, storeCode);
  return true;
}

/** 获取当前 Access Token。 */
export function getAccessToken(): string | null {
  return (
    uni.getStorageSync<string>(ACCESS_TOKEN_STORAGE_KEY) ||
    import.meta.env.VITE_DEMO_ACCESS_TOKEN ||
    null
  );
}

/** 获取当前 Refresh Token。 */
export function getRefreshToken(): string | null {
  return uni.getStorageSync<string>(REFRESH_TOKEN_STORAGE_KEY) || null;
}

/** 持久化消费者会话令牌。 */
export function saveCustomerSession(accessToken: string, refreshToken: string): void {
  uni.setStorageSync(ACCESS_TOKEN_STORAGE_KEY, accessToken);
  uni.setStorageSync(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
}

/** 清理失效的消费者会话。 */
export function clearCustomerSession(): void {
  uni.removeStorageSync(ACCESS_TOKEN_STORAGE_KEY);
  uni.removeStorageSync(REFRESH_TOKEN_STORAGE_KEY);
}

export function phoneMockEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_WECHAT_PHONE_MOCK === 'true';
}
