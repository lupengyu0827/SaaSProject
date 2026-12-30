import type { Prisma } from '../../generated/prisma/index.js';

// Group the ledger before paging products. A single available item is in stock.
export async function stockProductIds(
  tx: Prisma.TransactionClient,
  tenantId: string,
  lowOnly: boolean,
): Promise<string[]> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
 SELECT v.product_id AS id FROM commerce.product_variants v
 JOIN commerce.inventory_transactions t ON t.variant_id=v.id AND t.tenant_id=v.tenant_id
 WHERE v.tenant_id=${tenantId}::uuid AND v.deleted_at IS NULL
 GROUP BY v.product_id HAVING SUM(t.qty_change)>0 AND (NOT ${lowOnly} OR SUM(t.qty_change)<=5)`;
  return rows.map((row) => row.id);
}
