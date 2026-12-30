import { expect, it } from 'vitest';
import config from '../pages.json';
import { campaign, catalogTools, ownerTools, tradeTools } from './merchant-menu';

it('保留登录首屏、开单 tab 与十一项独立功能入口', () => {
  expect(config.pages[0]?.path).toBe('pages/auth/login');
  expect(config.tabBar.list.map((tab) => tab.pagePath)).toEqual([
    'pages/workbench/index',
    'pages/warehouse/index',
    'pages/order/index',
    'pages/profile/index',
  ]);
  const tools = [...tradeTools, ...catalogTools, campaign, ...ownerTools];
  expect(new Set(tools.map((item) => item.route)).size).toBe(11);
  const routes = config.pages.map((page) => '/' + page.path);
  for (const item of tools) expect(routes).toContain(item.route);
});

it('宫格和底栏的普通与选中图标均存在且路径独立', () => {
  const files = import.meta.glob('../static/{merchant,tabbar}/*.png');
  const paths = [...tradeTools, ...catalogTools, campaign, ...ownerTools].map((item) => item.icon);
  for (const icon of [
    'search',
    'up',
    'down',
    'upload',
    'camera',
    'image',
    'eye',
    'plus',
    'alert-circle',
    'check-circle',
    'x-circle',
    'upload-cloud',
    'refresh-cw',
    'file-text',
    'sparkles',
    'filter',
    'product',
    'consign',
    'inventory',
  ])
    paths.push('/static/merchant/' + icon + '.png');
  for (const tab of config.tabBar.list) paths.push('/' + tab.iconPath, '/' + tab.selectedIconPath);
  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) expect(files['..' + path]).toBeDefined();
});
