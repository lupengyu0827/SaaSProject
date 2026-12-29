/** 小程序商品 API：契约来自 @saas/contracts。 */
import type {
  PublicStoreProductPageResponse,
  PublicStoreProductResponse,
  PublicProductListQuery,
  PublicProductPageResponse,
  PublicProductResponse,
} from '@saas/contracts';

import { getMockProduct, listMockProducts } from '../../mocks/products';
import { getCurrentStoreCode } from '../../config/runtime';
import { absolutePublicMediaUrl } from '../../utils/product-view';
import { requestPublicApi } from '../client';

const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true';

/** 查询当前租户在售商品（公众接口，匿名可浏览）。 */
export function listActiveProducts(
  query: PublicProductListQuery,
): Promise<PublicProductPageResponse> {
  if (USE_MOCK_DATA) return Promise.resolve(listMockProducts(query));
  const storeCode = requireStoreCode();
  return requestPublicApi<PublicStoreProductPageResponse>({
    path: `/public/stores/${encodeURIComponent(storeCode)}/products`,
    query: {
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword,
      categoryId: query.categoryId,
      brandId: query.brandId,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    },
  }).then((page) => ({ ...page, list: page.list.map(normalizePublicProductMedia) }));
}

/** 查询当前租户的单个商品详情（公众接口，匿名可浏览）。 */
export function getProductDetail(productId: string): Promise<PublicProductResponse> {
  if (USE_MOCK_DATA) {
    const product = getMockProduct(productId);
    return product
      ? Promise.resolve(product)
      : Promise.reject(new Error('没有找到这件藏品，请返回首页重新选择'));
  }
  const storeCode = requireStoreCode();
  return requestPublicApi<PublicStoreProductResponse>({
    path: `/public/stores/${encodeURIComponent(storeCode)}/products/${encodeURIComponent(productId)}`,
  }).then((response) => normalizePublicProductMedia(response.product));
}

function normalizePublicProductMedia(product: PublicProductResponse): PublicProductResponse {
  return {
    ...product,
    images: product.images.map((image) => ({
      ...image,
      url: absolutePublicMediaUrl(image.url),
    })),
    detailMedia: product.detailMedia.map((media) => ({
      ...media,
      url: absolutePublicMediaUrl(media.url),
    })),
    primaryImage: product.primaryImage ? absolutePublicMediaUrl(product.primaryImage) : null,
  };
}

function requireStoreCode(): string {
  const storeCode = getCurrentStoreCode();
  if (!storeCode) throw new Error('尚未配置当前公开店铺码');
  return storeCode;
}
