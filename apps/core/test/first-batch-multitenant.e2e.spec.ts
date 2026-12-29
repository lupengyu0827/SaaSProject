/** 首批业务双租户总回归：店铺/媒体/购物车/联系意向/锁单/成交必须全链路隔离。 */
import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CartService } from '../src/commerce/application/cart.service.js';
import { PrivateSaleService } from '../src/commerce/application/private-sale.service.js';
import { ProductReservationService } from '../src/commerce/application/product-reservation.service.js';
import { ProductService } from '../src/commerce/application/product.service.js';
import { PublicCategories } from '../src/commerce/infrastructure/public-categories.js';
import { PublicStoreService } from '../src/commerce/application/public-store.service.js';
import { PurchaseIntentService } from '../src/commerce/application/purchase-intent.service.js';
import { PrismaCartRepository } from '../src/commerce/infrastructure/prisma-cart.repository.js';
import { PrismaPrivateSaleRepository } from '../src/commerce/infrastructure/prisma-private-sale.repository.js';
import { PrismaPurchaseIntentRepository } from '../src/commerce/infrastructure/prisma-purchase-intent.repository.js';
import { PrismaMediaRepository } from '../src/media/infrastructure/prisma-media.repository.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { PublicTenantResolverService } from '../src/tenant/application/public-tenant-resolver.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

interface TenantFixture {
  tenantId: string;
  storeCode: string;
  actorId: string;
  customerId: string;
  productId: string;
  variantId: string;
  productMediaId: string;
  qrMediaId: string;
}

