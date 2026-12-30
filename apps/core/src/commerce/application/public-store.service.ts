import { PublicCategories } from '../infrastructure/public-categories.js';
import { Inject, Injectable } from '@nestjs/common';
import type {
  PublicStoreProductListQuery,
  PublicStoreProductPageResponse,
  PublicStoreProductResponse,
  PublicStoreCategoryResponse,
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
    @Inject(PublicCategories) private readonly categories: Pick<PublicCategories, 'list'> & Partial<Pick<PublicCategories,'storefront'>>,
  ) {}
  async listCategories(storeCode: string): Promise<PublicStoreCategoryResponse[]> {
    const store = await this.tenants.resolve(storeCode);
    return this.categories.list(store.tenantId);
  }

  async getStore(storeCode: string): Promise<PublicStoreResponse> {
    const store = await this.tenants.resolve(storeCode);
    return {
      storeCode: store.storeCode,
      name: store.name,
      storefront:await this.categories.storefront?.(store.tenantId),
      ...(store.open===false?{open:false}:{}),
      logoUrl: store.logoUrl,
      theme: { key: store.themeKey },
      sharePath: `/pages/index/index?storeCode=${encodeURIComponent(store.storeCode)}`,
    };
  }

  async listProducts(
    storeCode: string,
    query: PublicStoreProductListQuery,
  ): Promise<PublicStoreProductPageResponse> {
    const store = await this.tenants.resolve(storeCode);
    const page = await this.products.listPublic(store.tenantId, query);
    return {
      ...page,
      storeCode: store.storeCode,
      list: page.list.map((item) => rewriteMedia(item, store.storeCode)),
    };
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
      sharePath: `/pages/product/detail?id=${encodeURIComponent(product.id)}&storeCode=${encodeURIComponent(store.storeCode)}`,
    };
  }
}

function rewriteMedia<
  T extends {
    detailMedia: Array<{ assetId: string; url: string }>;
    images?: Array<{ mediaAssetId?: string | null; url: string }>;
    primaryImage?: string | null;
  },
>(product: T, storeCode: string): T {
  const sourceImages = product.images ?? [];
  const images = sourceImages.map((image) => {
    const assetId = image.mediaAssetId ?? mediaAssetIdFromUrl(image.url);
    return { ...image, url: assetId ? publicMediaUrl(storeCode, assetId) : image.url };
  });
  const originalPrimary = sourceImages.find((image) => image.url === product.primaryImage);
  const primaryAssetId =
    originalPrimary?.mediaAssetId ??
    mediaAssetIdFromUrl(originalPrimary?.url ?? product.primaryImage ?? null);
  return {
    ...product,
    ...(product.images ? { images } : {}),
    primaryImage: primaryAssetId ? publicMediaUrl(storeCode, primaryAssetId) : product.primaryImage,
    detailMedia: product.detailMedia.map((media) => ({
      ...media,
      url: publicMediaUrl(storeCode, media.assetId),
    })),
  };
}

function publicMediaUrl(storeCode: string, assetId: string): string {
  return `/api/public/stores/${encodeURIComponent(storeCode)}/media/${encodeURIComponent(assetId)}/content`;
}

function mediaAssetIdFromUrl(url: string | null): string | null {
  return url?.match(/\/assets\/([0-9a-f-]{36})\/content(?:\?|$)/i)?.[1] ?? null;
}
