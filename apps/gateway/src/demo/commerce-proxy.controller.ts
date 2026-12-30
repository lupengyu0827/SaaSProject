import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type {
  CreateBrandRequest,
  CreateCategoryRequest,
  UpdateCategoryRequest,
  CategoryResponse,
  UpdateBrandRequest,
  BrandResponse,
  CatalogListQuery,
  DeleteCatalogItemResponse,
  RestoreCatalogItemResponse,
  CreateProductRequest,
  ProductListQuery,
  ProductPageResponse,
  ProductResponse,
  ProductLifecycleEventResponse,
  UpdateProductRequest,
  CreateProductVariantRequest,
  UpdateProductVariantRequest,
  ProductVariantResponse,
  BatchUpdateProductsRequest,
  BatchUpdateProductsResponse,
  CreateProductImageRequest,
  ProductImageResponse,
  SortProductImagesRequest,
  InventoryBalanceResponse,
  InventoryCommandRequest,
  InventoryOperation,
  InventoryTransactionResponse,
  CancelOrderRequest,
  CreateOrderRequest,
  OrderListQuery,
  OrderPageResponse,
  OrderResponse,
  ConfirmPaymentRequest,
  CreatePaymentRequest,
  PaymentResponse,
  ExpireOrdersRequest,
  ExpireOrdersResponse,
  CreatePaymentCheckoutRequest,
  PaymentCheckoutResponse,
  CreateShipmentRequest,
  ShipmentResponse,
  CreateRefundRequest,
  RefundResponse,
  ReviewRefundRequest,
  ConfirmRefundRequest,
  ReplayWebhookResponse,
  WebhookDeadLetterResponse,
  WebhookEventKind,
  PublicProductListQuery,
  PublicProductPageResponse,
  PublicProductResponse,
  ProductReservationListResponse,
  ProductReservationResponse,
  ProductActivityResponse,
  UpdateProductAppraiserRequest,
  ProductPublishValidationResponse,
  PublishProductDraftResponse,
  DeleteProductDraftResponse,
  BrandModelResponse,
  BrandDirectoryGroupResponse,
  BrandSeriesResponse,
  IntakeEmployeeResponse,
  IntakeCategoryResponse,
  IntakeBrandResponse,
  ProductIntakeResponse,
  RecyclingTypeResponse,
  ProductRestockResponse,
} from '@saas/contracts';

import { CoreProxyService } from '../infrastructure/core-proxy.service.js';
import { merchantProductResponseOptions } from '../http/dto/product-response.dto.js';
import {
  productReservationConflictOptions,
  productReservationListResponseOptions,
  productReservationResponseOptions,
} from '../http/dto/product-reservation-response.dto.js';
import {
  CancelProductReservationDto,
  CreateProductReservationDto,
  ProductReservationListQueryDto,
  UpdateProductReservationDto,
} from '../http/dto/product-reservation.dto.js';
import { ApiProductActivities } from '../http/swagger/product-activity.swagger.js';
import {
  EnforceQuota,
  MeterUsage,
  RequireFeature,
  RequirePermission,
} from '../pipeline/pipeline.metadata.js';
import type { SaasRequest } from '../pipeline/request-context.js';
import {
  BindProductDraftMediaDto,
  CreateProductDraftDto,
  DeleteProductDraftDto,
  DuplicateProductDraftDto,
  ProductDraftListQueryDto,
  PublishProductDraftDto,
  SaveProductDraftDto,
} from '../http/dto/product-draft.dto.js';
import { ProductLifecycleCommandDto } from '../http/dto/product-lifecycle.dto.js';
import {
  CreateBrandModelDto,
  CreateBrandSeriesDto,
  CreateProductIntakeDto,
  BrandDirectoryQueryDto,
  BrandModelListQueryDto,
  UpdateBrandModelDto,
  UpdateBrandSeriesDto,
} from '../http/dto/product-intake.dto.js';
import { CreateProductRestockDto } from '../http/dto/product-restock.dto.js';

