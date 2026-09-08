/** 商家商品入库 API：入库选项（分类/品牌/员工/回收类型/系列/型号）与提交入库。 */
import type {
  BrandDirectoryGroupResponse,
  BrandModelResponse,
  BrandSeriesResponse,
  CreateProductIntakeRequest,
  IntakeBrandResponse,
  IntakeCategoryResponse,
  IntakeEmployeeResponse,
  ProductIntakeResponse,
  ProductResponse,
  RecyclingTypeResponse,
  UpdateProductAppraiserRequest,
} from '@saas/contracts';

import { request } from '../client';

const INTAKE_SOURCE = 'merchant-intake';

/** 入库分类列表（箱包/珠宝/服饰/其他/配饰）。 */
export function getIntakeCategories(): Promise<IntakeCategoryResponse[]> {
  return request<IntakeCategoryResponse[]>({
    path: '/commerce/intake-options/categories',
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 品牌库列表。 */
export function getIntakeBrands(): Promise<IntakeBrandResponse[]> {
  return request<IntakeBrandResponse[]>({
    path: '/commerce/intake-options/brands',
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 通讯录式品牌目录（A-Z 分组，可按分类/关键词过滤）。 */
export function getIntakeBrandDirectory(
  query: { categoryId?: string; keyword?: string } = {},
): Promise<BrandDirectoryGroupResponse[]> {
  return request<BrandDirectoryGroupResponse[]>({
    path: '/commerce/intake-options/brand-directory',
    query,
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 店铺员工（鉴定/回收人员选项）。 */
export function getIntakeEmployees(): Promise<IntakeEmployeeResponse[]> {
  return request<IntakeEmployeeResponse[]>({
    path: '/commerce/intake-options/employees',
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 修改商品鉴定人员（乐观锁 version；后端实现后启用）。 */
export function updateProductAppraiser(
  productId: string,
  input: UpdateProductAppraiserRequest,
): Promise<ProductResponse> {
  return request<ProductResponse>({
    method: 'PATCH',
    path: `/commerce/products/${encodeURIComponent(productId)}/appraiser`,
    data: input,
    source: INTAKE_SOURCE,
    fallbackMessage: '鉴定人员修改失败',
  });
}

/** 回收类型选项。 */
export function getRecyclingTypes(): Promise<RecyclingTypeResponse[]> {
  return request<RecyclingTypeResponse[]>({
    path: '/commerce/intake-options/recycling-types',
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 品牌下系列列表。 */
export function getBrandSeries(brandId: string): Promise<BrandSeriesResponse[]> {
  return request<BrandSeriesResponse[]>({
    path: `/commerce/intake-options/brands/${encodeURIComponent(brandId)}/series`,
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 品牌下型号列表。可选 seriesId 过滤。 */
export function getBrandModels(
  brandId: string,
  options: { seriesId?: string } = {},
): Promise<BrandModelResponse[]> {
  return request<BrandModelResponse[]>({
    path: `/commerce/intake-options/brands/${encodeURIComponent(brandId)}/models`,
    query: options,
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}

/** 提交商品入库（幂等）。 */
export function createProductIntake(
  input: CreateProductIntakeRequest,
): Promise<ProductIntakeResponse> {
  return request<ProductIntakeResponse>({
    path: '/commerce/product-intakes',
    method: 'POST',
    data: input,
    source: INTAKE_SOURCE,
    fallbackMessage: '入库服务暂时不可用',
  });
}
