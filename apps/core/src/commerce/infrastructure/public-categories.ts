import { campaign } from '../domain/campaign.js';
import { Inject, Injectable } from '@nestjs/common';
import type { PublicStoreCategoryResponse, Storefront } from '@saas/contracts';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';

@Injectable()
export class PublicCategories {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async storefront(tenantId: string): Promise<Storefront | undefined> {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      const c = campaign((await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } })).settings);
      if (!c.revision) return undefined;
      const s = c.storefront;
      const visible = new Set(
        (
          await tx.product.findMany({
            where: {
              tenantId,
              id: { in: s.groups.flatMap((g) => g.productIds) },
              status: 'active',
              deletedAt: null,
            },
            select: { id: true },
          })
        ).map((p) => p.id),
      );
      for (const g of s.groups) g.productIds = g.productIds.filter((id) => visible.has(id));
      return s;
    });
  }
  list(tenantId: string): Promise<PublicStoreCategoryResponse[]> {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      const visible = { tenantId, status: 'active', deletedAt: null };
      const rows = await tx.category.findMany({
        where: visible,
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          name: true,
          sortOrder: true,
          _count: { select: { products: { where: visible } } },
        },
      });
      return rows.map(({ _count, ...row }) => ({ ...row, productCount: _count.products }));
    });
  }
}
