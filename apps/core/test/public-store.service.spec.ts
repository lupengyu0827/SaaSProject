import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { PublicStoreService } from '../src/commerce/application/public-store.service.js';
import { PublicTenantResolverService } from '../src/tenant/application/public-tenant-resolver.service.js';

describe('PublicTenantResolverService', () => {
  it('only resolves active tenants and exposes whitelisted settings', async () => {
    const prisma = {
      tenant: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'tenant-a',
          publicStoreCode: 's_0123456789abcdef',
          name: '店铺 A',
          settings: {
            storeLogoUrl: 'https://cdn.example/logo.png',
            storeThemeKey: 'dark',
            internalSecret: 'must-not-leak',
          },
        }),
      },
    };
    const service = new PublicTenantResolverService(prisma as never);
    await expect(service.resolve('s_0123456789abcdef')).resolves.toEqual({
      tenantId: 'tenant-a',
      storeCode: 's_0123456789abcdef',
      name: '店铺 A',
      logoUrl: 'https://cdn.example/logo.png',
      themeKey: 'dark',
    });
    expect(prisma.tenant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { publicStoreCode: 's_0123456789abcdef', status: 'active' },
      }),
    );
  });

  it('does not query malformed or reveal unavailable store codes', async () => {
    const prisma = { tenant: { findFirst: vi.fn() } };
    const service = new PublicTenantResolverService(prisma as never);
    await expect(service.resolve('tenant-uuid')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.tenant.findFirst).not.toHaveBeenCalled();
  });
});

describe('PublicStoreService', () => {
  it('routes product lookup with resolved tenant and rewrites public media/share paths', async () => {
    const tenants = {
      resolve: vi.fn().mockResolvedValue({
        tenantId: 'tenant-a',
        storeCode: 's_0123456789abcdef',
        name: '店铺 A',
        logoUrl: null,
        themeKey: 'light',
      }),
    };
    const products = {
      getPublic: vi.fn().mockResolvedValue({
        id: 'product-a',
        detailMedia: [{ assetId: 'asset-a', url: '/legacy' }],
      }),
    };
    const list = vi.fn().mockResolvedValue([]);
    const service = new PublicStoreService(tenants as never, products as never, { list });
    await service.listCategories('s_0123456789abcdef');
    expect(list).toHaveBeenCalledWith('tenant-a');
    const result = await service.getProduct('s_0123456789abcdef', 'product-a');
    expect(products.getPublic).toHaveBeenCalledWith('tenant-a', 'product-a');
    expect(result).toMatchObject({
      storeCode: 's_0123456789abcdef',
      sharePath: '/pages/product/detail?id=product-a&storeCode=s_0123456789abcdef',
      product: {
        detailMedia: [
          {
            url: '/api/public/stores/s_0123456789abcdef/media/asset-a/content',
          },
        ],
      },
    });
  });
});
