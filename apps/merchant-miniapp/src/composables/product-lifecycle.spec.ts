import { describe, expect, it } from 'vitest';

import { allowedMerchantProductActions } from './product-lifecycle';

describe('merchant product lifecycle matrix', () => {
  it('keeps drafts in the editor workflow', () => {
    expect(
      allowedMerchantProductActions({
        status: 'draft',
        availableStockQty: 0,
        hasLockedStock: false,
      }),
    ).toEqual(['edit']);
  });

  it('allows sellable active products to lock, unlist and create an order', () => {
    expect(
      allowedMerchantProductActions({
        status: 'active',
        availableStockQty: 1,
        hasLockedStock: false,
      }),
    ).toEqual(['lock', 'unlist', 'order']);
  });

  it('routes zero-stock and sold products to restock instead of selling again', () => {
    expect(
      allowedMerchantProductActions({
        status: 'active',
        availableStockQty: 0,
        hasLockedStock: false,
      }),
    ).toEqual(['unlist', 'restock']);
    expect(
      allowedMerchantProductActions({
        status: 'sold',
        availableStockQty: 0,
        hasLockedStock: false,
      }),
    ).toEqual(['restock']);
  });

  it('only relists archived products that already have stock', () => {
    expect(
      allowedMerchantProductActions({
        status: 'archived',
        availableStockQty: 1,
        hasLockedStock: false,
      }),
    ).toEqual(['relist', 'restock']);
    expect(
      allowedMerchantProductActions({
        status: 'archived',
        availableStockQty: 0,
        hasLockedStock: false,
      }),
    ).toEqual(['restock']);
  });
});
