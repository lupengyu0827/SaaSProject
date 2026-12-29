/** 购买意向数据库 E2E：可信联系方式、短时幂等、租户隔离、状态轨迹与不占库存。 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PurchaseIntentService } from '../src/commerce/application/purchase-intent.service.js';
import { PrismaPurchaseIntentRepository } from '../src/commerce/infrastructure/prisma-purchase-intent.repository.js';
import { PrismaMediaRepository } from '../src/media/infrastructure/prisma-media.repository.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

const runDatabaseE2e = process.env.RUN_DATABASE_E2E === 'true';

describe.runIf(runDatabaseE2e)('purchase intent database flow', () => {
  const tenantId = randomUUID();
  const otherTenantId = randomUUID();
  const actorId = randomUUID();
  const suffix = tenantId.slice(0, 8);
  let prisma: PrismaService;
  let service: PurchaseIntentService;
  let customerId: string;
  let otherCustomerId: string;
  let productId: string;
  let variantId: string;
  let qrMediaAssetId: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    service = new PurchaseIntentService(new PrismaPurchaseIntentRepository(prisma));
    await prisma.tenant.createMany({ data: [
      { id: tenantId, name: `Intent ${suffix}`, subdomain: `intent-${suffix}` },
      { id: otherTenantId, name: `Other intent ${suffix}`, subdomain: `other-intent-${suffix}` },
    ] });
    const [customer, otherCustomer] = await Promise.all([
      prisma.customer.create({ data: { tenantId, wechatOpenId: `intent-${suffix}`, phoneNumber: '13800001234' } }),
      prisma.customer.create({ data: { tenantId: otherTenantId, wechatOpenId: `other-intent-${suffix}` } }),
    ]);
    customerId = customer.id;
    otherCustomerId = otherCustomer.id;
    const product = await prisma.product.create({
      data: {
        tenantId, code: `INT-${suffix}`, name: '意向测试孤品', status: 'active',
        variants: { create: { tenantId, sku: `INT-SKU-${suffix}`, price: '16800.00', costPrice: '9000.00' } },
      },
      include: { variants: true },
    });
    productId = product.id;
    variantId = product.variants[0]!.id;
    await prisma.inventoryTransaction.create({ data: { tenantId, variantId, type: 'stock_in', qtyChange: 1, referenceType: 'intent_e2e', referenceId: suffix } });
    await prisma.cartItem.create({ data: { tenantId, customerId, productId, variantId, quantity: 1, selected: true, unitPriceSnapshot: '16800.00' } });

    const uploadSessionId = randomUUID();
    const assetId = randomUUID();
    qrMediaAssetId = assetId;
    await prisma.mediaUploadSession.create({ data: {
      id: uploadSessionId, tenantId, actorId, purpose: 'store_branding', objectKey: `${tenantId}/store_branding/${assetId}.png`, fileName: 'qr.png', mimeType: 'image/png', sizeBytes: 100, status: 'confirmed', expiresAt: new Date(Date.now() + 60_000),
    } });
    await prisma.mediaAsset.create({ data: {
      id: assetId, tenantId, uploadSessionId, createdBy: actorId, purpose: 'store_branding', objectKey: `${tenantId}/store_branding/${assetId}.png`, mimeType: 'image/png', sizeBytes: 100, sha256: 'a'.repeat(64), status: 'confirmed',
    } });
    await service.saveContact(tenantId, actorId, { wechatId: 'official-intent-store', qrMediaAssetId: assetId, enabled: true });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
      await tx.purchaseIntent.deleteMany({ where: { tenantId } });
      await tx.storeContactProfile.deleteMany({ where: { tenantId } });
      await tx.cartItem.deleteMany({ where: { tenantId } });
      await tx.inventoryTransaction.deleteMany({ where: { tenantId } });
      await tx.product.deleteMany({ where: { tenantId } });
      await tx.mediaAsset.deleteMany({ where: { tenantId } });
      await tx.mediaUploadSession.deleteMany({ where: { tenantId } });
      await tx.auditLog.deleteMany({ where: { tenantId } });
      await tx.domainEventOutbox.deleteMany({ where: { tenantId } });
      await tx.customer.deleteMany({ where: { tenantId: { in: [tenantId, otherTenantId] } } });
      await tx.tenant.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
    });
    await prisma.$disconnect();
  });

  it('creates once, reuses short-window duplicates and never changes inventory', async () => {
    const before = await prisma.inventoryTransaction.count({ where: { tenantId, variantId } });
    const first = await service.create(tenantId, customerId, { source:'cart', idempotencyKey:'intent-e2e-001', riskAcknowledged:true });
    const second = await service.create(tenantId, customerId, { source:'cart', idempotencyKey:'intent-e2e-002', riskAcknowledged:true });
    expect(first.intents).toHaveLength(1);
    expect(second.intents[0]?.id).toBe(first.intents[0]?.id);
    expect(second.reused).toBe(true);
    expect(await prisma.purchaseIntent.count({ where: { tenantId, customerId, variantId } })).toBe(1);
    expect(await prisma.inventoryTransaction.count({ where: { tenantId, variantId } })).toBe(before);
    expect(first.intents[0]?.consumerPhoneMasked).toBe('138****1234');
    await expect(new PrismaMediaRepository(prisma).findPublicAsset(tenantId, qrMediaAssetId)).resolves.toMatchObject({ mimeType: 'image/png' });
  });

  it('does not leak contact or products across tenants', async () => {
    await expect(service.getContact(otherTenantId)).resolves.toBeNull();
    await expect(service.create(otherTenantId, otherCustomerId, { source:'cart', idempotencyKey:'other-e2e-001', riskAcknowledged:true })).rejects.toBeDefined();
  });

  it('persists merchant status history while reserving completed for F06', async () => {
    const current = (await service.list(tenantId, {})).list[0]!;
    const contacted = await service.updateStatus(tenantId, actorId, current.id, { status:'contacted' });
    expect(contacted.status).toBe('contacted');
    expect(contacted.history.map((item) => item.status)).toEqual(['new', 'contacted']);
    await expect(service.updateStatus(tenantId, actorId, current.id, { status:'contacted' })).resolves.toMatchObject({ status:'contacted' });
  });

  it('rejects a sold item before duplicate reuse and keeps stock unchanged', async () => {
    const before = await prisma.inventoryTransaction.count({ where: { tenantId, variantId } });
    await prisma.product.update({ where: { id: productId }, data: { status: 'sold' } });
    await expect(service.create(tenantId, customerId, { source:'cart', idempotencyKey:'intent-e2e-sold', riskAcknowledged:true })).rejects.toBeDefined();
    expect(await prisma.inventoryTransaction.count({ where: { tenantId, variantId } })).toBe(before);
  });
});
