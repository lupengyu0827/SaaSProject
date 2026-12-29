/** 购物车数据库 E2E：验证持久化、租户/消费者隔离、重算与不占库存。 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CartService } from '../src/commerce/application/cart.service.js';
import { PrismaCartRepository } from '../src/commerce/infrastructure/prisma-cart.repository.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

describe.runIf(runDatabaseE2e)('customer cart database flow', () => {
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const suffix = tenantId.slice(0, 8);
  let prisma: PrismaService;
  let service: CartService;
  let customerId: string;
  let otherCustomerId: string;
  let productId: string;
  let variantId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    service = new CartService(new PrismaCartRepository(prisma));
    await prisma.tenant.createMany({ data: [
      { id: tenantId, name: `Cart ${suffix}`, subdomain: `cart-${suffix}` },
      { id: otherTenantId, name: `Other cart ${suffix}`, subdomain: `other-cart-${suffix}` },
    ] });
    const [customer, otherCustomer] = await Promise.all([
      prisma.customer.create({ data: { tenantId, wechatOpenId: `cart-${suffix}` } }),
      prisma.customer.create({ data: { tenantId: otherTenantId, wechatOpenId: `other-cart-${suffix}` } }),
    ]);
    customerId = customer.id;
    otherCustomerId = otherCustomer.id;
    const product = await prisma.product.create({
      data: {
        tenantId, code: `CART-${suffix}`, name: '购物车孤品', status: 'active',
        variants: { create: { tenantId, sku: `CART-SKU-${suffix}`, price: '8800.00', costPrice: '5000.00' } },
      },
      include: { variants: true },
    });
    productId = product.id;
    variantId = product.variants[0]!.id;
    await prisma.inventoryTransaction.create({ data: {
      tenantId, variantId, type: 'stock_in', qtyChange: 1,
      referenceType: 'cart_e2e', referenceId: suffix,
    } });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      await tx.cartItem.deleteMany({ where: { tenantId } });
      await tx.inventoryTransaction.deleteMany({ where: { tenantId } });
      await tx.product.deleteMany({ where: { tenantId } });
      await tx.customer.deleteMany({ where: { tenantId: { in: [tenantId, otherTenantId] } } });
      await tx.tenant.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
    });
    await prisma.$disconnect();
  });

  it('persists duplicate add once and never changes inventory', async () => {
    const stockBefore = await prisma.inventoryTransaction.count({ where: { tenantId, variantId } });
    await service.add(tenantId, customerId, { variantId, quantity: 1 });
    const cart = await service.add(tenantId, customerId, { variantId, quantity: 1 });
    expect(cart.items).toHaveLength(1);
    expect(await prisma.cartItem.count({ where: { tenantId, customerId, productId } })).toBe(1);
    expect(await prisma.inventoryTransaction.count({ where: { tenantId, variantId } })).toBe(stockBefore);
  });

  it('isolates foreign customers and detects price/status changes on recheck', async () => {
    await expect(service.get(otherTenantId, otherCustomerId)).resolves.toMatchObject({ items: [] });
    await expect(service.add(otherTenantId, otherCustomerId, { variantId, quantity: 1 })).rejects.toBeDefined();

    await prisma.productVariant.update({ where: { id: variantId }, data: { price: '9900.00' } });
    expect((await service.get(tenantId, customerId)).items[0]).toMatchObject({
      unitPrice: '9900.00', priceChanged: true,
    });
    expect((await service.recalculate(tenantId, customerId)).items[0]?.priceChanged).toBe(true);
    expect((await service.get(tenantId, customerId)).items[0]?.priceChanged).toBe(false);

    await prisma.product.update({ where: { id: productId }, data: { status: 'sold' } });
    expect(await service.recalculate(tenantId, customerId)).toMatchObject({
      canProceed: false, summary: { invalidSelectedCount: 1 },
    });
  });
});
