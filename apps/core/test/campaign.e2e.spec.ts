import { randomUUID } from 'node:crypto';
import { it, expect, describe, afterAll } from 'vitest';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { PrismaMerchant } from '../src/commerce/infrastructure/prisma-merchant.js';
import { PublicCategories } from '../src/commerce/infrastructure/public-categories.js';
import { OrderService } from '../src/commerce/application/order.service.js';
import { PrismaPrivateSaleRepository } from '../src/commerce/infrastructure/prisma-private-sale.repository.js';
import { PrivateSaleService } from '../src/commerce/application/private-sale.service.js';

describe.runIf(process.env.RUN_DATABASE_E2E === 'true')('store campaigns', () => {
  const tenantId = randomUUID(),
    other = randomUUID();
  let db: PrismaService;
  afterAll(async () => {
    if (!db) return;
    try {
      await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
        const where = { tenantId };
        await tx.privateSaleReceipt.deleteMany({ where });
        await tx.couponClaim.deleteMany({ where });
        await tx.order.deleteMany({ where });
        await tx.inventoryTransaction.deleteMany({ where });
        await tx.product.deleteMany({ where });
        await tx.domainEventOutbox.deleteMany({ where });
        await tx.auditLog.deleteMany({ where });
        await tx.tenant.deleteMany({ where: { id: { in: [tenantId, other] } } });
      });
    } finally {
      await db.$disconnect();
    }
  });
  it('isolates configuration, counts visits, redeems once and attributes sales', async () => {
    db = new PrismaService();
    const repo = new PrismaMerchant(db),
      orders = new OrderService(db);
    await db.tenant.createMany({
      data: [tenantId, other].map((id) => ({ id, subdomain: id, name: id })),
    });
    async function employee(code: string): Promise<string> {
      const role = await db.role.create({ data: { tenantId, code, name: code } });
      return (
        await db.adminUser.create({
          data: {
            tenantId,
            email: code + '@example.com',
            displayName: code,
            passwordHash: 'test',
            userRoles: { create: { roleId: role.id } },
          },
        })
      ).id;
    }
    const owner = await employee('owner'),
      staff = await employee('store_staff');
    const customer = (await db.customer.create({ data: { tenantId, wechatOpenId: tenantId } })).id;
    const product = await db.product.create({
      data: {
        tenantId,
        name: 'bag',
        code: 'bag',
        status: 'active',
        variants: { create: { tenantId, sku: 'bag', price: '100.05', costPrice: '10' } },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0]!.id;
    await db.inventoryTransaction.create({
      data: {
        tenantId,
        variantId,
        type: 'in',
        qtyChange: 1,
        referenceType: 'test',
        referenceId: tenantId,
      },
    });
    await db.cartItem.create({
      data: {
        tenantId,
        variantId,
        productId: product.id,
        customerId: customer,
        unitPriceSnapshot: '100.05',
      },
    });
    await expect(repo.manage(other, owner)).rejects.toThrow();
    await expect(repo.manage(tenantId, staff)).rejects.toThrow();
    const c = await repo.manage(tenantId, owner);
    c.sellers = [staff];
    c.storefront.groups = [{ name: 'bags', productIds: [product.id], recommended: true }];
    c.storefront.banner = 'https://example.org/banner.jpg';
    c.storefront.announcement = '新到';
    c.storefront.shareTitle = '限量';
    c.storefront.shareImage = 'https://example.org/share.jpg';
    c.storefront.showMedia = false;
    c.storefront.showDescription = false;
    c.storefront.hotWords = ['bag'];
    c.storefront.offers = [
      { id: 'a', minimum: '100', kind: 'percent', value: '10' },
      { id: 'b', minimum: '20', kind: 'fixed', value: '5' },
    ];
    await repo.manage(tenantId, owner, c);
    await expect(repo.manage(tenantId, owner, c)).rejects.toThrow();
    expect(await new PublicCategories(db).storefront(tenantId)).toEqual(c.storefront);
    await expect(repo.visit(other, customer, product.id)).rejects.toThrow();
    await repo.visit(tenantId, customer, product.id);
    await repo.visit(tenantId, customer, product.id);
    expect((await repo.manage(tenantId, owner)).visits[0]?.visitors).toBe(1);
    await expect(repo.wallet(other, customer, 'a')).rejects.toThrow();
    await repo.wallet(tenantId, customer, 'a');
    expect(await repo.wallet(tenantId, customer, 'a')).toHaveLength(1);
    const input = {
      offerId: 'a',
      address: '收件地址',
      variantIds: [variantId],
      expectedTotal: '90.04',
      idempotencyKey: randomUUID(),
    };
    await expect(orders.checkout(other, customer, input)).rejects.toThrow();
    await expect(
      orders.checkout(tenantId, customer, { ...input, expectedTotal: '1.00' }),
    ).rejects.toThrow();
    const [order, concurrent] = await Promise.all([
      orders.checkout(tenantId, customer, input),
      orders.checkout(tenantId, customer, input),
    ]);
    expect(concurrent.id).toBe(order.id);
    expect(order.discount).toBe('10.01');
    expect((await orders.mine(tenantId, customer))[0]?.total).toBe('90.04');
    expect(await orders.mine(other, customer)).toEqual([]);
    expect((await orders.checkout(tenantId, customer, input)).id).toBe(order.id);
    expect(await repo.wallet(tenantId, customer)).toHaveLength(0);
    await orders.cancel(tenantId, owner, order.id, {});
    expect(await repo.wallet(tenantId, customer)).toHaveLength(1);
    await db.cartItem.create({
      data: {
        tenantId,
        variantId,
        productId: product.id,
        customerId: customer,
        unitPriceSnapshot: '100.05',
      },
    });
    await repo.wallet(tenantId, customer, 'b');
    const fixed = await orders.checkout(tenantId, customer, {
      ...input,
      offerId: 'b',
      expectedTotal: '95.05',
      idempotencyKey: randomUUID(),
    });
    expect(fixed.discount).toBe('5.00');
    await orders.cancel(tenantId, owner, fixed.id, {});
    const sales = new PrivateSaleService(new PrismaPrivateSaleRepository(db));
    const sale = await sales.confirm(tenantId, staff, null, {
      variantId,
      amount: '80.00',
      paymentMethod: '现金',
      declarationAcknowledged: true,
      idempotencyKey: randomUUID(),
    });
    expect(sale.receipt.sellerName).toBe('store_staff');
    const report = await repo.manage(tenantId, owner);
    expect(report.sales).toEqual([{ name: 'store_staff', count: 1, id: staff, amount: '80.00' }]);
    expect((await new PublicCategories(db).storefront(tenantId))?.groups[0]?.productIds).toEqual(
      [],
    );
  }, 20000);
});
