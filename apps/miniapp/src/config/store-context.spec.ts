import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyStoreContextFromLaunch } from './store-context';

const storage = new Map<string, string>();

describe('store launch context', () => {
  beforeEach(() => {
    storage.clear();
    vi.stubGlobal('uni', {
      getStorageSync: (key: string): string => storage.get(key) ?? '',
      setStorageSync: (key: string, value: string): Map<string, string> => storage.set(key, value),
      removeStorageSync: (key: string): boolean => storage.delete(key),
    });
  });

  it('persists a storeCode from a normal share path', () => {
    expect(applyStoreContextFromLaunch({ storeCode: 's_0123456789abcdef' })).toBe(true);
    expect(storage.get('saas.currentStoreCode')).toBe('s_0123456789abcdef');
  });

  it('decodes storeCode from a QR scene and clears a previous customer session', () => {
    storage.set('saas.currentStoreCode', 's_aaaaaaaaaaaaaaaa');
    storage.set('saas.accessToken', 'old-access');
    storage.set('saas.refreshToken', 'old-refresh');

    expect(
      applyStoreContextFromLaunch({
        scene: encodeURIComponent('storeCode=s_0123456789abcdef'),
      }),
    ).toBe(true);
    expect(storage.get('saas.currentStoreCode')).toBe('s_0123456789abcdef');
    expect(storage.has('saas.accessToken')).toBe(false);
    expect(storage.has('saas.refreshToken')).toBe(false);
  });

  it('ignores invalid public store codes', () => {
    expect(applyStoreContextFromLaunch({ storeCode: 'tenant-internal-id' })).toBe(false);
    expect(storage.has('saas.currentStoreCode')).toBe(false);
  });
});
