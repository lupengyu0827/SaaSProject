import type {
  PublicProductListQuery,
  PublicProductPageResponse,
  PublicProductResponse,
} from './product.js';

/** 消费者可公开识别的店铺主题；后续可扩展主题配置，但不暴露租户设置原文。 */
export interface PublicStoreThemeResponse {
  key: string;
}

/** 消费者店铺公开资料；不暴露内部 tenantId、订阅和联系方式。 */
export interface PublicStoreResponse {
  storeCode: string;
  open?: boolean;
  name: string;
  logoUrl: string | null;
  theme: PublicStoreThemeResponse;
  sharePath: string;
}

export type PublicStoreProductListQuery = PublicProductListQuery;

export interface PublicStoreProductPageResponse extends PublicProductPageResponse {
  storeCode: string;
}

export interface PublicStoreProductResponse {
  storeCode: string;
  product: PublicProductResponse;
  sharePath: string;
}

export interface PublicStoreCategoryResponse {
  id: string;
  name: string;
  sortOrder: number;
  productCount: number;
}
