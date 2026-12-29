import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ProductService } from '../src/commerce/application/product.service.js';
import { PublicCategories } from '../src/commerce/infrastructure/public-categories.js';
import { PublicStoreService } from '../src/commerce/application/public-store.service.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { PublicTenantResolverService } from '../src/tenant/application/public-tenant-resolver.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

describe.runIf(runDatabaseE2e)('public store tenant routing database flow', () => {
  const tenantA = randomUUID();
  const tenantB = randomUUID();
  const storeA = `s_${tenantA.replaceAll('-', '').slice(0, 16)}`;
  const storeB = `s_${tenantB.replaceAll('-', '').slice(0, 16)}`;
  let productA: string;
  let productB: string;
  let draftA: string;
  let prisma: PrismaService;
  let stores: PublicStoreService;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    await prisma.tenant.createMany({
      data: [
        {
          id: tenantA,
          name: '公开店铺 A',
          subdomain: `public-a-${tenantA.slice(0, 8)}`,
          publicStoreCode: storeA,
          settings: { storeThemeKey: 'light' },
        },
        {
          id: tenantB,
          name: '公开店铺 B',
          subdomain: `public-b-${tenantB.slice(0, 8)}`,
          publicStoreCode: storeB,
        },
      ],
    });
    productA = await createActiveProduct(prisma, tenantA, 'A');
    productB = await createActiveProduct(prisma, tenantB, 'B');
    draftA = await createDraftProduct(prisma, tenantA);
    stores = new PublicStoreService(
      new PublicTenantResolverService(prisma),
      new ProductService(prisma),
      new PublicCategories(prisma),
    );
  });

  afterAll(async () => {
    if (!prisma) return;
    for (const tenantId of [tenantA, tenantB]) {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
        await tx.inventoryTransaction.deleteMany({ where: { tenantId } });
        await tx.productVariant.deleteMany({ where: { tenantId } });
        await tx.product.deleteMany({ where: { tenantId } });
        await tx.category.deleteMany({ where: { tenantId } });
      });
    }
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantA, tenantB] } } });
    await prisma.$disconnect();
  });

  it('isolates active categories and counts only public products', async () => {
    for (const [tenantId, productId] of [
      [tenantA, productA],
      [tenantB, productB],
    ] as const) {
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
        const row = await tx.category.create({ data: { tenantId, name: tenantId } });
        await tx.category.create({ data: { tenantId, name: 'hidden', status: 'inactive' } });
        await tx.product.updateMany({
          where: { tenantId, id: { in: [productId, draftA] } },
          data: { categoryId: row.id },
        });
      });
    }
    expect(await stores.listCategories(storeA)).toMatchObject([
      { name: tenantA, sortOrder: 0, productCount: 1 },
    ]);
  });
  it('lists only products from the store resolved by storeCode', async () => {
    await expect(stores.getStore(storeA)).resolves.toMatchObject({
      storeCode: storeA,
      name: '公开店铺 A',
      theme: { key: 'light' },
    });
    const page = await stores.listProducts(storeA, {});
    expect(page.list.map(({ id }) => id)).toEqual([productA]);
    expect(page.list.map(({ id }) => id)).not.toContain(productB);
  });

  it('rejects cross-store product ids and inactive stores', async () => {
    await expect(stores.getProduct(storeA, productB)).rejects.toMatchObject({ status: 404 });
    await prisma.tenant.update({ where: { id: tenantA }, data: { status: 'suspended' } });
    await expect(stores.getStore(storeA)).rejects.toMatchObject({ status: 404 });
    await prisma.tenant.update({ where: { id: tenantA }, data: { status: 'active' } });
  });

  it('never exposes a draft through public list or guessed detail id', async () => {
    const page = await stores.listProducts(storeA, {});
    expect(page.list.map(({ id }) => id)).not.toContain(draftA);
    await expect(stores.getProduct(storeA, draftA)).rejects.toMatchObject({ status: 404 });
  });
});

async function createDraftProduct(prisma: PrismaService, tenantId: string): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    const product = await tx.product.create({
      data: {
        tenantId,
        code: `DRAFT-${tenantId.slice(0, 8)}`,
        name: '不可公开草稿',
        status: 'draft',
        variants: {
          create: {
            tenantId,
            sku: `DRAFT-SKU-${tenantId.slice(0, 8)}`,
            price: '100.00',
          },
        },
      },
    });
    return product.id;
  });
}

async function createActiveProduct(
  prisma: PrismaService,
  tenantId: string,
  suffix: string,
): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    const product = await tx.product.create({
      data: {
        tenantId,
        code: `PUBLIC-${suffix}-${tenantId.slice(0, 8)}`,
        name: `公开商品 ${suffix}`,
        status: 'active',
        variants: {
          create: {
            tenantId,
            sku: `PUBLIC-SKU-${suffix}-${tenantId.slice(0, 8)}`,
            price: '100.00',
          },
        },
      },
      include: { variants: true },
    });
    const variant = product.variants[0];
    if (!variant) throw new Error('test product variant missing');
    await tx.inventoryTransaction.create({
      data: {
        tenantId,
        variantId: variant.id,
        type: 'in',
        qtyChange: 1,
        referenceType: 'test',
        referenceId: product.id,
      },
    });
    return product.id;
  });
}
