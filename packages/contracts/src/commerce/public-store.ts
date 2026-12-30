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
  storefront?: Storefront;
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

export interface Offer {
  id: string;
  kind: 'fixed' | 'percent';
  minimum: string;
  value: string;
}
export interface Storefront {
  banner: string;
  announcement: string;
  hotWords: string[];
  shareTitle: string;
  shareImage: string;
  groups: { name: string; productIds: string[]; recommended: boolean }[];
  categories: { id: string; icon: string }[];
  showDescription: boolean;
  showMedia: boolean;
  offers: Offer[];
}
export interface StoreCampaign {
  revision: number;
  storefront: Storefront;
  sellers: string[];
}
export interface CampaignReport extends StoreCampaign {
  visits: { product: string; visitors: number; views: number }[];
  sales: { id: string; name: string; count: number; amount: string }[];
}
export interface CouponCheckout {
  offerId: string;
  idempotencyKey: string;
  variantIds: string[];
  address: string;
  expectedTotal: string;
}
export function offerDiscount(offer: Offer, subtotalFen: number): number {
  if (subtotalFen < Math.round(Number(offer.minimum) * 100)) return 0;
  return offer.kind === 'fixed'
    ? Math.min(subtotalFen, Math.round(Number(offer.value) * 100))
    : Math.round((subtotalFen * Number(offer.value)) / 100);
}

export interface ClaimOfferRequest {
  offerId: string;
}
export interface VisitRequest {
  productId: string;
}
export interface VisitResponse {
  recorded: boolean;
}
