import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import type {
  PublicStoreProductListQuery,
  PublicStoreProductPageResponse,
  PublicStoreProductResponse,
  PublicStoreResponse,
  PublicStoreCategoryResponse,
} from '@saas/contracts';

import { PublicStoreService } from '../application/public-store.service.js';

@Controller('internal/public/stores')
export class PublicStoreController {
  constructor(@Inject(PublicStoreService) private readonly stores: PublicStoreService) {}

  @Get(':storeCode')
  getStore(@Param('storeCode') storeCode: string): Promise<PublicStoreResponse> {
    return this.stores.getStore(storeCode);
  }

  @Get(':storeCode/categories')
  listCategories(@Param('storeCode') storeCode: string): Promise<PublicStoreCategoryResponse[]> {
    return this.stores.listCategories(storeCode);
  }
  @Get(':storeCode/products')
  listProducts(
    @Param('storeCode') storeCode: string,
    @Query() query: PublicStoreProductListQuery,
  ): Promise<PublicStoreProductPageResponse> {
    return this.stores.listProducts(storeCode, {
      ...query,
      page: query.page ? Number(query.page) : undefined,
      pageSize: query.pageSize ? Number(query.pageSize) : undefined,
    });
  }

  @Get(':storeCode/products/:productId')
  getProduct(
    @Param('storeCode') storeCode: string,
    @Param('productId') productId: string,
  ): Promise<PublicStoreProductResponse> {
    return this.stores.getProduct(storeCode, productId);
  }
}
