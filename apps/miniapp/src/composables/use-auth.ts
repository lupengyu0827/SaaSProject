/** 小程序登录态守卫：供「我的」「购物车」等需登录页面在 onLoad 调用，未登录时 reLaunch 登录页并回执 redirect，回执页登录成功后自动返回。 */
import { getAccessToken, getCurrentStoreCode } from '../config/runtime';

const LOGIN_PATH = '/pages/auth/login';

/** 获取当前激活页面的 page route（不含 query），失败时返回空串。 */
function getCurrentRoute(): string {
  try {
    const pages = getCurrentPages();
    const current = pages[pages.length - 1];
    if (!current || typeof current !== 'object' || typeof current.route !== 'string') return '';
    return `/${current.route}`;
  } catch {
    return '';
  }
}

/** 同步判断当前是否同时持有消费者 Access Token 与公开店铺上下文。 */
export function isLoggedIn(): boolean {
  return Boolean(getAccessToken() && getCurrentStoreCode());
}

/**
 * 要求调用方处于登录态：未登录时 reLaunch 到登录页，并携带 redirect 回执（默认是当前页面）。
 * 返回布尔表示调用方是否可以继续渲染页面内容。
 */
export async function requireLogin(options: { redirect?: string } = {}): Promise<boolean> {
  if (isLoggedIn()) return true;
  const target = options.redirect ?? getCurrentRoute();
  const url = target ? `${LOGIN_PATH}?redirect=${encodeURIComponent(target)}` : LOGIN_PATH;
  await uni.reLaunch({ url });
  return false;
}
