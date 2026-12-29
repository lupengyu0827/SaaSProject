/** 登录成功后的页面回执：tabBar 页面必须使用 switchTab，普通页面使用 reLaunch。 */
const DEFAULT_LOGIN_TARGET = '/pages/index/index';

const TAB_BAR_PATHS = new Set([
  '/pages/index/index',
  '/pages/category/index',
  '/pages/cart/index',
  '/pages/profile/index',
]);

export function resolveLoginTarget(rawTarget: string): string {
  if (!rawTarget) return DEFAULT_LOGIN_TARGET;
  let target = rawTarget;
  try {
    target = decodeURIComponent(rawTarget);
  } catch {
    return DEFAULT_LOGIN_TARGET;
  }
  if (!target.startsWith('/pages/') || target === '/pages/auth/login') {
    return DEFAULT_LOGIN_TARGET;
  }
  return target;
}

export async function navigateAfterCustomerLogin(rawTarget: string): Promise<void> {
  const target = resolveLoginTarget(rawTarget);
  const path = target.split('?')[0] ?? target;
  if (TAB_BAR_PATHS.has(path)) {
    await uni.switchTab({ url: path });
    return;
  }
  await uni.reLaunch({ url: target });
}
