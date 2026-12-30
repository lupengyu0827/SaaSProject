import { ProductReservationService } from '../src/commerce/application/product-reservation.service.js';
import { ProductService } from '../src/commerce/application/product.service.js';
import { PrismaMerchant } from '../src/commerce/infrastructure/prisma-merchant.js';
/** 私域成交数据库 E2E：并发唯一成交、锁单转换、原子出库、消费者状态与跨租户隔离。 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrivateSaleService } from '../src/commerce/application/private-sale.service.js';
import { PurchaseIntentService } from '../src/commerce/application/purchase-intent.service.js';
import { PrismaPrivateSaleRepository } from '../src/commerce/infrastructure/prisma-private-sale.repository.js';
import { PrismaPurchaseIntentRepository } from '../src/commerce/infrastructure/prisma-purchase-intent.repository.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

describe.runIf(runDatabaseE2e)('private sale database flow', () => {
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const suffix = tenantId.slice(0, 8);
  let prisma: PrismaService;
  let sales: PrivateSaleService;
  let intents: PurchaseIntentService;
  let actorId: string;
  let customerA: string;
  let customerB: string;
  let productId: string;
  let variantId: string;
  let intentA: string;
  let intentB: string;
  let reservationId: string;
  let emptyProductId: string;
  let emptyIntentId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    sales = new PrivateSaleService(new PrismaPrivateSaleRepository(prisma));
    intents = new PurchaseIntentService(new PrismaPurchaseIntentRepository(prisma));
    await prisma.tenant.createMany({
      data: [
        { id: tenantId, name: `Sale ${suffix}`, subdomain: `sale-${suffix}` },
        { id: otherTenantId, name: `Other sale ${suffix}`, subdomain: `other-sale-${suffix}` },
      ],
    });
    const [actor, firstCustomer, secondCustomer] = await Promise.all([
      prisma.adminUser.create({
        data: {
          tenantId,
          email: `sale-${suffix}@example.com`,
          displayName: '成交测试员',
          passwordHash: 'test',
        },
      }),
      prisma.customer.create({
        data: { tenantId, wechatOpenId: `sale-a-${suffix}`, phoneNumber: '13800001234' },
      }),
      prisma.customer.create({
        data: { tenantId, wechatOpenId: `sale-b-${suffix}`, phoneNumber: '13900005678' },
      }),
    ]);
    actorId = actor.id;
    customerA = firstCustomer.id;
    customerB = secondCustomer.id;
    const product = await prisma.product.create({
      data: {
        tenantId,
        code: `SALE-${suffix}`,
        name: '并发成交孤品',
        status: 'active',
        variants: {
          create: { tenantId, sku: `SALE-SKU-${suffix}`, price: '26800.00', costPrice: '15000.00' },
        },
      },
      include: { variants: true },
    });
    productId = product.id;
    variantId = product.variants[0]!.id;
    await prisma.inventoryTransaction.create({
      data: {
        tenantId,
        variantId,
        type: 'in',
        qtyChange: 1,
        referenceType: 'private_sale_e2e',
        referenceId: `in-${suffix}`,
      },
    });
    const now = new Date('2026-09-17T00:00:00.000Z');
    const [firstIntent, secondIntent] = await Promise.all([
      prisma.purchaseIntent.create({
        data: {
          tenantId,
          customerId: customerA,
          productId,
          variantId,
          idempotencyKey: `intent-a-${suffix}`,
          dedupeWindowStart: now,
          source: 'cart',
          displayPrice: '26800.00',
          productName: product.name,
          productCode: product.code,
          statusHistory: [
            { status: 'new', changedAt: now.toISOString(), changedByType: 'customer' },
          ],
        },
      }),
      prisma.purchaseIntent.create({
        data: {
          tenantId,
          customerId: customerB,
          productId,
          variantId,
          idempotencyKey: `intent-b-${suffix}`,
          dedupeWindowStart: now,
          source: 'cart',
          displayPrice: '26800.00',
          productName: product.name,
          productCode: product.code,
          statusHistory: [
            { status: 'new', changedAt: now.toISOString(), changedByType: 'customer' },
          ],
        },
      }),
    ]);
    intentA = firstIntent.id;
    intentB = secondIntent.id;
    const reservation = await prisma.productReservation.create({
      data: {
        tenantId,
        reservationNo: `RES-${suffix}`,
        idempotencyKey: `reservation-${suffix}`,
        requestFingerprint: 'a'.repeat(64),
        productId,
        variantId,
        quantity: 1,
        status: 'active',
        lockedBy: actorId,
      },
    });
    reservationId = reservation.id;
    await prisma.inventoryTransaction.create({
      data: {
        tenantId,
        variantId,
        type: 'lock',
        qtyChange: -1,
        referenceType: 'product_reservation',
        referenceId: reservation.id,
        operatorId: actorId,
      },
    });

    const empty = await prisma.product.create({
      data: {
        tenantId,
        code: `EMPTY-${suffix}`,
        name: '无库存孤品',
        status: 'active',
        variants: {
          create: { tenantId, sku: `EMPTY-SKU-${suffix}`, price: '1000.00', costPrice: '500.00' },
        },
      },
      include: { variants: true },
    });
    emptyProductId = empty.id;
    const emptyIntent = await prisma.purchaseIntent.create({
      data: {
        tenantId,
        customerId: customerA,
        productId: empty.id,
        variantId: empty.variants[0]!.id,
        idempotencyKey: `empty-${suffix}`,
        dedupeWindowStart: now,
        source: 'cart',
        displayPrice: '1000.00',
        productName: empty.name,
        productCode: empty.code,
        statusHistory: [{ status: 'new', changedAt: now.toISOString(), changedByType: 'customer' }],
      },
    });
    emptyIntentId = emptyIntent.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      await tx.privateSaleReceipt.deleteMany({ where: { tenantId } });
      await tx.purchaseIntent.deleteMany({ where: { tenantId } });
      await tx.productReservation.deleteMany({ where: { tenantId } });
      await tx.inventoryTransaction.deleteMany({ where: { tenantId } });
      await tx.product.deleteMany({ where: { tenantId } });
      await tx.auditLog.deleteMany({ where: { tenantId } });
      await tx.domainEventOutbox.deleteMany({ where: { tenantId } });
      await tx.customer.deleteMany({ where: { tenantId } });
      await tx.adminUser.deleteMany({ where: { tenantId } });
      await tx.tenant.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
    });
    await prisma.$disconnect();
  });

  it('allows only one concurrent sale and atomically converts the reservation', async () => {
    const results = await Promise.allSettled([
      sales.confirm(tenantId, actorId, intentA, {
        idempotencyKey: `sale-a-${suffix}`,
        declarationAcknowledged: true,
      }),
      sales.confirm(tenantId, actorId, intentB, {
        idempotencyKey: `sale-b-${suffix}`,
        declarationAcknowledged: true,
      }),
    ]);
    expect(results.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((item) => item.status === 'rejected')).toHaveLength(1);

    const receipt = await prisma.privateSaleReceipt.findFirstOrThrow({
      where: { tenantId, productId },
    });
    expect(receipt.reservationId).toBe(reservationId);
    expect(await prisma.product.findUniqueOrThrow({ where: { id: productId } })).toMatchObject({
      status: 'sold',
    });
    expect(
      await prisma.productReservation.findUniqueOrThrow({ where: { id: reservationId } }),
    ).toMatchObject({ status: 'converted', convertedIntentId: receipt.intentId });
    expect(
      await prisma.inventoryTransaction.count({
        where: { tenantId, variantId, type: 'out', referenceId: receipt.id },
      }),
    ).toBe(1);
    expect(
      await prisma.inventoryTransaction.count({
        where: { tenantId, variantId, type: 'unlock', referenceId: receipt.id },
      }),
    ).toBe(1);

    const allIntents = await prisma.purchaseIntent.findMany({
      where: { tenantId, productId },
      orderBy: { id: 'asc' },
    });
    expect(allIntents.filter((item) => item.status === 'completed')).toHaveLength(1);
    expect(
      allIntents.filter((item) => item.status === 'closed' && item.statusReason === 'product_sold'),
    ).toHaveLength(1);
  });

  it('reuses the existing receipt without a second stock-out', async () => {
    const receipt = await prisma.privateSaleReceipt.findFirstOrThrow({
      where: { tenantId, productId },
    });
    const repeated = await sales.confirm(tenantId, actorId, receipt.intentId, {
      idempotencyKey: `sale-repeat-${suffix}`,
      declarationAcknowledged: true,
    });
    expect(repeated.reused).toBe(true);
    expect(repeated.receipt.id).toBe(receipt.id);
    expect(await prisma.privateSaleReceipt.count({ where: { tenantId, productId } })).toBe(1);
    expect(
      await prisma.inventoryTransaction.count({ where: { tenantId, variantId, type: 'out' } }),
    ).toBe(1);
  });

  it('shows only the current consumer result and rejects cross-tenant access', async () => {
    const mine = await intents.listForCustomer(tenantId, customerA);
    expect(mine.list.every((item) => item.consumerPhoneMasked === '138****1234')).toBe(true);
    expect(
      mine.list.some((item) => item.status === 'completed' || item.statusReason === 'product_sold'),
    ).toBe(true);
    await expect(
      sales.confirm(otherTenantId, actorId, intentA, {
        idempotencyKey: `cross-${suffix}`,
        declarationAcknowledged: true,
      }),
    ).rejects.toBeDefined();
  });

  it('rolls back completely when stock is unavailable', async () => {
    await expect(
      sales.confirm(tenantId, actorId, emptyIntentId, {
        idempotencyKey: `empty-sale-${suffix}`,
        declarationAcknowledged: true,
      }),
    ).rejects.toBeDefined();
    expect(
      await prisma.privateSaleReceipt.count({ where: { tenantId, productId: emptyProductId } }),
    ).toBe(0);
    expect(await prisma.product.findUniqueOrThrow({ where: { id: emptyProductId } })).toMatchObject(
      { status: 'active' },
    );
    expect(
      await prisma.purchaseIntent.findUniqueOrThrow({ where: { id: emptyIntentId } }),
    ).toMatchObject({ status: 'new' });
  });
  it('sells a walk-in item once, masks contact and rejects foreign tenant and changed retries', async () => {
    const product = await prisma.product.create({
      data: {
        tenantId,
        code: 'POS-' + suffix,
        name: '散客测试',
        status: 'active',
        variants: { create: { tenantId, sku: 'POS-' + suffix, price: '200' } },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0]!.id;
    await prisma.inventoryTransaction.create({
      data: {
        tenantId,
        variantId,
        type: 'in',
        qtyChange: 1,
        referenceType: 'test',
        referenceId: suffix,
      },
    });
    const input = {
      variantId,
      amount: '169.90',
      phone: '13800001234',
      customerName: '张',
      paymentMethod: '现金',
      declarationAcknowledged: true,
      idempotencyKey: 'pos-' + suffix,
    } as const;
    await expect(sales.confirm(otherTenantId, actorId, null, input)).rejects.toBeDefined();
    const [a, b] = await Promise.all([
      sales.confirm(tenantId, actorId, null, input),
      sales.confirm(tenantId, actorId, null, input),
    ]);
    expect(a.receipt.id).toBe(b.receipt.id);
    expect(a.reused).not.toBe(b.reused);
    expect(a.receipt).toMatchObject({
      intentId: null,
      displayPrice: '169.90',
      consumerPhoneMasked: '138****1234',
      paymentMethod: '现金',
      productName: product.name,
    });
    await expect(
      sales.confirm(tenantId, actorId, null, { ...input, amount: '111' }),
    ).rejects.toBeDefined();
    expect(
      await prisma.inventoryTransaction.count({ where: { tenantId, variantId, type: 'out' } }),
    ).toBe(1);
    expect((await sales.list(tenantId, {})).list.some((row) => row.id === a.receipt.id)).toBe(true);
    expect(await prisma.product.count({ where: { id: product.id, status: 'active' } })).toBe(0);
  });
  it('requires the exact active lock for POS and converts it without a consumer account', async () => {
    const product = await prisma.product.create({
      data: {
        tenantId,
        code: 'LOCK-' + suffix,
        name: '锁单测试',
        status: 'archived',
        variants: { create: { tenantId, sku: 'LOCK-' + suffix, price: '200' } },
      },
      include: { variants: true },
    });
    const variantId = product.variants[0]!.id;
    await prisma.inventoryTransaction.create({
      data: {
        tenantId,
        variantId,
        type: 'in',
        qtyChange: 1,
        referenceType: 'test',
        referenceId: suffix,
      },
    });
    const reservations = new ProductReservationService(prisma);
    const lock = await reservations.create(tenantId, actorId, {
      productId: product.id,
      variantId,
      quantity: 1,
      idempotencyKey: 'pos-lock-' + suffix,
    });
    const input = {
      variantId,
      amount: '180.00',
      paymentMethod: '支付宝',
      declarationAcknowledged: true,
      idempotencyKey: 'locked-pos-' + suffix,
    } as const;
    await expect(sales.confirm(tenantId, actorId, null, input)).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      sales.confirm(tenantId, actorId, null, { ...input, reservationId: randomUUID() }),
    ).rejects.toMatchObject({ status: 409 });
    const result = await sales.confirm(tenantId, actorId, null, {
      ...input,
      reservationId: lock.id,
    });
    expect(result.receipt).toMatchObject({
      reservationId: lock.id,
      intentId: null,
      displayPrice: '180.00',
    });
    expect(
      await prisma.productReservation.findUniqueOrThrow({ where: { id: lock.id } }),
    ).toMatchObject({ status: 'converted' });
    const products = new ProductService(prisma);
    expect((await products.get(tenantId, product.id)).availableStockQty).toBe(0);
    await expect(products.getPublic(tenantId, product.id)).rejects.toMatchObject({ status: 404 });
    expect((await products.list(tenantId, { reservedState: 'locked' })).total).toBe(0);
    expect((await new PrismaMerchant(prisma).overview(otherTenantId)).totalSales).toBe(0);
  });
});
