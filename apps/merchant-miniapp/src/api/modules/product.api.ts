import type { ProductVariantResponse, UpdateProductVariantRequest } from '@saas/contracts';
/** 商家商品草稿 API：统一经由 API Client 注入商家令牌、租户与请求 ID。 */
import type {
  BindProductDraftMediaRequest,
  CatalogListQuery,
  CategoryResponse,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  DeleteCatalogItemResponse,
  CreateProductRestockRequest,
  ProductRestockResponse,
  CreateProductDraftRequest,
  ProductLifecycleCommandRequest,
  ProductLifecycleEventResponse,
  ProductActivityResponse,
  ProductListQuery,
  ProductPageResponse,
  ProductPublishValidationResponse,
  ProductResponse,
  PublishProductDraftRequest,
  PublishProductDraftResponse,
  SaveProductDraftRequest,
  UpdateProductRequest,
} from '@saas/contracts';

import { request } from '../client';

const PRODUCT_SOURCE = 'merchant-product';

export function createProductDraft(
  input: CreateProductDraftRequest = {},
): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: '/commerce/product-drafts',
    method: 'POST',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function getProduct(id: string): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/products/${encodeURIComponent(id)}`,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function listProducts(query: ProductListQuery): Promise<ProductPageResponse> {
  return request<ProductPageResponse>({
    path: '/commerce/products',
    query,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function listCategories(query: CatalogListQuery = {}): Promise<CategoryResponse[]> {
  return request<CategoryResponse[]>({
    path: '/commerce/categories',
    query,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function saveProductDraft(
  id: string,
  input: SaveProductDraftRequest,
): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/product-drafts/${encodeURIComponent(id)}`,
    method: 'PATCH',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function bindProductDraftMedia(
  id: string,
  input: BindProductDraftMediaRequest,
): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/product-drafts/${encodeURIComponent(id)}/media`,
    method: 'PATCH',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function validateProductDraft(id: string): Promise<ProductPublishValidationResponse> {
  return request<ProductPublishValidationResponse>({
    path: `/commerce/product-drafts/${encodeURIComponent(id)}/publish-validation`,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}
export function publishProductDraft(
  id: string,
  input: PublishProductDraftRequest,
): Promise<PublishProductDraftResponse> {
  return request<PublishProductDraftResponse>({
    path: `/commerce/product-drafts/${encodeURIComponent(id)}/publish`,
    method: 'POST',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}

/** 下架在售商品；原因写入审计。 */
export function unlistProduct(
  id: string,
  input: ProductLifecycleCommandRequest,
): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/products/${encodeURIComponent(id)}/unlist`,
    method: 'POST',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}

/** 更新商品资料（含 attributes 补充公价/品牌系列型号等），乐观锁 version 必填。 */
export function updateProduct(id: string, input: UpdateProductRequest): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/products/${encodeURIComponent(id)}`,
    method: 'PATCH',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品更新失败',
  });
}

/** 查询商品生命周期只读事件，用于经营追溯。 */
export function listProductLifecycleEvents(id: string): Promise<ProductLifecycleEventResponse[]> {
  return request<ProductLifecycleEventResponse[]>({
    path: `/commerce/products/${encodeURIComponent(id)}/lifecycle-events`,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}

/** 商品经营活动（员工可读业务追溯：编辑/改价/锁单/上下架等）。 */
export function listProductActivities(id: string): Promise<ProductActivityResponse[]> {
  return request<ProductActivityResponse[]>({
    path: `/commerce/products/${encodeURIComponent(id)}/activities`,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品经营活动加载失败',
  });
}

/** 重新上架商品。 */
export function relistProduct(
  id: string,
  input: ProductLifecycleCommandRequest,
): Promise<ProductResponse> {
  return request<ProductResponse>({
    path: `/commerce/products/${encodeURIComponent(id)}/relist`,
    method: 'POST',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '商品服务暂时不可用',
  });
}

/** 为已有商品创建独立重新入库单；库存、状态、审计在服务端事务内完成。 */
export function restockProduct(
  id: string,
  input: CreateProductRestockRequest,
): Promise<ProductRestockResponse> {
  return request<ProductRestockResponse>({
    path: `/commerce/products/${encodeURIComponent(id)}/restocks`,
    method: 'POST',
    data: input,
    source: PRODUCT_SOURCE,
    fallbackMessage: '重新入库失败，请稍后重试',
  });
}

export function createCategory(data: CreateCategoryRequest): Promise<CategoryResponse> {
  return request<CategoryResponse>({
    path: '/commerce/categories',
    method: 'POST',
    data,
    source: PRODUCT_SOURCE,
  });
}
export function updateCategory(id: string, data: UpdateCategoryRequest): Promise<CategoryResponse> {
  return request<CategoryResponse>({
    path: '/commerce/categories/' + encodeURIComponent(id),
    method: 'PATCH',
    data,
    source: PRODUCT_SOURCE,
  });
}
export function deleteCategory(id: string): Promise<DeleteCatalogItemResponse> {
  return request<DeleteCatalogItemResponse>({
    path: '/commerce/categories/' + encodeURIComponent(id),
    method: 'DELETE',
    source: PRODUCT_SOURCE,
  });
}

export function updateVariant(id: string, data: UpdateProductVariantRequest): Promise<ProductVariantResponse> {
  return request<ProductVariantResponse>({ path: '/commerce/variants/' + encodeURIComponent(id), method: 'PATCH', data });
}
