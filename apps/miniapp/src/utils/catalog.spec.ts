import { describe, it, expect, vi } from 'vitest';
import { listMockProducts } from '../mocks/products';
import { card, groupProducts, demoImage } from './catalog';
import { formatCurrency } from './product-view';
vi.mock('@dcloudio/uni-app', () => ({ onShow: vi.fn(), onReachBottom: vi.fn() }));
const product = listMockProducts().list[0]!;
describe('public catalog', () => {
  it('preserves decimal yuan and uses real images before local fallbacks', () => {
    const row = { ...product, primaryImage: null, minimumPrice: '12800.5' };
    expect(formatCurrency(card(row).minimumPrice)).toBe('¥ 12,800.50');
    expect(card({ ...row, primaryImage: '/main' }).imageUrl).toBe('/main');
    expect(card({ ...row, images: [{ ...product.images[0]!, url: '/second' }] }).imageUrl).toBe(
      '/second',
    );
    expect(card({ ...row, images: [] }).imageUrl).toBe(demoImage(product.id));
  });
  it('deduplicates category IDs before falling back to brand and material', () => {
    const row = { ...product, categoryId: 'a', brandId: 'b' };
    expect(
      groupProducts([
        row,
        row,
        { ...row, categoryId: null },
        { ...row, categoryId: null, brandId: null, attributes: { material: '皮革' } },
      ]).map((g) => g.id),
    ).toEqual(['category:a', 'brand:b', 'tag:皮革']);
  });
});
