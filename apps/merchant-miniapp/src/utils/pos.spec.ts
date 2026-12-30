import { it, expect } from 'vitest';
import { discountedPrice } from './pos';
it('rounds a half-cent up and preserves the listed amount at 100%', () => {
  expect(discountedPrice('0.10', 95)).toBe('0.10');
  expect(discountedPrice('99.99', 85)).toBe('84.99');
  expect(discountedPrice('12345.67', 100)).toBe('12345.67');
});
