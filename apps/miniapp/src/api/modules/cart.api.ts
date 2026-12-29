/** 消费者购物车 API：所有写操作均由 Gateway 从 Token 注入租户与消费者身份。 */
import type {
  AddCartItemRequest,
  CartResponse,
  RecalculateCartResponse,
  RemoveCartItemResponse,
  UpdateCartItemRequest,
  UpdateCartSelectionRequest,
  PublicProductResponse,
} from '@saas/contracts';

import { getMockCart } from '../../mocks/cart';
import { requestApi } from '../client';
import { absolutePublicMediaUrl } from '../../utils/product-view';

const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK_DATA === 'true';

/** 读取购物车。 */
export function getCart(): Promise<CartResponse> {
  if (USE_MOCK_DATA) return Promise.resolve(getMockCart());
  return requestApi<CartResponse>({ path: '/miniapp/cart' }).then(normalizeCartMedia);
}

export function addCartItem(input: AddCartItemRequest): Promise<CartResponse> {
  if (USE_MOCK_DATA) return Promise.resolve(getMockCart());
  return requestApi<CartResponse>({ path: '/miniapp/cart/items', method: 'POST', body: input }).then(normalizeCartMedia);
}

/** 按公开商品读模型选择首个有库存规格；实际可售性仍由服务端重新校验。 */
export function addPublicProductToCart(
  product: Pick<PublicProductResponse, 'variants'>,
): Promise<CartResponse> {
  const variant = product.variants.find((item) => item.availableStockQty > 0);
  if (!variant) return Promise.reject(new Error('该藏品当前无可售库存'));
  return addCartItem({ variantId: variant.id, quantity: 1 });
}

export function updateCartItem(id: string, input: UpdateCartItemRequest): Promise<CartResponse> {
  return requestApi<CartResponse>({ path: `/miniapp/cart/items/${encodeURIComponent(id)}`, method: 'PUT', body: input }).then(normalizeCartMedia);
}

export function updateCartSelection(input: UpdateCartSelectionRequest): Promise<CartResponse> {
  return requestApi<CartResponse>({ path: '/miniapp/cart/selection', method: 'PUT', body: input }).then(normalizeCartMedia);
}

export function removeCartItem(id: string): Promise<RemoveCartItemResponse> {
  return requestApi<RemoveCartItemResponse>({ path: `/miniapp/cart/items/${encodeURIComponent(id)}`, method: 'DELETE' });
}

export function recalculateCart(): Promise<RecalculateCartResponse> {
  return requestApi<RecalculateCartResponse>({ path: '/miniapp/cart/recalculate', method: 'POST' }).then(normalizeCartMedia);
}

function normalizeCartMedia<T extends CartResponse>(cart: T): T {
  return {
    ...cart,
    items: cart.items.map((item) => ({
      ...item,
      imageUrl: item.imageUrl ? absolutePublicMediaUrl(item.imageUrl) : null,
    })),
  };
}
