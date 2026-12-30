import { expect, it } from 'vitest';
import { moveRanks } from './category-order';

it.each([
  [0, 0, 0],
  [1, 7, 99],
  [2147483647, 2147483647, 2147483647],
])('moves tied and sparse ranks starting at %i', (...ranks) => {
  const rows = ranks.map((sortOrder, i) => ({
    id: String(i),
    name: String(i),
    version: 1,
    sortOrder,
    parentId: null,
    status: 'active' as const,
    deletedAt: null,
    productCount: 0,
    childCount: 0,
  }));
  expect(moveRanks(rows, 0, -1)).toEqual([]);
  expect(moveRanks(rows, 2, 1)).toEqual([]);
  for (const step of [-1, 1] as const) {
    for (const { row, sortOrder } of moveRanks(rows, 1, step)) {
      expect(sortOrder).toBeGreaterThanOrEqual(0);
      expect(sortOrder).toBeLessThanOrEqual(2147483647);
      row.sortOrder = sortOrder;
    }
    rows.sort((a, b) => a.sortOrder - b.sortOrder);
    expect(rows.map((r) => r.id)).toEqual(step === -1 ? ['1', '0', '2'] : ['1', '2', '0']);
  }
});
