import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { campaign, normalize } from '../src/commerce/domain/campaign.js';
import { PrismaMerchant } from '../src/commerce/infrastructure/prisma-merchant.js';
import type { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

it('keeps HTTPS images but rejects private media paths and malformed asset references', () => {
  const input = campaign({});
  input.storefront.banner = 'https://example.org/banner.jpg';
  expect(normalize(input)).toEqual(input);
  for (const value of ['/api/media/assets/id/content', 'storefront:abc', 'file:///local']) {
    input.storefront.shareImage = value;
    expect(() => normalize(input)).toThrow();
  }
});

it('requires a tenant-owned storefront image before publishing and detaches replaced images', async () => {
  const tenantId = randomUUID();
  const actor = randomUUID();
  const old = randomUUID();
  const id = randomUUID();
  const current = campaign({});
  current.storefront.banner = 'storefront:' + old;
  const input = campaign({});
  input.storefront.banner = input.storefront.shareImage = 'storefront:' + id;
  const count = vi.fn().mockResolvedValue(0);
  const updateMany = vi.fn().mockResolvedValueOnce({ count: 0 }).mockResolvedValue({ count: 1 });
  const tx = {
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn().mockResolvedValue([]),
    adminUser: { findFirst: vi.fn().mockResolvedValue({ id: actor }), count },
    product: { count },
    category: { count },
    mediaAsset: { updateMany },
    tenant: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ settings: { campaign: current } }),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    domainEventOutbox: { create: vi.fn() },
  };
  const repo = new PrismaMerchant({
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
  } as unknown as PrismaService);
  await expect(repo.manage(tenantId, actor, input)).rejects.toThrow('店铺图片不可用');
  expect(tx.tenant.update).not.toHaveBeenCalled();
  expect(updateMany).toHaveBeenCalledWith({
    where: {
      tenantId,
      purpose: 'storefront',
      id: { in: [id] },
      deletedAt: null,
      mimeType: { startsWith: 'image/' },
      status: { in: ['temporary', 'attached'] },
    },
    data: { status: 'attached' },
  });
  await expect(repo.manage(tenantId, actor, input)).resolves.toMatchObject({ revision: 1 });
  expect(updateMany).toHaveBeenLastCalledWith({
    where: { tenantId, purpose: 'storefront', id: { in: [old] }, status: 'attached' },
    data: { status: 'temporary' },
  });
});
