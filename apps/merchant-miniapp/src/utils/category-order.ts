import type { CategoryResponse } from '@saas/contracts';

// Keep gaps where possible. Equal ranks need distinct values after a move.
export function moveRanks(
  rows: CategoryResponse[],
  index: number,
  step: -1 | 1,
): Array<{ row: CategoryResponse; sortOrder: number }> {
  const target = index + step;
  if (!rows[index] || !rows[target]) return [];
  const sorted = rows.slice();
  sorted[index] = rows[target];
  sorted[target] = rows[index];
  let previous = -1;
  return sorted.flatMap((row, i) => {
    const sortOrder = Math.min(
      Math.max(previous + 1, rows[i]!.sortOrder),
      2147483648 - rows.length + i,
    );
    previous = sortOrder;
    return row.sortOrder === sortOrder ? [] : [{ row, sortOrder }];
  });
}
