import { Inject, Injectable } from '@nestjs/common';
import type { PublicStoreCategoryResponse } from '@saas/contracts';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';

@Injectable()
export class PublicCategories {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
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