@Controller('commerce')
@ApiTags('商品与入库')
@RequireFeature('products.basic')
@EnforceQuota('api_calls')
@MeterUsage('api_calls')
export class CommerceProxyController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Get('intake-options/categories')
  @ApiOperation({ summary: '查询入库分类', description: '返回当前租户可用于商品入库的启用分类。' })
  @RequirePermission('products.read')
  intakeCategories(@Req() req: SaasRequest): Promise<IntakeCategoryResponse[]> {
    return this.core.request('/intake-options/categories', this.context(req));
  }

  @Get('intake-options/brands')
  @ApiOperation({ summary: '查询入库品牌', description: '按分类或关键词查询当前租户启用品牌。' })
  @RequirePermission('products.read')
  @ApiQuery({ name: 'categoryId', required: false, type: String, format: 'uuid' })
  @ApiQuery({ name: 'keyword', required: false, type: String, maxLength: 100 })
  intakeBrands(
    @Req() req: SaasRequest,
    @Query() query: BrandDirectoryQueryDto,
  ): Promise<IntakeBrandResponse[]> {
    const suffix = brandQueryString(query);
    return this.core.request(`/intake-options/brands${suffix}`, this.context(req));
  }

  @Get('intake-options/brand-directory')
  @ApiOperation({ summary: '查询品牌通讯录', description: '按 A-Z 分组返回品牌目录，支持分类和关键词过滤。' })
  @RequirePermission('products.read')
  @ApiQuery({ name: 'categoryId', required: false, type: String, format: 'uuid' })
  @ApiQuery({ name: 'keyword', required: false, type: String, maxLength: 100 })
  @ApiOkResponse({
    description: '按 A-Z 通讯录分组的品牌目录，可按 categoryId 过滤',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        required: ['initial', 'brands'],
        properties: {
          initial: { type: 'string', example: 'C' },
          brands: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'name', 'englishName', 'initial', 'categoryIds', 'logoUrl'],
              properties: {
                id: { type: 'string', format: 'uuid' },
                name: { type: 'string', example: '卡地亚' },
                englishName: { type: 'string', nullable: true, example: 'Cartier' },
                initial: { type: 'string', example: 'C' },
                categoryIds: {
                  type: 'array',
                  items: { type: 'string', format: 'uuid' },
                },
                logoUrl: { type: 'string', nullable: true },
              },
            },
          },
        },
      },
    },
  })
  intakeBrandDirectory(
    @Req() req: SaasRequest,
    @Query() query: BrandDirectoryQueryDto,
  ): Promise<BrandDirectoryGroupResponse[]> {
    const suffix = brandQueryString(query);
    return this.core.request(`/intake-options/brand-directory${suffix}`, this.context(req));
  }

  @Get('intake-options/employees')
  @ApiOperation({ summary: '查询入库员工', description: '返回可选择为鉴定或回收人员的当前租户员工。' })
  @RequirePermission('products.read')
  intakeEmployees(@Req() req: SaasRequest): Promise<IntakeEmployeeResponse[]> {
    return this.core.request('/intake-options/employees', this.context(req));
  }

  @Get('intake-options/recycling-types')
  @ApiOperation({ summary: '查询回收类型', description: '返回当前租户启用的回收来源类型。' })
  @RequirePermission('products.read')
  intakeRecyclingTypes(@Req() req: SaasRequest): Promise<RecyclingTypeResponse[]> {
    return this.core.request('/intake-options/recycling-types', this.context(req));
  }

  @Get('intake-options/brands/:brandId/series')
  @ApiOperation({ summary: '查询品牌系列', description: '返回指定品牌下启用的商品系列。' })
  @RequirePermission('products.read')
  listBrandSeries(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
  ): Promise<BrandSeriesResponse[]> {
    return this.core.request(`/intake-options/brands/${brandId}/series`, this.context(req));
  }

  @Post('intake-options/brands/:brandId/series')
  @ApiOperation({ summary: '新增品牌系列', description: '在当前租户指定品牌下创建商品系列。' })
  @RequirePermission('products.write')
  @ApiBody({ type: CreateBrandSeriesDto })
  createBrandSeries(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Body() input: CreateBrandSeriesDto,
  ): Promise<BrandSeriesResponse> {
    return this.core.request(`/intake-options/brands/${brandId}/series`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Patch('intake-options/brands/:brandId/series/:id')
  @ApiOperation({ summary: '修改品牌系列', description: '使用乐观锁修改系列名称或启用状态。' })
  @RequirePermission('products.write')
  @ApiBody({ type: UpdateBrandSeriesDto })
  updateBrandSeries(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Param('id') id: string,
    @Body() input: UpdateBrandSeriesDto,
  ): Promise<BrandSeriesResponse> {
    return this.core.request(`/intake-options/brands/${brandId}/series/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Get('intake-options/brands/:brandId/models')
  @ApiOperation({ summary: '查询品牌型号', description: '查询指定品牌型号，可按系列过滤。' })
  @RequirePermission('products.read')
  @ApiParam({ name: 'brandId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'seriesId', required: false, type: String, format: 'uuid' })
  listBrandModels(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Query() query: BrandModelListQueryDto,
  ): Promise<BrandModelResponse[]> {
    const suffix = query.seriesId ? `?seriesId=${encodeURIComponent(query.seriesId)}` : '';
    return this.core.request(
      `/intake-options/brands/${brandId}/models${suffix}`,
      this.context(req),
    );
  }

  @Get('intake-options/brands/:brandId/series/:seriesId/models')
  @ApiOperation({ summary: '查询系列型号', description: '返回指定品牌与系列下启用的商品型号。' })
  @RequirePermission('products.read')
  @ApiParam({ name: 'brandId', type: String, format: 'uuid' })
  @ApiParam({ name: 'seriesId', type: String, format: 'uuid' })
  listSeriesModels(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Param('seriesId') seriesId: string,
  ): Promise<BrandModelResponse[]> {
    return this.core.request(
      `/intake-options/brands/${brandId}/series/${seriesId}/models`,
      this.context(req),
    );
  }

  @Post('intake-options/brands/:brandId/models')
  @ApiOperation({ summary: '新增品牌型号', description: '在指定品牌下创建型号及默认材质、公价信息。' })
  @RequirePermission('products.write')
  @ApiBody({ type: CreateBrandModelDto })
  createBrandModel(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Body() input: CreateBrandModelDto,
  ): Promise<BrandModelResponse> {
    return this.core.request(`/intake-options/brands/${brandId}/models`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Patch('intake-options/brands/:brandId/models/:id')
  @ApiOperation({ summary: '修改品牌型号', description: '使用乐观锁修改型号资料或启用状态。' })
  @RequirePermission('products.write')
  @ApiBody({ type: UpdateBrandModelDto })
  updateBrandModel(
    @Req() req: SaasRequest,
    @Param('brandId') brandId: string,
    @Param('id') id: string,
    @Body() input: UpdateBrandModelDto,
  ): Promise<BrandModelResponse> {
    return this.core.request(`/intake-options/brands/${brandId}/models/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('product-intakes')
  @ApiOperation({ summary: '首次商品入库', description: '创建新商品、首次入库档案、默认 SKU、媒体绑定和初始库存。' })
  @RequirePermission('products.write')
  @ApiBody({ type: CreateProductIntakeDto })
  @ApiCreatedResponse({
    description: '商品入库成功；包含完整的内部入库档案',
    schema: {
      type: 'object',
      required: ['code', 'message', 'data', 'traceId'],
      properties: {
        code: { type: 'number', example: 0 },
        message: { type: 'string', example: 'ok' },
        traceId: { type: 'string', format: 'uuid' },
        data: {
          type: 'object',
          required: [
            'id',
            'productId',
            'action',
            'status',
            'title',
            'description',
            'condition',
            'categoryId',
            'brandId',
            'productCode',
            'storageLocation',
            'stockQuantity',
            'inventoryAgeWarningDays',
            'totalCostPrice',
            'peerPrice',
            'agentPrice',
            'salePrice',
            'appraiser',
            'recycledAt',
            'warrantyCard',
            'productImages',
            'stockedAt',
            'media',
          ],
          properties: {
            id: { type: 'string', format: 'uuid' },
            productId: { type: 'string', format: 'uuid' },
            action: { type: 'string', enum: ['stock_only', 'stock_and_publish'] },
            status: { type: 'string', enum: ['stocked', 'published'] },
            title: { type: 'string' },
            description: { type: 'string' },
            customTips: { type: 'string', nullable: true },
            condition: { type: 'string', enum: ['unused', 'preowned'] },
            categoryId: { type: 'string', format: 'uuid' },
            brandId: { type: 'string', format: 'uuid' },
            series: { type: 'object', nullable: true },
            model: { type: 'object', nullable: true },
            material: { type: 'string', nullable: true },
            size: { type: 'string', nullable: true },
            officialGuidePrice: { type: 'string', example: '0.00' },
            productCode: { type: 'string' },
            ownershipType: {
              type: 'string',
              enum: ['owned', 'consigned', 'pledged', 'other'],
              nullable: true,
            },
            storageLocation: { type: 'string', nullable: true, example: 'A-01-03' },
            stockQuantity: { type: 'integer' },
            inventoryAgeWarningDays: { type: 'integer', example: 90 },
            totalCostPrice: { type: 'string' },
            peerPrice: { type: 'string' },
            agentPrice: { type: 'string' },
            salePrice: { type: 'string' },
            appraiser: { type: 'object' },
            recyclingType: { type: 'object', nullable: true },
            recyclingEmployee: { type: 'object', nullable: true },
            recyclingNotes: { type: 'string', nullable: true },
            recycledAt: { type: 'string', format: 'date-time' },
            audience: { type: 'string', nullable: true },
            warrantyCard: { type: 'string', enum: ['present', 'absent'] },
            warrantyCardYear: { type: 'integer', nullable: true },
            uniqueCode: { type: 'string', nullable: true },
            tags: { type: 'array', items: { type: 'string' } },
            accessories: { type: 'array', items: { type: 'string' } },
            internalNotes: { type: 'string', nullable: true },
            productImages: { type: 'array', items: { type: 'object' } },
            stockedAt: { type: 'string', format: 'date-time' },
            media: { type: 'array', items: { type: 'object' } },
          },
        },
      },
    },
  })
  @ApiConflictResponse({
    description:
      '入库冲突：40910 幂等键冲突；40911 关联数据无效；40912 媒体无效；40913 附件无效；40914 入库并上架缺少有效销售价格',
  })
  createProductIntake(
    @Req() req: SaasRequest,
    @Body() input: CreateProductIntakeDto,
  ): Promise<ProductIntakeResponse> {
    return this.core.request('/product-intakes', this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('products/:id/restocks')
  @ApiOperation({ summary: '已有商品重新入库', description: '为已有商品创建独立重新入库单并增加指定 SKU 库存，不覆盖首次入库档案。' })
  @RequirePermission('products.write')
  @ApiParam({ name: 'id', type: String, format: 'uuid', description: '已有商品 ID' })
  @ApiBody({ type: CreateProductRestockDto })
  @ApiCreatedResponse({
    description: '重新入库成功；返回本次入库单和更新后的库存余额',
    schema: {
      type: 'object',
      properties: {
        code: { type: 'number', example: 0 },
        message: { type: 'string', example: 'ok' },
        traceId: { type: 'string', description: '端到端请求流水号' },
        data: {
          type: 'object',
          required: [
            'id',
            'productId',
            'variantId',
            'quantity',
            'action',
            'status',
            'stockQty',
            'availableStockQty',
            'productVersion',
            'stockedAt',
            'operator',
          ],
          properties: {
            id: { type: 'string', format: 'uuid' },
            productId: { type: 'string', format: 'uuid' },
            variantId: { type: 'string', format: 'uuid' },
            quantity: { type: 'integer' },
            action: { type: 'string', enum: ['stock_only', 'stock_and_publish'] },
            status: { type: 'string', enum: ['stocked', 'published'] },
            totalCostPrice: { type: 'string', nullable: true },
            storageLocation: { type: 'string', nullable: true },
            stockQty: { type: 'integer' },
            availableStockQty: { type: 'integer' },
            productVersion: { type: 'integer', description: '操作后的商品版本' },
            stockedAt: { type: 'string', format: 'date-time' },
            operator: { type: 'object' },
          },
        },
      },
    },
  })
  @ApiNotFoundResponse({ description: '商品、SKU、员工或回收类型不存在/不属于当前租户' })
  @ApiConflictResponse({
    description: '40930 幂等键冲突；40931 版本冲突；40932 商品状态不允许；40934 凭证无效',
  })
  createProductRestock(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreateProductRestockDto,
  ): Promise<ProductRestockResponse> {
    return this.core.request(`/products/${id}/restocks`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  /** 查询租户支付与退款回调死信。 */
  @Get('webhook-dead-letters')
  @ApiOperation({ summary: '查询回调死信', description: '查询当前租户支付和退款回调处理失败记录。' })
  @RequireFeature('orders.basic')
  @RequirePermission('webhooks.replay')
  listWebhookDeadLetters(@Req() req: SaasRequest): Promise<WebhookDeadLetterResponse[]> {
    return this.core.request('/webhook-dead-letters', this.context(req));
  }

  /** 人工重放死信；Core 会再次执行租户校验并记录审计。 */
  @Post('webhook-dead-letters/:kind/:id/replay')
  @ApiOperation({ summary: '重放回调死信', description: '人工重新执行指定支付或退款回调死信。' })
  @RequireFeature('orders.basic')
  @RequirePermission('webhooks.replay')
  replayWebhookDeadLetter(
    @Req() req: SaasRequest,
    @Param('kind') kind: WebhookEventKind,
    @Param('id') id: string,
  ): Promise<ReplayWebhookResponse> {
    return this.core.request(`/webhook-dead-letters/${kind}/${id}/replay`, this.context(req), {
      method: 'POST',
    });
  }

  @Post('categories')
  @ApiOperation({ summary: '创建商品分类', description: '创建当前租户商品分类，可指定父分类和排序。' })
  @RequirePermission('products.write')
  category(
    @Req() req: SaasRequest,
    @Body() input: CreateCategoryRequest,
  ): Promise<CategoryResponse> {
    return this.core.request('/categories', this.context(req), { method: 'POST', body: input });
  }

  @Get('categories')
  @ApiOperation({ summary: '查询商品分类', description: '查询当前租户分类目录及关联商品数量。' })
  @RequirePermission('products.read')
  categories(
    @Req() req: SaasRequest,
    @Query() query: CatalogListQuery,
  ): Promise<CategoryResponse[]> {
    const suffix = query.includeDeleted ? '?includeDeleted=true' : '';
    return this.core.request(`/categories${suffix}`, this.context(req));
  }

  @Delete('categories/:id')
  @ApiOperation({ summary: '删除商品分类', description: '软删除未被有效业务数据阻止的商品分类。' })
  @RequirePermission('products.write')
  deleteCategory(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<DeleteCatalogItemResponse> {
    return this.core.request(`/categories/${id}`, this.context(req), { method: 'DELETE' });
  }

  @Post('categories/:id/restore')
  @ApiOperation({ summary: '恢复商品分类', description: '恢复当前租户已软删除的商品分类。' })
  @RequirePermission('products.write')
  restoreCategory(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<RestoreCatalogItemResponse> {
    return this.core.request(`/categories/${id}/restore`, this.context(req), { method: 'POST' });
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: '修改商品分类', description: '使用乐观锁修改分类名称、父级、排序和状态。' })
  @RequirePermission('products.write')
  updateCategory(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateCategoryRequest,
  ): Promise<CategoryResponse> {
    return this.core.request(`/categories/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('brands')
  @ApiOperation({ summary: '创建商品品牌', description: '创建当前租户商品品牌及可选 Logo。' })
  @RequirePermission('products.write')
  brand(@Req() req: SaasRequest, @Body() input: CreateBrandRequest): Promise<BrandResponse> {
    return this.core.request('/brands', this.context(req), { method: 'POST', body: input });
  }

  @Get('brands')
  @ApiOperation({ summary: '查询商品品牌', description: '查询当前租户品牌目录及关联商品数量。' })
  @RequirePermission('products.read')
  brands(@Req() req: SaasRequest, @Query() query: CatalogListQuery): Promise<BrandResponse[]> {
    const suffix = query.includeDeleted ? '?includeDeleted=true' : '';
    return this.core.request(`/brands${suffix}`, this.context(req));
  }

  @Delete('brands/:id')
  @ApiOperation({ summary: '删除商品品牌', description: '软删除指定商品品牌。' })
  @RequirePermission('products.write')
  deleteBrand(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<DeleteCatalogItemResponse> {
    return this.core.request(`/brands/${id}`, this.context(req), { method: 'DELETE' });
  }

  @Post('brands/:id/restore')
  @ApiOperation({ summary: '恢复商品品牌', description: '恢复当前租户已软删除的商品品牌。' })
  @RequirePermission('products.write')
  restoreBrand(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<RestoreCatalogItemResponse> {
    return this.core.request(`/brands/${id}/restore`, this.context(req), { method: 'POST' });
  }

  @Patch('brands/:id')
  @ApiOperation({ summary: '修改商品品牌', description: '使用乐观锁修改品牌名称、Logo 和状态。' })
  @RequirePermission('products.write')
  updateBrand(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateBrandRequest,
  ): Promise<BrandResponse> {
    return this.core.request(`/brands/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('products')
  @ApiOperation({ summary: '创建商品', description: '直接创建商品及一个或多个 SKU；常规入库优先使用首次入库接口。' })
  @RequirePermission('products.write')
  create(@Req() req: SaasRequest, @Body() input: CreateProductRequest): Promise<ProductResponse> {
    return this.core.request('/products', this.context(req), { method: 'POST', body: input });
  }

  @Post('product-drafts')
  @ApiOperation({ summary: '创建商品草稿', description: '创建可恢复编辑的商品草稿，不进入消费者公开列表。' })
  @RequirePermission('products.write')
  createProductDraft(
    @Req() req: SaasRequest,
    @Body() input: CreateProductDraftDto,
  ): Promise<ProductResponse> {
    return this.core.request('/product-drafts', this.context(req), { method: 'POST', body: input });
  }

  @Get('product-drafts')
  @ApiOperation({ summary: '分页查询商品草稿', description: '查询当前租户未删除的商品草稿。' })
  @RequirePermission('products.read')
  listProductDrafts(
    @Req() req: SaasRequest,
    @Query() query: ProductDraftListQueryDto,
  ): Promise<ProductPageResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const suffix = search.size ? `?${search.toString()}` : '';
    return this.core.request(`/product-drafts${suffix}`, this.context(req));
  }

  @Get('product-drafts/:id')
  @ApiOperation({ summary: '查询商品草稿详情', description: '返回指定草稿的商品资料、SKU 和已绑定媒体。' })
  @RequirePermission('products.read')
  @ApiOkResponse(merchantProductResponseOptions)
  getProductDraft(@Req() req: SaasRequest, @Param('id') id: string): Promise<ProductResponse> {
    return this.core.request(`/product-drafts/${id}`, this.context(req));
  }

  @Delete('product-drafts/:id')
  @ApiOperation({ summary: '删除商品草稿', description: '使用乐观锁软删除草稿并解除临时媒体占用。' })
  @RequirePermission('products.write')
  deleteProductDraft(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: DeleteProductDraftDto,
  ): Promise<DeleteProductDraftResponse> {
    return this.core.request(`/product-drafts/${id}`, this.context(req), {
      method: 'DELETE',
      body: input,
    });
  }

  @Post('product-drafts/:id/duplicate')
  @ApiOperation({ summary: '复制商品草稿', description: '复制指定草稿内容并生成新的独立草稿。' })
  @RequirePermission('products.write')
  duplicateProductDraft(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: DuplicateProductDraftDto,
  ): Promise<ProductResponse> {
    return this.core.request(`/product-drafts/${id}/duplicate`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Patch('product-drafts/:id')
  @ApiOperation({ summary: '保存商品草稿', description: '使用乐观锁增量保存草稿业务字段。' })
  @RequirePermission('products.write')
  saveProductDraft(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: SaveProductDraftDto,
  ): Promise<ProductResponse> {
    return this.core.request(`/product-drafts/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Patch('product-drafts/:id/media')
  @ApiOperation({ summary: '绑定草稿媒体', description: '将当前租户已确认媒体绑定到指定商品草稿。' })
  @RequirePermission('products.write')
  bindProductDraftMedia(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: BindProductDraftMediaDto,
  ): Promise<ProductResponse> {
    return this.core.request(`/product-drafts/${id}/media`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Get('product-drafts/:id/publish-validation')
  @ApiOperation({ summary: '校验草稿发布条件', description: '返回草稿发布前缺失字段和媒体校验结果，不修改数据。' })
  @RequirePermission('products.read')
  validateProductDraft(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<ProductPublishValidationResponse> {
    return this.core.request(`/product-drafts/${id}/publish-validation`, this.context(req));
  }

  @Post('product-drafts/:id/publish')
  @ApiOperation({ summary: '发布商品草稿', description: '校验并将草稿原子发布为消费者可见商品。' })
  @RequirePermission('products.write')
  publishProductDraft(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: PublishProductDraftDto,
  ): Promise<PublishProductDraftResponse> {
    return this.core.request(`/product-drafts/${id}/publish`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('products/batch')
  @ApiOperation({ summary: '批量操作商品', description: '批量上架、下架、归档或恢复当前租户商品。' })
  @RequirePermission('products.write')
  batchProducts(
    @Req() req: SaasRequest,
    @Body() input: BatchUpdateProductsRequest,
  ): Promise<BatchUpdateProductsResponse> {
    return this.core.request('/products/batch', this.context(req), { method: 'POST', body: input });
  }

  @Get('products')
  @RequirePermission('products.read')
  @ApiOperation({ summary: '分页查询商家商品', description: '按状态、库存、分类、品牌和关键词查询商家商品读模型。' })
  list(@Req() req: SaasRequest, @Query() query: ProductListQuery): Promise<ProductPageResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) search.set(key, String(value));
    return this.core.request(`/products?${search.toString()}`, this.context(req));
  }

  /** 消费者商品目录；Core 仅返回公开字段白名单。 */
  @Get('public/products')
  @ApiOperation({ summary: '查询当前租户公开商品', description: '兼容接口：只返回当前可信租户内消费者可见的在售商品。' })
  listPublicProducts(
    @Req() req: SaasRequest,
    @Query() query: PublicProductListQuery,
  ): Promise<PublicProductPageResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) search.set(key, String(value));
    }
    return this.core.request(`/public/products?${search.toString()}`, this.context(req));
  }

  @Get('public/products/:id')
  @ApiOperation({ summary: '查询当前租户公开商品详情', description: '兼容接口：返回指定在售商品的消费者字段白名单。' })
  getPublicProduct(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<PublicProductResponse> {
    return this.core.request(`/public/products/${id}`, this.context(req));
  }

  @Get('products/:id')
  @RequirePermission('products.read')
  @ApiOperation({ summary: '查询商家商品详情', description: '返回商品、库存、库位、入库快照和商家可见全部详情媒体。' })
  @ApiOkResponse(merchantProductResponseOptions)
  get(@Req() req: SaasRequest, @Param('id') id: string): Promise<ProductResponse> {
    return this.core.request(`/products/${id}`, this.context(req));
  }

  @Patch('products/:id/appraiser')
  @ApiOperation({ summary: '修改商品鉴定人员', description: '使用商品版本修改首次入库档案中的鉴定人员快照并记录活动。' })
  @RequirePermission('products.write')
  @ApiParam({ name: 'id', type: String, format: 'uuid', description: '商品 ID' })
  @ApiOkResponse(merchantProductResponseOptions)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['appraiserEmployeeId', 'version'],
      properties: {
        appraiserEmployeeId: { type: 'string', format: 'uuid' },
        version: { type: 'integer', minimum: 0 },
      },
    },
  })
  updateProductAppraiser(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateProductAppraiserRequest,
  ): Promise<ProductResponse> {
    return this.core.request(`/products/${id}/appraiser`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('product-reservations')
  @ApiOperation({ summary: '创建人工锁单', description: '创建锁单记录并在同一事务内预留指定 SKU 库存。' })
  @RequirePermission('inventory.write')
  @ApiCreatedResponse(productReservationResponseOptions)
  @ApiNotFoundResponse({ description: '40410 商品不存在；40411 商品规格不存在' })
  @ApiConflictResponse(productReservationConflictOptions)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['idempotencyKey', 'productId', 'variantId', 'quantity'],
      properties: {
        idempotencyKey: { type: 'string', minLength: 8, maxLength: 100 },
        productId: { type: 'string', format: 'uuid' },
        variantId: { type: 'string', format: 'uuid' },
        quantity: { type: 'integer', minimum: 1 },
        expiresAt: { type: 'string', format: 'date-time' },
        customerSnapshot: { type: 'object' },
        reason: { type: 'string', maxLength: 200 },
        depositDeclaredAmount: {
          type: 'string',
          example: '500.00',
          description: '商家登记金额，不代表平台实收',
        },
        depositStatus: { type: 'string', enum: ['paid', 'unpaid'] },
        expectedDealAt: { type: 'string', format: 'date-time' },
        salespersonId: { type: 'string', format: 'uuid' },
        expectedDealAmount: { type: 'string', example: '12800.00' },
        deliveryAddress: { type: 'string', maxLength: 500 },
        receiptMediaIds: {
          type: 'array',
          maxItems: 9,
          items: { type: 'string', format: 'uuid' },
        },
      },
    },
  })
  createProductReservation(
    @Req() req: SaasRequest,
    @Body() input: CreateProductReservationDto,
  ): Promise<ProductReservationResponse> {
    return this.core.request('/product-reservations', this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Get('product-reservations')
  @ApiOperation({ summary: '分页查询锁单记录', description: '按人员、定金状态、商品和时间范围查询锁单，并返回聚合计数。' })
  @RequirePermission('inventory.read')
  @ApiQuery({ name: 'page', required: false, type: Number, minimum: 1, example: 1 })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    type: Number,
    minimum: 1,
    maximum: 100,
    example: 20,
  })
  @ApiQuery({
    name: 'keyword',
    required: false,
    type: String,
    description: '商品名称、编码或锁单号关键词',
  })
  @ApiQuery({ name: 'categoryId', required: false, type: String, format: 'uuid' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'active', 'converted', 'canceled', 'expired'],
  })
  @ApiQuery({
    name: 'lockedBy',
    required: false,
    type: String,
    description: '锁单人员 ID 或姓名关键词',
  })
  @ApiQuery({ name: 'depositStatus', required: false, enum: ['paid', 'unpaid'] })
  @ApiQuery({ name: 'lockedStartAt', required: false, type: String, format: 'date-time' })
  @ApiQuery({ name: 'lockedEndAt', required: false, type: String, format: 'date-time' })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['lockedAt', 'expectedDealAt', 'updatedAt'] })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @ApiOkResponse(productReservationListResponseOptions)
  listProductReservations(
    @Req() req: SaasRequest,
    @Query() query: ProductReservationListQueryDto,
  ): Promise<ProductReservationListResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) search.set(key, String(value));
    return this.core.request(`/product-reservations?${search.toString()}`, this.context(req));
  }

  @Get('product-reservations/:id')
  @ApiOperation({ summary: '查询锁单详情', description: '返回指定锁单的客户、销售、定金、发货资料和凭证。' })
  @RequirePermission('inventory.read')
  @ApiParam({ name: 'id', type: String, format: 'uuid', description: '锁单记录 ID' })
  @ApiOkResponse(productReservationResponseOptions)
  @ApiNotFoundResponse({ description: '40420 锁单记录不存在或不属于当前租户' })
  getProductReservation(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<ProductReservationResponse> {
    return this.core.request(`/product-reservations/${id}`, this.context(req));
  }

  @Patch('product-reservations/:id')
  @ApiOperation({ summary: '修改锁单资料', description: '使用乐观锁修改销售、定金、地址、凭证和备注，不改变锁定数量。' })
  @RequirePermission('inventory.write')
  @ApiParam({ name: 'id', type: String, format: 'uuid', description: '锁单记录 ID' })
  @ApiOkResponse(productReservationResponseOptions)
  @ApiNotFoundResponse({ description: '锁单、销售人员或凭证媒体不存在/不属于当前租户' })
  @ApiConflictResponse(productReservationConflictOptions)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['version'],
      properties: {
        version: { type: 'integer', minimum: 0 },
        salespersonId: { type: 'string', format: 'uuid' },
        depositDeclaredAmount: { type: 'string', example: '500.00' },
        expectedDealAmount: { type: 'string', example: '12800.00' },
        deliveryAddress: { type: 'string', maxLength: 500 },
        receiptMediaIds: {
          type: 'array',
          maxItems: 9,
          items: { type: 'string', format: 'uuid' },
        },
        reason: { type: 'string', maxLength: 200 },
      },
    },
  })
  updateProductReservation(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateProductReservationDto,
  ): Promise<ProductReservationResponse> {
    return this.core.request(`/product-reservations/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('product-reservations/:id/cancel')
  @ApiOperation({ summary: '取消人工锁单', description: '取消有效锁单并在同一事务内释放预留库存。' })
  @RequirePermission('inventory.write')
  @ApiParam({ name: 'id', type: String, format: 'uuid', description: '锁单记录 ID' })
  @ApiOkResponse(productReservationResponseOptions)
  @ApiNotFoundResponse({ description: '40420 锁单记录不存在' })
  @ApiConflictResponse(productReservationConflictOptions)
  @ApiBody({
    schema: {
      type: 'object',
      required: ['version', 'reason'],
      properties: {
        version: { type: 'integer', minimum: 0 },
        reason: { type: 'string', minLength: 1, maxLength: 200 },
      },
    },
  })
  cancelProductReservation(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CancelProductReservationDto,
  ): Promise<ProductReservationResponse> {
    return this.core.request(`/product-reservations/${id}/cancel`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('products/:id/unlist')
  @ApiOperation({ summary: '下架商品', description: '使用乐观锁将当前在售商品下架，并记录生命周期事件。' })
  @RequirePermission('products.write')
  unlistProduct(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ProductLifecycleCommandDto,
  ): Promise<ProductResponse> {
    return this.core.request(`/products/${id}/unlist`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('products/:id/relist')
  @ApiOperation({ summary: '重新上架商品', description: '使用乐观锁将库存充足的已下架商品重新上架。' })
  @RequirePermission('products.write')
  relistProduct(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ProductLifecycleCommandDto,
  ): Promise<ProductResponse> {
    return this.core.request(`/products/${id}/relist`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Get('products/:id/lifecycle-events')
  @ApiOperation({ summary: '查询商品生命周期', description: '查询商品发布、下架、重新上架和售出事件。' })
  @RequirePermission('products.read')
  listProductLifecycleEvents(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<ProductLifecycleEventResponse[]> {
    return this.core.request(`/products/${id}/lifecycle-events`, this.context(req));
  }

  @Get('products/:id/activities')
  @ApiOperation({ summary: '查询商品经营活动', description: '聚合商品、库存和锁单审计，由后端生成可直接展示的中文摘要。' })
  @RequirePermission('products.read')
  @ApiProductActivities()
  listProductActivities(
    @Req() req: SaasRequest,
    @Param('id') id: string,
  ): Promise<ProductActivityResponse[]> {
    return this.core.request(`/products/${id}/activities`, this.context(req));
  }

  @Patch('products/:id')
  @ApiOperation({ summary: '修改商品资料', description: '使用乐观锁修改商品基础资料、价格属性或内部库位。' })
  @RequirePermission('products.write')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['version'],
      properties: {
        version: { type: 'integer', minimum: 0 },
        storageLocation: {
          type: 'string',
          maxLength: 100,
          nullable: true,
          description: '商家内部当前库位；null 表示清空',
          example: 'A-01-03',
        },
      },
    },
  })
  update(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateProductRequest,
  ): Promise<ProductResponse> {
    return this.core.request(`/products/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Post('products/:id/variants')
  @ApiOperation({ summary: '新增商品 SKU', description: '为指定商品新增规格、价格、成本及可选初始库存。' })
  @RequirePermission('products.write')
  addVariant(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreateProductVariantRequest,
  ): Promise<ProductVariantResponse> {
    return this.core.request(`/products/${id}/variants`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Patch('variants/:id')
  @ApiOperation({ summary: '修改商品 SKU', description: '使用乐观锁修改 SKU 规格、价格、成本或重量。' })
  @RequirePermission('products.write')
  updateVariant(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateProductVariantRequest,
  ): Promise<ProductVariantResponse> {
    return this.core.request(`/variants/${id}`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Delete('variants/:id')
  @ApiOperation({ summary: '删除商品 SKU', description: '删除没有库存和业务占用的商品 SKU。' })
  @RequirePermission('products.write')
  deleteVariant(@Req() req: SaasRequest, @Param('id') id: string): Promise<{ deleted: true }> {
    return this.core.request(`/variants/${id}`, this.context(req), { method: 'DELETE' });
  }

  @Post('products/:id/images')
  @ApiOperation({ summary: '新增商品图片', description: '为指定商品新增一张图片记录。' })
  @RequirePermission('products.write')
  addProductImage(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreateProductImageRequest,
  ): Promise<ProductImageResponse> {
    return this.core.request(`/products/${id}/images`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Patch('products/:id/images/sort')
  @ApiOperation({ summary: '调整商品图片顺序', description: '批量调整商品图片顺序并指定主图。' })
  @RequirePermission('products.write')
  sortProductImages(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: SortProductImagesRequest,
  ): Promise<{ sorted: true }> {
    return this.core.request(`/products/${id}/images/sort`, this.context(req), {
      method: 'PATCH',
      body: input,
    });
  }

  @Delete('products/:productId/images/:imageId')
  @ApiOperation({ summary: '删除商品图片', description: '软删除指定商品图片并校验商品归属。' })
  @RequirePermission('products.write')
  deleteProductImage(
    @Req() req: SaasRequest,
    @Param('productId') productId: string,
    @Param('imageId') imageId: string,
  ): Promise<{ deleted: true }> {
    return this.core.request(`/products/${productId}/images/${imageId}`, this.context(req), {
      method: 'DELETE',
    });
  }

  @Get('inventory/:variantId')
  @ApiOperation({ summary: '查询 SKU 库存余额', description: '返回在库、已锁和可用库存余额。' })
  @RequirePermission('inventory.read')
  inventory(
    @Req() req: SaasRequest,
    @Param('variantId') variantId: string,
  ): Promise<InventoryBalanceResponse> {
    return this.core.request(`/inventory/${variantId}`, this.context(req));
  }

  @Post('inventory/:operation')
  @ApiOperation({ summary: '执行库存命令', description: '执行入库、调整、锁定、解锁、出库或退款库存流水。' })
  @RequirePermission('inventory.write')
  inventoryCommand(
    @Req() req: SaasRequest,
    @Param('operation') operation: InventoryOperation,
    @Body() input: InventoryCommandRequest,
  ): Promise<InventoryTransactionResponse> {
    return this.core.request(`/inventory/${operation}`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('orders')
  @ApiOperation({ summary: '创建订单', description: '幂等创建订单并冻结订单明细价格快照。' })
  @RequireFeature('orders.basic')
  @RequirePermission('orders.write')
  createOrder(@Req() req: SaasRequest, @Body() input: CreateOrderRequest): Promise<OrderResponse> {
    return this.core.request('/orders', this.context(req), { method: 'POST', body: input });
  }

  @Get('orders')
  @ApiOperation({ summary: '分页查询订单', description: '按状态和时间查询当前租户订单。' })
  @RequireFeature('orders.basic')
  @RequirePermission('orders.read')
  listOrders(@Req() req: SaasRequest, @Query() query: OrderListQuery): Promise<OrderPageResponse> {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) search.set(key, String(value));
    return this.core.request(`/orders?${search.toString()}`, this.context(req));
  }

  @Get('orders/:id')
  @ApiOperation({ summary: '查询订单详情', description: '返回订单、明细、支付、物流和退款关联数据。' })
  @RequireFeature('orders.basic')
  @RequirePermission('orders.read')
  getOrder(@Req() req: SaasRequest, @Param('id') id: string): Promise<OrderResponse> {
    return this.core.request(`/orders/${id}`, this.context(req));
  }

  @Post('orders/:id/cancel')
  @ApiOperation({ summary: '取消订单', description: '取消符合状态条件的订单并释放相关库存。' })
  @RequireFeature('orders.basic')
  @RequirePermission('orders.write')
  cancelOrder(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CancelOrderRequest,
  ): Promise<OrderResponse> {
    return this.core.request(`/orders/${id}/cancel`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  /** 创建订单物流单；Gateway 负责套餐、权限、配额和用量管道。 */
  @Post('orders/:id/shipments')
  @ApiOperation({ summary: '创建订单发货记录', description: '为已支付订单登记承运商、运单号和发货明细。' })
  @RequireFeature('orders.basic')
  @RequirePermission('shipments.write')
  createShipment(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreateShipmentRequest,
  ): Promise<ShipmentResponse> {
    return this.core.request(`/orders/${id}/shipments`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  /** 查询订单物流单。 */
  @Get('orders/:id/shipments')
  @ApiOperation({ summary: '查询订单物流', description: '返回指定订单的全部发货和物流记录。' })
  @RequireFeature('orders.basic')
  @RequirePermission('shipments.read')
  listShipments(@Req() req: SaasRequest, @Param('id') id: string): Promise<ShipmentResponse[]> {
    return this.core.request(`/orders/${id}/shipments`, this.context(req));
  }

  /** 提交退款申请。 */
  @Post('orders/:id/refunds')
  @ApiOperation({ summary: '创建退款申请', description: '针对指定订单创建退款申请及退款明细。' })
  @RequireFeature('orders.basic')
  @RequirePermission('refunds.write')
  createRefund(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreateRefundRequest,
  ): Promise<RefundResponse> {
    return this.core.request(`/orders/${id}/refunds`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  /** 查询退款申请。 */
  @Get('orders/:id/refunds')
  @ApiOperation({ summary: '查询订单退款', description: '返回指定订单的全部退款记录。' })
  @RequireFeature('orders.basic')
  @RequirePermission('refunds.read')
  listRefunds(@Req() req: SaasRequest, @Param('id') id: string): Promise<RefundResponse[]> {
    return this.core.request(`/orders/${id}/refunds`, this.context(req));
  }

  /** 审核退款申请。 */
  @Post('refunds/:id/review')
  @ApiOperation({ summary: '审核退款', description: '批准或拒绝待审核退款申请。' })
  @RequireFeature('orders.basic')
  @RequirePermission('refunds.review')
  reviewRefund(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ReviewRefundRequest,
  ): Promise<RefundResponse> {
    return this.core.request(`/refunds/${id}/review`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  /** 通过原支付渠道执行审核通过的退款。 */
  @Post('refunds/:id/execute')
  @ApiOperation({ summary: '执行退款', description: '向支付渠道发起已批准退款。' })
  @RequireFeature('orders.basic')
  @RequirePermission('refunds.execute')
  executeRefund(@Req() req: SaasRequest, @Param('id') id: string): Promise<RefundResponse> {
    return this.core.request(`/refunds/${id}/execute`, this.context(req), { method: 'POST' });
  }

  /** 管理端模拟渠道确认；生产渠道回调需先经过专用验签入口。 */
  @Post('refunds/:id/confirm')
  @ApiOperation({ summary: '确认退款结果', description: '人工确认退款成功或失败结果并推进退款状态。' })
  @RequireFeature('orders.basic')
  @RequirePermission('refunds.confirm')
  confirmRefund(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ConfirmRefundRequest,
  ): Promise<RefundResponse> {
    return this.core.request(`/refunds/${id}/confirm`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('orders/expire')
  @ApiOperation({ summary: '处理过期订单', description: '批量关闭超过支付期限的待支付订单。' })
  @RequireFeature('orders.basic')
  @RequirePermission('orders.write')
  expireOrders(
    @Req() req: SaasRequest,
    @Body() input: ExpireOrdersRequest,
  ): Promise<ExpireOrdersResponse> {
    return this.core.request('/orders/expire', this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('payments')
  @ApiOperation({ summary: '创建支付记录', description: '为订单幂等创建指定渠道的支付记录。' })
  @RequireFeature('orders.basic')
  @RequirePermission('payments.write')
  createPayment(
    @Req() req: SaasRequest,
    @Body() input: CreatePaymentRequest,
  ): Promise<PaymentResponse> {
    return this.core.request('/payments', this.context(req), { method: 'POST', body: input });
  }

  @Get('payments/:id')
  @ApiOperation({ summary: '查询支付详情', description: '返回指定支付记录及渠道状态。' })
  @RequireFeature('orders.basic')
  @RequirePermission('payments.read')
  getPayment(@Req() req: SaasRequest, @Param('id') id: string): Promise<PaymentResponse> {
    return this.core.request(`/payments/${id}`, this.context(req));
  }

  @Post('payments/:id/checkout')
  @ApiOperation({ summary: '创建支付参数', description: '向支付渠道创建支付并返回客户端拉起支付所需参数。' })
  @RequireFeature('orders.basic')
  @RequirePermission('payments.write')
  createPaymentCheckout(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: CreatePaymentCheckoutRequest,
  ): Promise<PaymentCheckoutResponse> {
    return this.core.request(`/payments/${id}/checkout`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  @Post('payments/:id/confirm')
  @ApiOperation({ summary: '确认支付结果', description: '人工确认模拟或线下支付结果；正式渠道通常由回调推进。' })
  @RequireFeature('orders.basic')
  @RequirePermission('payments.write')
  confirmPayment(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ConfirmPaymentRequest,
  ): Promise<PaymentResponse> {
    return this.core.request(`/payments/${id}/confirm`, this.context(req), {
      method: 'POST',
      body: input,
    });
  }

  private context(req: SaasRequest): { tenantId: string; actorId: string; requestId: string } {
    if (!req.tenantId || !req.actor) throw new Error('Gateway request context is missing');
    const requestId = req.requestId ?? req.header('x-request-id') ?? crypto.randomUUID();
    req.requestId = requestId;
    return { tenantId: req.tenantId, actorId: req.actor.id, requestId };
  }
}

function brandQueryString(query: BrandDirectoryQueryDto): string {
  const parameters = new URLSearchParams();
  if (query.categoryId) parameters.set('categoryId', query.categoryId);
  if (query.keyword?.trim()) parameters.set('keyword', query.keyword.trim());
  const value = parameters.toString();
  return value ? `?${value}` : '';
}
