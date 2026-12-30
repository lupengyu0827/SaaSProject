import { describe, it, expect, vi } from 'vitest';
import { listMockProducts } from '../mocks/products';
import { getApiBaseUrl } from '../config/runtime';
import { card, demoImage } from './catalog';
import { formatCurrency } from './product-view';
vi.mock('@dcloudio/uni-app', () => ({ onShow: vi.fn(), onReachBottom: vi.fn() }));
const product = listMockProducts().list[0]!;
describe('public catalog', () => {
  it('preserves decimal yuan and uses real images before local fallbacks', () => {
    const row = { ...product, primaryImage: null, minimumPrice: '12800.5' };
    expect(formatCurrency(card(row).minimumPrice)).toBe('¥ 12,800.50');
    expect(card({ ...row, primaryImage: '/main' }).imageUrl).toBe(getApiBaseUrl() + '/main');
    expect(card({ ...row, images: [{ ...product.images[0]!, url: 'second' }] }).imageUrl).toBe(
      getApiBaseUrl() + '/second',
    );
    expect(card({ ...row, images: [] }).imageUrl).toBe(demoImage(product.id));
  });
  it('disables demo images by default', () => {
    vi.stubEnv('VITE_USE_MOCK_DATA', 'false');
    try {
      expect(demoImage('x')).toBe('');
      vi.stubEnv('VITE_USE_MOCK_DATA', 'true');
      expect(demoImage('x')).toContain('/static/demo/');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

it('keeps category filters across pages and resets the cursor when changing category', async () => {
  vi.stubGlobal('uni', { getStorageSync: vi.fn().mockReturnValue('s_0123456789abcdef') });
  const { ref } = await import('vue');
  const api = await import('../api/modules/product.api');
  const { useCatalog } = await import('./catalog');
  const list = vi.spyOn(api, 'listActiveProducts').mockImplementation((query) =>
    Promise.resolve({
      page: query.page ?? 1,
      pageSize: 1,
      total: 2,
      list: [product],
    }),
  );
  try {
    const selected = ref('a');
    const catalog = useCatalog(selected, 1);
    await catalog.load();
    await catalog.more();
    selected.value = 'b';
    await catalog.load();
    expect(list.mock.calls.map(([q]) => [q.categoryId, q.page])).toEqual([
      ['a', 1],
      ['a', 2],
      ['b', 1],
    ]);
    expect(catalog.products.value).toHaveLength(1);
  } finally {
    list.mockRestore();
    vi.unstubAllGlobals();
  }
});

it('retains the same store during refresh, retries page one and clears on store change', async () => {
  const storage = vi.fn().mockReturnValue('s_0123456789abcdef');
  vi.stubGlobal('uni', { getStorageSync: storage });
  const api = await import('../api/modules/product.api');
  const stores = await import('../api/modules/store.api');
  const { useCatalog, useCategories } = await import('./catalog');
  const page = { page: 1, pageSize: 10, total: 1, list: [product] };
  const list = vi.spyOn(api, 'listActiveProducts').mockResolvedValue(page);
  const categories = vi
    .spyOn(stores, 'listPublicCategories')
    .mockResolvedValue([{ id: 'a', name: '腕表', sortOrder: 1, productCount: 1 }]);
  try {
    const catalog = useCatalog(undefined, 10);
    const groups = useCategories();
    await Promise.all([catalog.load(), groups.refreshCategories()]);
    list.mockRejectedValueOnce(new Error('offline'));
    const pending = Promise.all([catalog.load(), groups.refreshCategories()]);
    expect(groups.categories.value).toHaveLength(1);
    expect(catalog.products.value).toHaveLength(1);
    await pending;
    expect(catalog.products.value).toHaveLength(1);
    await catalog.retry();
    expect(list.mock.calls.map(([q]) => q.page)).toEqual([1, 1, 1]);
    expect(catalog.products.value).toHaveLength(1);
    storage.mockReturnValue('s_aaaaaaaaaaaaaaaa');
    const switching = Promise.all([catalog.load(), groups.refreshCategories()]);
    expect(catalog.products.value).toEqual([]);
    expect(groups.categories.value).toEqual([]);
    await switching;
    expect(categories).toHaveBeenLastCalledWith('s_aaaaaaaaaaaaaaaa');
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
