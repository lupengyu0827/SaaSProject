/** 商品详情加购 API 回归：选择可售规格并写入真实消费者购物车。 */
import type { CartResponse } from '@saas/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requestApi } = vi.hoisted(() => ({ requestApi: vi.fn() }));

vi.mock('../client', () => ({ requestApi }));

import { addPublicProductToCart } from './cart.api';

const emptyCart: CartResponse = {
  items: [],
  summary: {
    selectedCount: 0,
    selectedTotal: '0.00',
    allSelected: false,
    invalidSelectedCount: 0,
  },
};

describe('cart api from public product detail', () => {
  beforeEach(() => {
    requestApi.mockReset().mockResolvedValue(emptyCart);
  });

  it('posts the first in-stock variant to the authenticated cart endpoint', async () => {
    await addPublicProductToCart({
      variants: [
        { id: 'sold-out', specs: {}, price: '100.00', availableStockQty: 0 },
        { id: 'available', specs: {}, price: '200.00', availableStockQty: 1 },
      ],
    });

    expect(requestApi).toHaveBeenCalledWith({
      path: '/miniapp/cart/items',
      method: 'POST',
      body: { variantId: 'available', quantity: 1 },
    });
  });

  it('rejects locally when the detail has no purchasable variant', async () => {
    await expect(
      addPublicProductToCart({
        variants: [{ id: 'sold-out', specs: {}, price: '100.00', availableStockQty: 0 }],
      }),
    ).rejects.toThrow('该藏品当前无可售库存');
    expect(requestApi).not.toHaveBeenCalled();
  });
});
