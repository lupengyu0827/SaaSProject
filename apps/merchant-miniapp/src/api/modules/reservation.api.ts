/**
 * 锁单（人工预留库存）API：统一经由 API Client 注入商家令牌、租户与请求 ID。
 * 后端契约见 packages/contracts/src/commerce/product-reservation.ts。
 */
import type {
  CancelProductReservationRequest,
  CreateProductReservationRequest,
  ProductReservationListQuery,
  ProductReservationListResponse,
  ProductReservationResponse,
  UpdateProductReservationRequest,
} from '@saas/contracts';

import { request } from '../client';

const RESERVATION_SOURCE = 'merchant-reservation';

/** 锁单商品列表（含 summary：我锁单数量等）。 */
export function listProductReservations(
  query: ProductReservationListQuery,
): Promise<ProductReservationListResponse> {
  return request<ProductReservationListResponse>({
    path: '/commerce/product-reservations',
    query,
    source: RESERVATION_SOURCE,
    fallbackMessage: '锁单服务暂时不可用',
  });
}

/** 锁单详情（后端如未实现 GET /:id 会 404，前端有 storage 兜底）。 */
export function getProductReservation(id: string): Promise<ProductReservationResponse> {
  return request<ProductReservationResponse>({
    path: `/commerce/product-reservations/${encodeURIComponent(id)}`,
    source: RESERVATION_SOURCE,
    fallbackMessage: '锁单详情加载失败',
  });
}

/** 修改锁单（乐观锁 version；后端实现后启用）。 */
export function updateProductReservation(
  id: string,
  input: UpdateProductReservationRequest,
): Promise<ProductReservationResponse> {
  return request<ProductReservationResponse>({
    method: 'PATCH',
    path: `/commerce/product-reservations/${encodeURIComponent(id)}`,
    data: input,
    source: RESERVATION_SOURCE,
    fallbackMessage: '锁单修改失败',
  });
}

/** 创建锁单（人工预留库存）：写 ProductReservation + 库存 lock 流水（referenceId=reservation.id）。 */
export function createProductReservation(
  input: CreateProductReservationRequest,
): Promise<ProductReservationResponse> {
  return request<ProductReservationResponse>({
    path: '/commerce/product-reservations',
    method: 'POST',
    data: input,
    source: RESERVATION_SOURCE,
    fallbackMessage: '锁单创建失败',
  });
}

/** 取消锁单：状态置 canceled 并原子释放库存。 */
export function cancelProductReservation(
  id: string,
  input: CancelProductReservationRequest,
): Promise<ProductReservationResponse> {
  return request<ProductReservationResponse>({
    path: `/commerce/product-reservations/${encodeURIComponent(id)}/cancel`,
    method: 'POST',
    data: input,
    source: RESERVATION_SOURCE,
    fallbackMessage: '取消锁单失败',
  });
}
