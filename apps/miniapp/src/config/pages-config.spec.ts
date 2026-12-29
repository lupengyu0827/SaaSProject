/** 小程序路由配置回归：购物车必须是 tabBar，购买记录必须注册为普通页面。 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

interface PagesConfig {
  pages: Array<{ path: string }>;
  tabBar: { list: Array<{ pagePath: string }> };
}

describe('miniapp pages config', () => {
  it('keeps cart switchTab navigation valid and registers purchase intents', () => {
    const source = readFileSync(new URL('../pages.json', import.meta.url), 'utf8');
    const config = JSON.parse(source) as PagesConfig;

    expect(config.pages.map((page) => page.path)).toContain('pages/intents/index');
    expect(config.tabBar.list.map((item) => item.pagePath)).toContain('pages/cart/index');
  });
});
