import { beforeEach, describe, expect, it, vi } from 'vitest';

import { navigateAfterCustomerLogin, resolveLoginTarget } from './login-navigation';

const switchTab = vi.fn<() => Promise<void>>();
const reLaunch = vi.fn<() => Promise<void>>();

beforeEach(() => {
  switchTab.mockReset().mockResolvedValue(undefined);
  reLaunch.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('uni', { switchTab, reLaunch });
});

describe('login navigation', () => {
  it('defaults empty and login-page redirects to the home tab', () => {
    expect(resolveLoginTarget('')).toBe('/pages/index/index');
    expect(resolveLoginTarget('/pages/auth/login')).toBe('/pages/index/index');
  });

  it('decodes the encoded redirect value supplied by uni-app onLoad', () => {
    expect(resolveLoginTarget('%2Fpages%2Fcart%2Findex')).toBe('/pages/cart/index');
  });

  it('falls back to home for malformed or non-page redirects', () => {
    expect(resolveLoginTarget('%E0%A4%A')).toBe('/pages/index/index');
    expect(resolveLoginTarget('https%3A%2F%2Fexample.com')).toBe('/pages/index/index');
  });

  it('uses switchTab for tabBar destinations', async () => {
    await navigateAfterCustomerLogin('/pages/cart/index');

    expect(switchTab).toHaveBeenCalledWith({ url: '/pages/cart/index' });
    expect(reLaunch).not.toHaveBeenCalled();
  });

  it('uses reLaunch for ordinary pages and preserves their query', async () => {
    await navigateAfterCustomerLogin('/pages/product/detail?id=product-1');

    expect(reLaunch).toHaveBeenCalledWith({
      url: '/pages/product/detail?id=product-1',
    });
    expect(switchTab).not.toHaveBeenCalled();
  });
});
