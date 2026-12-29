import { describe, expect, it } from 'vitest';

import { CartErrorCode } from '../src/index.js';

describe('cart contract', () => {
  it('keeps stable machine-readable error codes', () => {
    expect(CartErrorCode).toMatchObject({
      ITEM_NOT_FOUND: 40420,
      PRODUCT_NOT_AVAILABLE: 40920,
      INVALID_QUANTITY: 40921,
      NO_VALID_SELECTION: 40922,
    });
  });
});
