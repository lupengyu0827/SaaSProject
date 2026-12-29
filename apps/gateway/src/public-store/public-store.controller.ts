import { Controller, Get, HttpException, Inject, Param, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type {
  PublicStoreProductPageResponse,
  PublicStoreProductResponse,
  PublicStoreResponse,
  PublicStoreCategoryResponse,
} from '@saas/contracts';

import { CoreProxyService } from '../infrastructure/core-proxy.service.js';
import { Public } from '../pipeline/pipeline.metadata.js';
import { PublicStoreProductListQueryDto } from '../http/dto/public-store.dto.js';

interface MediaHttpResponse {
  type(contentType: string): MediaHttpResponse;
  send(content: Buffer): void;
}

@Controller('public/stores')
@ApiTags('消费者公开店铺')
@Public()
export class PublicStoreController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Get(':storeCode')
  @ApiOperation({
    summary: '查询公开店铺',
    description: '通过不可猜测的 storeCode 返回消费者可见店铺资料。',
  })
  @ApiParam({ name: 'storeCode', example: 's_0123456789abcdef' })
  @ApiOkResponse({
    description: '公开店铺资料、主题和分享路径',
    schema: {
      example: {
        storeCode: 's_0123456789abcdef',
        name: '示例珠宝店',
        logoUrl: null,
        theme: { key: 'light' },
        sharePath: '/pages/index/index?storeCode=s_0123456789abcdef',
      },
    },
  })
  getStore(@Param('storeCode') storeCode: string): Promise<PublicStoreResponse> {
    return this.core.publicRequest(`/stores/${encodeURIComponent(storeCode)}`);
  }

  @Get(':storeCode/categories')
  @ApiOperation({ summary: '查询店铺公开分类与在售数量' })
  listCategories(@Param('storeCode') storeCode: string): Promise<PublicStoreCategoryResponse[]> {
    return this.core.publicRequest(`/stores/${encodeURIComponent(storeCode)}/categories`);
  }
  @Get(':storeCode/products')
  @ApiOperation({
    summary: '查询店铺在售商品',
    description: '分页返回指定公开店铺内消费者可见的在售商品。',
  })
  @ApiParam({ name: 'storeCode', example: 's_0123456789abcdef' })
  @ApiQuery({ name: 'page', required: false, type: Number, minimum: 1 })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, minimum: 1, maximum: 100 })
  @ApiQuery({ name: 'keyword', required: false, type: String })
  @ApiQuery({ name: 'categoryId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'brandId', required: false, format: 'uuid' })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['createdAt', 'price'] })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiOkResponse({ description: '店铺在售商品分页；商品字段为消费者公开白名单' })
  listProducts(
    @Param('storeCode') storeCode: string,
    @Query() query: PublicStoreProductListQueryDto,
  ): Promise<PublicStoreProductPageResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) search.set(key, String(value));
    }
    return this.core.publicRequest(
      `/stores/${encodeURIComponent(storeCode)}/products?${search.toString()}`,
    );
  }

  @Get(':storeCode/products/:productId')
  @ApiOperation({
    summary: '查询公开商品详情',
    description: '返回指定店铺内在售商品详情，并校验店铺与商品归属。',
  })
  @ApiParam({ name: 'storeCode', example: 's_0123456789abcdef' })
  @ApiParam({ name: 'productId', format: 'uuid' })
  @ApiOkResponse({ description: '店铺内在售商品详情及分享路径' })
  getProduct(
    @Param('storeCode') storeCode: string,
    @Param('productId') productId: string,
  ): Promise<PublicStoreProductResponse> {
    return this.core.publicRequest(
      `/stores/${encodeURIComponent(storeCode)}/products/${encodeURIComponent(productId)}`,
    );
  }

  @Get(':storeCode/media/:assetId/content')
  @ApiOperation({
    summary: '读取店铺公开媒体',
    description: '仅允许读取绑定到该店铺在售商品的公开图片或视频。',
  })
  @ApiParam({ name: 'storeCode', example: 's_0123456789abcdef' })
  @ApiParam({ name: 'assetId', format: 'uuid' })
  async media(
    @Param('storeCode') storeCode: string,
    @Param('assetId') assetId: string,
    @Res() response: MediaHttpResponse,
  ): Promise<void> {
    const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
    const upstream = await fetch(
      `${coreBaseUrl}/api/internal/media/public/stores/${encodeURIComponent(storeCode)}/assets/${encodeURIComponent(assetId)}/content`,
    );
    if (!upstream.ok) {
      const payload: unknown = await upstream.json().catch(() => ({ message: '公开媒体读取失败' }));
      throw new HttpException(payload as object, upstream.status);
    }
    response.type(upstream.headers.get('content-type') ?? 'application/octet-stream');
    response.send(Buffer.from(await upstream.arrayBuffer()));
  }
}