describe.runIf(runDatabaseE2e)('first batch two-tenant regression', () => {
  const runId = randomUUID().slice(0, 8);
  let prisma: PrismaService;
  let carts: CartService;
  let intents: PurchaseIntentService;
  let reservations: ProductReservationService;
  let sales: PrivateSaleService;
  let stores: PublicStoreService;
  let media: PrismaMediaRepository;
  let tenantA: TenantFixture;
  let tenantB: TenantFixture;
  let intentAId: string;
  let reservationAId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    carts = new CartService(new PrismaCartRepository(prisma));
    intents = new PurchaseIntentService(new PrismaPurchaseIntentRepository(prisma));
    reservations = new ProductReservationService(prisma);
    sales = new PrivateSaleService(new PrismaPrivateSaleRepository(prisma));
    stores = new PublicStoreService(
      new PublicTenantResolverService(prisma),
      new ProductService(prisma),
      new PublicCategories(prisma),
    );
    media = new PrismaMediaRepository(prisma);
    tenantA = await createTenantFixture(prisma, runId, 'A');
    tenantB = await createTenantFixture(prisma, runId, 'B');
    await intents.saveContact(tenantA.tenantId, tenantA.actorId, {
      wechatId: `wechat-a-${runId}`,
      qrMediaAssetId: tenantA.qrMediaId,
      enabled: true,
    });
    await intents.saveContact(tenantB.tenantId, tenantB.actorId, {
      wechatId: `wechat-b-${runId}`,
      qrMediaAssetId: tenantB.qrMediaId,
      enabled: true,
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    if (!tenantA || !tenantB) {
      await prisma.$disconnect();
      return;
    }
    const tenantIds = [tenantA.tenantId, tenantB.tenantId];
    await prisma.privateSaleReceipt.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.purchaseIntent.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.productReservation.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.storeContactProfile.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.cartItem.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.inventoryTransaction.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.productImage.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.product.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.mediaAsset.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.mediaUploadSession.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.auditLog.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.domainEventOutbox.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.customer.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.adminUser.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.tenant.deleteMany({ where: { id: { in: tenantIds } } });
    await prisma.$disconnect();
  });

  it('isolates public store products and attached media by storeCode', async () => {
    const storeA = await stores.listProducts(tenantA.storeCode, {});
    const storeB = await stores.listProducts(tenantB.storeCode, {});
    expect(storeA.list.map((item) => item.id)).toEqual([tenantA.productId]);
    expect(storeB.list.map((item) => item.id)).toEqual([tenantB.productId]);
    await expect(stores.getProduct(tenantA.storeCode, tenantB.productId)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      media.findPublicAsset(tenantA.tenantId, tenantA.productMediaId),
    ).resolves.toMatchObject({ mimeType: 'image/png' });
    await expect(
      media.findPublicAsset(tenantB.tenantId, tenantA.productMediaId),
    ).resolves.toBeNull();
  });

  it('isolates cart and contact, while duplicate intent creation remains idempotent', async () => {
    await carts.add(tenantA.tenantId, tenantA.customerId, {
      variantId: tenantA.variantId,
      quantity: 1,
    });
    const duplicateCart = await carts.add(tenantA.tenantId, tenantA.customerId, {
      variantId: tenantA.variantId,
      quantity: 1,
    });
    expect(duplicateCart.items).toHaveLength(1);
    await expect(
      carts.add(tenantB.tenantId, tenantB.customerId, {
        variantId: tenantA.variantId,
        quantity: 1,
      }),
    ).rejects.toBeDefined();
    await expect(intents.getContact(tenantA.tenantId)).resolves.toMatchObject({
      wechatId: `wechat-a-${runId}`,
    });
    await expect(intents.getContact(tenantB.tenantId)).resolves.toMatchObject({
      wechatId: `wechat-b-${runId}`,
    });

    const first = await intents.create(tenantA.tenantId, tenantA.customerId, {
      source: 'cart',
      idempotencyKey: `intent-a-${runId}`,
      riskAcknowledged: true,
    });
    const repeated = await intents.create(tenantA.tenantId, tenantA.customerId, {
      source: 'cart',
      idempotencyKey: `intent-a-repeat-${runId}`,
      riskAcknowledged: true,
    });
    intentAId = first.intents[0]!.id;
    expect(repeated.reused).toBe(true);
    expect(repeated.intents[0]!.id).toBe(intentAId);
    expect(await prisma.purchaseIntent.count({ where: { tenantId: tenantA.tenantId } })).toBe(1);
    expect(await intents.listForCustomer(tenantB.tenantId, tenantB.customerId)).toEqual({
      list: [],
    });
  });

  it('rejects cross-store locks and reuses the same-store idempotency key', async () => {
    const input = {
      idempotencyKey: `lock-a-${runId}`,
      productId: tenantA.productId,
      variantId: tenantA.variantId,
      quantity: 1,
      reason: '双租户总回归',
    };
    await expect(
      reservations.create(tenantB.tenantId, tenantB.actorId, input),
    ).rejects.toBeDefined();
    const first = await reservations.create(tenantA.tenantId, tenantA.actorId, input);
    const repeated = await reservations.create(tenantA.tenantId, tenantA.actorId, input);
    reservationAId = first.id;
    expect(repeated.id).toBe(first.id);
    expect(
      await prisma.inventoryTransaction.count({
        where: {
          tenantId: tenantA.tenantId,
          variantId: tenantA.variantId,
          type: 'lock',
          referenceId: first.id,
        },
      }),
    ).toBe(1);
  });

  it('rejects cross-store sale and keeps one atomic receipt on repeat', async () => {
    await expect(
      sales.confirm(tenantB.tenantId, tenantB.actorId, intentAId, {
        idempotencyKey: `sale-cross-${runId}`,
        declarationAcknowledged: true,
      }),
    ).rejects.toBeDefined();
    const first = await sales.confirm(tenantA.tenantId, tenantA.actorId, intentAId, {
      idempotencyKey: `sale-a-${runId}`,
      declarationAcknowledged: true,
    });
    const repeated = await sales.confirm(tenantA.tenantId, tenantA.actorId, intentAId, {
      idempotencyKey: `sale-a-repeat-${runId}`,
      declarationAcknowledged: true,
    });
    expect(repeated.reused).toBe(true);
    expect(repeated.receipt.id).toBe(first.receipt.id);
    expect(first.receipt.reservationId).toBe(reservationAId);
    expect(await sales.list(tenantB.tenantId, {})).toMatchObject({ list: [], total: 0 });
    expect(
      await prisma.product.findUniqueOrThrow({ where: { id: tenantA.productId } }),
    ).toMatchObject({
      status: 'sold',
    });
    expect(
      await prisma.productReservation.findUniqueOrThrow({ where: { id: reservationAId } }),
    ).toMatchObject({ status: 'converted', convertedIntentId: intentAId });
    expect(
      await prisma.inventoryTransaction.count({
        where: { tenantId: tenantA.tenantId, variantId: tenantA.variantId, type: 'out' },
      }),
    ).toBe(1);
    expect(await intents.listForCustomer(tenantA.tenantId, tenantA.customerId)).toMatchObject({
      list: [{ id: intentAId, status: 'completed', privateSaleReceiptNo: first.receipt.saleNo }],
    });
  });
});

