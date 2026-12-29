import { afterEach, expect, it, vi } from 'vitest';
import { syncTab } from './tab-bar';
import { phoneMockEnabled } from '../config/runtime';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it.each([0, 1, 2, 3])('selects tab %i on the visible native page', (index) => {
  const setData = vi.fn();
  vi.stubGlobal('getCurrentPages', () => [
    {},
    { getTabBar: (): { setData: typeof setData } => ({ setData }) },
  ]);
  syncTab(index);
  expect(setData).toHaveBeenCalledWith({ selected: index });
});
it('tolerates delayed native tab creation', () => {
  vi.stubGlobal('getCurrentPages', () => [{}]);
  expect(() => syncTab(1)).not.toThrow();
});
it('uses explicit opt-in in release builds', () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_ENABLE_WECHAT_PHONE_MOCK', undefined);
  expect(phoneMockEnabled()).toBe(false);
  vi.stubEnv('VITE_ENABLE_WECHAT_PHONE_MOCK', 'true');
  expect(phoneMockEnabled()).toBe(true);
});
