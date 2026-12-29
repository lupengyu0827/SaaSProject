import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ProductIntakeService } from '../src/commerce/application/product-intake.service.js';
import { InventoryService } from '../src/commerce/application/inventory.service.js';
import { ProductService } from '../src/commerce/application/product.service.js';
import { ProductReservationService } from '../src/commerce/application/product-reservation.service.js';
import { ProductRestockService } from '../src/commerce/application/product-restock.service.js';
import { PrismaMediaRepository } from '../src/media/infrastructure/prisma-media.repository.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

describe.runIf(runDatabaseE2e)('product intake database flow', () => {
  const tenantId = randomUUID();
  const foreignTenantId = randomUUID();
  const suffix = tenantId.slice(0, 8);
  let prisma: PrismaService;
  let service: ProductIntakeService;
  let actorId: string;
  let categoryId: string;
  let brandId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    service = new ProductIntakeService(prisma);
    await prisma.tenant.createMany({
      data: [
        { id: tenantId, name: `Intake ${suffix}`, subdomain: `intake-${suffix}` },
        { id: foreignTenantId, name: `Foreign ${suffix}`, subdomain: `foreign-intake-${suffix}` },
      ],
    });
    const actor = await prisma.adminUser.create({
      data: {
        tenantId,
        email: `owner-${suffix}@example.com`,
        displayName: '本店鉴定员',
        passwordHash: 'not-used',
      },
    });
    actorId = actor.id;
    const category = await prisma.category.create({
      data: { tenantId, name: `测试箱包-${suffix}` },
    });
    categoryId = category.id;
    const brand = await prisma.brand.create({
      data: {
        tenantId,
        name: `测试品牌-${suffix}`,
        englishName: 'Catalog Test',
        initial: 'C',
      },
    });
    brandId = brand.id;
    await prisma.brandCategory.create({ data: { tenantId, brandId, categoryId } });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      await tx.productIntakeMedia.deleteMany({ where: { tenantId } });
      await tx.productReservation.deleteMany({ where: { tenantId } });
      await tx.productRestock.deleteMany({ where: { tenantId } });
      await tx.productImage.deleteMany({ where: { tenantId } });
      await tx.productIntake.deleteMany({ where: { tenantId } });
      await tx.inventoryTransaction.deleteMany({ where: { tenantId } });
      await tx.product.deleteMany({ where: { tenantId } });
      await tx.mediaAsset.deleteMany({ where: { tenantId } });
      await tx.mediaUploadSession.deleteMany({ where: { tenantId } });
      await tx.brandModel.deleteMany({ where: { tenantId } });
      await tx.brandSeries.deleteMany({ where: { tenantId } });
      await tx.recyclingType.deleteMany({ where: { tenantId } });
      await tx.category.deleteMany({ where: { tenantId } });
      await tx.brand.deleteMany({ where: { tenantId } });
      await tx.adminUser.deleteMany({ where: { tenantId } });
      await tx.usageMetric.deleteMany({ where: { tenantId } });
      await tx.auditLog.deleteMany({ where: { tenantId } });
      await tx.domainEventOutbox.deleteMany({ where: { tenantId } });
      await tx.tenant.deleteMany({ where: { id: { in: [tenantId, foreignTenantId] } } });
    });
    await prisma.$disconnect();
  });

  it('creates default dictionaries and maintains brand series/models', async () => {
    const categories = await service.categories(tenantId);
    expect(categories.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['腕表', '箱包', '珠宝', '服饰', '其他', '配饰']),
    );
    expect((await service.recyclingTypes(tenantId)).map(({ name }) => name)).toEqual([
      '其他',
      '线上',
      '同行',
      '门店',
    ]);
    const series = await service.createSeries(tenantId, brandId, { name: '经典系列' });
    const model = await service.createModel(tenantId, brandId, {
      name: '经典小号',
      seriesId: series.id,
      categoryId,
      officialGuidePrice: '12000.00',
      defaultMaterial: '皮革',
    });
    const otherSeries = await service.createSeries(tenantId, brandId, { name: '其他系列' });
    await service.createModel(tenantId, brandId, {
      name: '其他型号',
      seriesId: otherSeries.id,
      categoryId,
    });
    expect(await service.listModels(tenantId, brandId)).toEqual([
      expect.objectContaining({ seriesId: otherSeries.id }),
      expect.objectContaining({ id: model.id, seriesId: series.id, seriesName: '经典系列' }),
    ]);
    expect(await service.listModels(tenantId, brandId, series.id)).toEqual([
      expect.objectContaining({ id: model.id, seriesId: series.id }),
    ]);
    expect(await service.brandDirectory(tenantId, categoryId)).toEqual([
      {
        initial: 'C',
        brands: [
          expect.objectContaining({
            id: brandId,
            englishName: 'Catalog Test',
            categoryIds: [categoryId],
          }),
        ],
      },
    ]);
    expect(await service.brandDirectory(tenantId, undefined, 'catalog')).toHaveLength(1);
    expect(await service.brandDirectory(tenantId, undefined, '不存在')).toEqual([]);
  });

  it('atomically stocks, keeps stock-only private and makes publish action public', async () => {
    const mainAsset = await createAsset(prisma, tenantId, actorId, 'image/jpeg');
    const request = {
      idempotencyKey: `stock-${suffix}`,
      action: 'stock_only' as const,
      title: '仅入库商品',
      description: '完整的商品描述',
      condition: 'preowned' as const,
      categoryId,
      brandId,
      storageLocation: 'A-01-03',
      stockQuantity: 2,
      salePrice: '12800.00',
      appraiserEmployeeId: actorId,
      recycledAt: new Date().toISOString(),
      warrantyCard: 'absent' as const,
      productImageAssetIds: [mainAsset],
      accessories: ['none' as const],
    };
    const stocked = await service.create(tenantId, actorId, request);
    const retry = await service.create(tenantId, actorId, request);
    expect(retry.id).toBe(stocked.id);
    await expect(
      service.create(tenantId, actorId, { ...request, title: '复用幂等键的不同商品' }),
    ).rejects.toMatchObject({ response: { code: 40910 } });
    expect(stocked).toMatchObject({
      status: 'stocked',
      storageLocation: 'A-01-03',
      stockQuantity: 2,
      inventoryAgeWarningDays: 90,
    });
    expect(
      await prisma.inventoryTransaction.count({ where: { tenantId, referenceId: stocked.id } }),
    ).toBe(1);
    await expect(
      new ProductService(prisma).getPublic(tenantId, stocked.productId),
    ).rejects.toMatchObject({ response: { code: 40401 } });
    const stockedProduct = await new ProductService(prisma).get(tenantId, stocked.productId);
    expect(stockedProduct.attributes).toMatchObject({ usageCondition: 'preowned' });
    expect(stockedProduct.attributes.conditionGrade).toBeUndefined();
    await expect(
      new ProductService(prisma).relist(tenantId, actorId, stocked.productId, {
        version: stockedProduct.version,
        reason: '恢复销售',
      }),
    ).resolves.toMatchObject({ status: 'active' });

    await expect(
      service.create(tenantId, actorId, {
        ...request,
        idempotencyKey: `publish-zero-${suffix}`,
        action: 'stock_and_publish',
        salePrice: '0.00',
      }),
    ).rejects.toMatchObject({ response: { code: 40914 } });

    const activeMain = await createAsset(prisma, tenantId, actorId, 'image/jpeg');
    const detail = await createAsset(prisma, tenantId, actorId, 'image/webp');
    const detailVideo = await createAsset(prisma, tenantId, actorId, 'video/mp4');
    const warrantyImage = await createAsset(prisma, tenantId, actorId, 'image/jpeg');
    const published = await service.create(tenantId, actorId, {
      ...request,
      idempotencyKey: `publish-${suffix}`,
      action: 'stock_and_publish',
      title: '入库并上架商品',
      salePrice: '18800.00',
      productImageAssetIds: [activeMain],
      detailImageAssetIds: [detail],
      detailVideoAssetId: detailVideo,
      detailVideoDurationSeconds: 12,
      warrantyImageAssetIds: [warrantyImage],
      accessories: ['box'],
    });
    expect(published.status).toBe('published');
    const products = new ProductService(prisma);
    const merchantProduct = await products.get(tenantId, published.productId);
    expect(merchantProduct).toMatchObject({
      storageLocation: 'A-01-03',
      intakeSummary: {
        appraiser: { id: actorId, displayName: '本店鉴定员' },
        recycler: null,
      },
    });
    expect(merchantProduct.intakeSummary?.stockedAt).toEqual(expect.any(String));
    expect(
      (await products.list(tenantId, {})).list.find(({ id }) => id === published.productId),
    ).toMatchObject({
      appraiserName: '本店鉴定员',
      recyclingEmployeeName: null,
    });
    expect(merchantProduct.detailMedia).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ assetId: detail, type: 'image' }),
        expect.objectContaining({
          assetId: detailVideo,
          type: 'video',
          mimeType: 'video/mp4',
          durationSeconds: 12,
        }),
        expect.objectContaining({ assetId: warrantyImage, type: 'image' }),
      ]),
    );

    const movedProduct = await products.update(tenantId, actorId, published.productId, {
      version: merchantProduct.version,
      storageLocation: 'B-02-01',
    });
    expect(movedProduct.storageLocation).toBe('B-02-01');
    const nextAppraiser = await prisma.adminUser.create({
      data: {
        tenantId,
        email: `appraiser-${suffix}@example.com`,
        displayName: '复核鉴定员',
        passwordHash: 'not-used',
      },
    });
    const appraiserUpdated = await products.updateAppraiser(
      tenantId,
      actorId,
      published.productId,
      { version: movedProduct.version, appraiserEmployeeId: nextAppraiser.id },
    );
    expect(appraiserUpdated.intakeSummary?.appraiser).toEqual({
      id: nextAppraiser.id,
      displayName: '复核鉴定员',
    });

    const reservations = new ProductReservationService(prisma);
    const reservationInput = {
      idempotencyKey: `reservation-${suffix}`,
      productId: published.productId,
      variantId: movedProduct.variants[0]!.id,
      quantity: 1,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      depositDeclaredAmount: '500.00',
      depositStatus: 'paid' as const,
      reason: '客户到店复看',
    };
    const reservation = await reservations.create(tenantId, actorId, reservationInput);
    expect(await reservations.get(tenantId, reservation.id)).toMatchObject({
      id: reservation.id,
      reservationNo: reservation.reservationNo,
    });
    await expect(reservations.get(foreignTenantId, reservation.id)).rejects.toMatchObject({
      response: { code: 40420 },
    });
    expect((await reservations.create(tenantId, actorId, reservationInput)).id).toBe(
      reservation.id,
    );
    const receiptSession = await prisma.mediaUploadSession.create({
      data: {
        tenantId,
        actorId,
        purpose: 'receipt',
        objectKey: `${tenantId}/receipt/${suffix}.jpg`,
        fileName: 'receipt.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 512,
        status: 'confirmed',
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    const receipt = await new PrismaMediaRepository(prisma).confirmUpload({
      tenantId,
      actorId,
      session: {
        ...receiptSession,
        purpose: 'receipt',
        mimeType: 'image/jpeg',
      },
      sizeBytes: 512,
      sha256: 'b'.repeat(64),
    });
    expect(receipt.status).toBe('confirmed');
    const updatedReservation = await reservations.update(tenantId, actorId, reservation.id, {
      version: reservation.version,
      salespersonId: actorId,
      expectedDealAmount: '18800.00',
      deliveryAddress: '上海市测试路 1 号',
      receiptMediaIds: [receipt.id],
      reason: '客户确认地址',
    });
    expect(updatedReservation).toMatchObject({
      salespersonId: actorId,
      salespersonName: '本店鉴定员',
      expectedDealAmount: '18800.00',
      deliveryAddress: '上海市测试路 1 号',
      receiptMediaIds: [receipt.id],
      version: reservation.version + 1,
    });
    expect(await reservations.list(tenantId, actorId, {})).toMatchObject({
      total: 1,
      summary: { activeCount: 1, myActiveCount: 1, depositPendingCount: 0 },
    });
    expect(
      (await new InventoryService(prisma).getBalance(tenantId, reservation.variantId)).locked,
    ).toBe(1);
    expect((await products.get(tenantId, published.productId)).variants[0]).toMatchObject({
      stockQty: 2,
      lockedQty: 1,
      availableStockQty: 1,
    });
    expect((await reservations.list(foreignTenantId, actorId, {})).total).toBe(0);
    const canceled = await reservations.cancel(tenantId, actorId, reservation.id, {
      version: updatedReservation.version,
      reason: '客户取消',
    });
    expect(canceled.status).toBe('canceled');
    expect(
      (await new InventoryService(prisma).getBalance(tenantId, reservation.variantId)).locked,
    ).toBe(0);
    expect((await products.get(tenantId, published.productId)).variants[0]).toMatchObject({
      stockQty: 2,
      lockedQty: 0,
      availableStockQty: 2,
    });

    const expiring = await reservations.create(tenantId, actorId, {
      ...reservationInput,
      idempotencyKey: `reservation-expire-${suffix}`,
    });
    await prisma.productReservation.update({
      where: { id: expiring.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await reservations.expireDue(tenantId)).toBe(1);
    expect((await reservations.list(tenantId, actorId, { status: 'expired' })).total).toBe(1);
    expect(
      (await new InventoryService(prisma).getBalance(tenantId, reservation.variantId)).locked,
    ).toBe(0);

    const concurrent = await Promise.allSettled([
      reservations.create(tenantId, actorId, {
        ...reservationInput,
        idempotencyKey: `reservation-race-a-${suffix}`,
        quantity: 2,
      }),
      reservations.create(tenantId, actorId, {
        ...reservationInput,
        idempotencyKey: `reservation-race-b-${suffix}`,
        quantity: 2,
      }),
    ]);
    expect(concurrent.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(concurrent.filter((item) => item.status === 'rejected')).toHaveLength(1);
    const raceWinner = concurrent.find(
      (item): item is PromiseFulfilledResult<Awaited<ReturnType<typeof reservations.create>>> =>
        item.status === 'fulfilled',
    );
    if (!raceWinner) throw new Error('expected one concurrent reservation winner');
    await reservations.cancel(tenantId, actorId, raceWinner.value.id, {
      version: raceWinner.value.version,
      reason: '并发测试清理',
    });

    const publicProduct = await products.getPublic(tenantId, published.productId);
    expect(publicProduct).toMatchObject({ name: '入库并上架商品', availableStockQty: 2 });
    expect(JSON.stringify(publicProduct)).not.toContain('storageLocation');
    expect(JSON.stringify(publicProduct)).not.toContain('intakeSummary');
    expect(publicProduct.detailMedia).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ assetId: detail, type: 'image' }),
        expect.objectContaining({ assetId: detailVideo, type: 'video' }),
      ]),
    );
    expect(publicProduct.detailMedia).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ assetId: warrantyImage })]),
    );
    await expect(products.get(foreignTenantId, published.productId)).rejects.toThrow('商品不存在');
  });

  it('rejects cross-tenant employees and conflicting idempotency reuse', async () => {
    const foreign = await prisma.adminUser.create({
      data: {
        tenantId: foreignTenantId,
        email: `foreign-${suffix}@example.com`,
        displayName: '外店员工',
        passwordHash: 'not-used',
      },
    });
    const asset = await createAsset(prisma, tenantId, actorId, 'image/jpeg');
    const base = {
      idempotencyKey: `invalid-${suffix}`,
      action: 'stock_only' as const,
      title: '拒绝商品',
      description: '完整描述',
      condition: 'unused' as const,
      categoryId,
      brandId,
      stockQuantity: 1,
      appraiserEmployeeId: foreign.id,
      recycledAt: new Date().toISOString(),
      warrantyCard: 'present' as const,
      productImageAssetIds: [asset],
    };
    await expect(service.create(tenantId, actorId, base)).rejects.toMatchObject({
      response: { code: 40911 },
    });
    expect(await prisma.product.count({ where: { tenantId, name: base.title } })).toBe(0);
  });

  it('re-stocks an existing product idempotently without replacing its first intake', async () => {
    const asset = await createAsset(prisma, tenantId, actorId, 'image/jpeg');
    const firstIntake = await service.create(tenantId, actorId, {
      idempotencyKey: `restock-base-${suffix}`,
      action: 'stock_and_publish',
      title: '重新入库测试商品',
      description: '首次入库档案必须保留',
      condition: 'preowned',
      categoryId,
      brandId,
      stockQuantity: 1,
      salePrice: '16800.00',
      appraiserEmployeeId: actorId,
      recycledAt: new Date().toISOString(),
      warrantyCard: 'absent',
      productImageAssetIds: [asset],
    });
    const before = await new ProductService(prisma).get(tenantId, firstIntake.productId);
    const input = {
      idempotencyKey: `restock-${suffix}`,
      version: before.version,
      variantId: before.variants[0]!.id,
      quantity: 2,
      action: 'stock_only' as const,
      storageLocation: 'R-02-08',
      totalCostPrice: '20000.00',
      appraiserEmployeeId: actorId,
      reason: '退回后重新入库',
    };
    const restocks = new ProductRestockService(prisma);
    const created = await restocks.create(tenantId, actorId, firstIntake.productId, input);
    const retry = await restocks.create(tenantId, actorId, firstIntake.productId, input);

    expect(retry.id).toBe(created.id);
    expect(created).toMatchObject({
      quantity: 2,
      status: 'stocked',
      stockQty: 3,
      availableStockQty: 3,
      productVersion: before.version + 1,
      storageLocation: 'R-02-08',
      totalCostPrice: '20000.00',
    });
    expect(await prisma.productIntake.count({ where: { productId: firstIntake.productId } })).toBe(1);
    expect(await prisma.productRestock.count({ where: { productId: firstIntake.productId } })).toBe(1);
    expect(
      await prisma.inventoryTransaction.count({
        where: { tenantId, referenceType: 'product_restock', referenceId: created.id },
      }),
    ).toBe(1);
    expect(await new ProductService(prisma).get(tenantId, firstIntake.productId)).toMatchObject({
      status: 'archived',
      storageLocation: 'R-02-08',
      version: before.version + 1,
    });
    expect(await new ProductService(prisma).listActivities(tenantId, firstIntake.productId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'inventory_restocked',
          summary: '本店鉴定员 为商品重新入库 2 件',
        }),
      ]),
    );
    await expect(
      restocks.create(tenantId, actorId, firstIntake.productId, { ...input, quantity: 3 }),
    ).rejects.toMatchObject({ response: { code: 40930 } });
    await expect(
      restocks.create(tenantId, actorId, firstIntake.productId, {
        ...input,
        idempotencyKey: `restock-stale-${suffix}`,
      }),
    ).rejects.toMatchObject({ response: { code: 40931 } });
    await expect(
      restocks.create(foreignTenantId, actorId, firstIntake.productId, {
        ...input,
        idempotencyKey: `restock-cross-${suffix}`,
      }),
    ).rejects.toThrow('商品不存在');
  });
});

async function createAsset(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  mimeType: string,
): Promise<string> {
  const id = randomUUID();
  const session = await prisma.mediaUploadSession.create({
    data: {
      tenantId,
      actorId,
      purpose: 'product',
      objectKey: `${tenantId}/product/${id}`,
      fileName: id,
      mimeType,
      sizeBytes: 100,
      status: 'confirmed',
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const asset = await prisma.mediaAsset.create({
    data: {
      tenantId,
      uploadSessionId: session.id,
      createdBy: actorId,
      purpose: 'product',
      objectKey: session.objectKey,
      mimeType,
      sizeBytes: 100,
      sha256: 'a'.repeat(64),
    },
  });
  return asset.id;
}