async function createTenantFixture(
  prisma: PrismaService,
  runId: string,
  label: 'A' | 'B',
): Promise<TenantFixture> {
  const tenantId = randomUUID();
  const storeCode = `s_${tenantId.replaceAll('-', '').slice(0, 16)}`;
  await prisma.tenant.create({
    data: {
      id: tenantId,
      name: `R01 店铺 ${label}`,
      subdomain: `r01-${label.toLowerCase()}-${runId}`,
      publicStoreCode: storeCode,
    },
  });
  const [actor, customer] = await Promise.all([
    prisma.adminUser.create({
      data: {
        tenantId,
        email: `r01-${label.toLowerCase()}-${runId}@example.com`,
        displayName: `R01 商家 ${label}`,
        passwordHash: 'test',
      },
    }),
    prisma.customer.create({
      data: {
        tenantId,
        wechatOpenId: `r01-customer-${label.toLowerCase()}-${runId}`,
        phoneNumber: label === 'A' ? '13800001234' : '13900005678',
      },
    }),
  ]);
  const product = await prisma.product.create({
    data: {
      tenantId,
      code: `R01-${label}-${runId}`,
      name: `R01 孤品 ${label}`,
      status: 'active',
      variants: {
        create: {
          tenantId,
          sku: `R01-SKU-${label}-${runId}`,
          price: label === 'A' ? '18800.00' : '28800.00',
          costPrice: '10000.00',
        },
      },
    },
    include: { variants: true },
  });
  const variant = product.variants[0]!;
  await prisma.inventoryTransaction.create({
    data: {
      tenantId,
      variantId: variant.id,
      type: 'in',
      qtyChange: 1,
      referenceType: 'r01_fixture',
      referenceId: product.id,
    },
  });
  const productMediaId = await createMedia(
    prisma,
    tenantId,
    actor.id,
    'product_image',
    runId,
    label,
  );
  await prisma.productImage.create({
    data: {
      tenantId,
      productId: product.id,
      mediaAssetId: productMediaId,
      url: `/api/media/assets/${productMediaId}/content`,
      sortOrder: 0,
      isPrimary: true,
      sizeBytes: 100,
      mimeType: 'image/png',
    },
  });
  const qrMediaId = await createMedia(prisma, tenantId, actor.id, 'store_branding', runId, label);
  return {
    tenantId,
    storeCode,
    actorId: actor.id,
    customerId: customer.id,
    productId: product.id,
    variantId: variant.id,
    productMediaId,
    qrMediaId,
  };
}

async function createMedia(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  purpose: 'product_image' | 'store_branding',
  runId: string,
  label: string,
): Promise<string> {
  const sessionId = randomUUID();
  const assetId = randomUUID();
  const objectKey = `${tenantId}/${purpose}/${assetId}.png`;
  await prisma.mediaUploadSession.create({
    data: {
      id: sessionId,
      tenantId,
      actorId,
      purpose,
      objectKey,
      fileName: `${purpose}-${label}-${runId}.png`,
      mimeType: 'image/png',
      sizeBytes: 100,
      status: 'confirmed',
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  await prisma.mediaAsset.create({
    data: {
      id: assetId,
      tenantId,
      uploadSessionId: sessionId,
      createdBy: actorId,
      purpose,
      objectKey,
      mimeType: 'image/png',
      sizeBytes: 100,
      sha256: label.toLowerCase().repeat(64),
      status: purpose === 'product_image' ? 'attached' : 'confirmed',
    },
  });
  return assetId;
}
