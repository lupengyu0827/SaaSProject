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
