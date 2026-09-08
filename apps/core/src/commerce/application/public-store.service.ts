import { Inject, Injectable } from '@nestjs/common';
import type {
  PublicStoreProductListQuery,
  PublicStoreProductPageResponse,
  PublicStoreProductResponse,
  PublicStoreResponse,
} from '@saas/contracts';

import { PublicTenantResolverService } from '../../tenant/application/public-tenant-resolver.service.js';
import { ProductService } from './product.service.js';

@Injectable()
export class PublicStoreService {
  constructor(
    @Inject(PublicTenantResolverService)
    private readonly tenants: PublicTenantResolverService,
    @Inject(ProductService) private readonly products: ProductService,
  ) {}

  async getStore(storeCode: string): Promise<PublicStoreResponse> {
    const store = await this.tenants.resolve(storeCode);
    return {
      storeCode: store.storeCode,
      name: store.name,
      logoUrl: store.logoUrl,
      theme: { key: store.themeKey },
      sharePath: `/pages/store/index?storeCode=${encodeURIComponent(store.storeCode)}`,
    };
  }

  async listProducts(
    storeCode: string,
    query: PublicStoreProductListQuery,
  ): Promise<PublicStoreProductPageResponse> {
    const store = await this.tenants.resolve(storeCode);
    const page = await this.products.listPublic(store.tenantId, query);
    return { ...page, storeCode: store.storeCode, list: page.list.map((item) => rewriteMedia(item, store.storeCode)) };
  }

  async getProduct(storeCode: string, productId: string): Promise<PublicStoreProductResponse> {
    const store = await this.tenants.resolve(storeCode);
    const product = rewriteMedia(
      await this.products.getPublic(store.tenantId, productId),
      store.storeCode,
    );
    return {
      storeCode: store.storeCode,
      product,
      sharePath: `/pages/products/detail?storeCode=${encodeURIComponent(store.storeCode)}&productId=${encodeURIComponent(product.id)}`,
    };
  }
}

function rewriteMedia<T extends { detailMedia: Array<{ assetId: string; url: string }> }>(
  product: T,
  storeCode: string,
): T {
  return {
    ...product,
    detailMedia: product.detailMedia.map((media) => ({
      ...media,
      url: `/api/public/stores/${encodeURIComponent(storeCode)}/media/${encodeURIComponent(media.assetId)}/content`,
    })),
  };
}
