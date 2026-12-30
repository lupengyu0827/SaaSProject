import type { VisitRequest, ClaimOfferRequest, VisitResponse } from '@saas/contracts';
import type {
  OrderResponse,
  CouponCheckout,
  StoreCampaign,
  CampaignReport,
  Offer,
} from '@saas/contracts';
import type { MerchantOverview, MerchantStore, StaffMember } from '@saas/contracts';
import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Post,
  Put,
  Param,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  CreatePurchaseIntentResponse,
  PurchaseIntentListResponse,
  PurchaseIntentResponse,
  StoreContactProfileResponse,
  CustomerPurchaseIntentListResponse,
  ConfirmPrivateSaleResponse,
  PrivateSaleReceiptListResponse,
} from '@saas/contracts';

import { CoreProxyService } from '../infrastructure/core-proxy.service.js';
import { RequireFeature, RequirePermission } from '../pipeline/pipeline.metadata.js';
import type { SaasRequest } from '../pipeline/request-context.js';
import {
  CreatePurchaseIntentDto,
  PurchaseIntentListQueryDto,
  UpdatePurchaseIntentStatusDto,
  UpdateStoreContactProfileDto,
  ConfirmPrivateSaleDto,
  PosDto,
  StoreDto,
  StaffDto,
} from '../http/dto/purchase-intent.dto.js';

@Controller('miniapp/purchase-intents')
@ApiTags('消费者购买意向')
@RequireFeature('products.basic')
export class MiniappPurchaseIntentController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Post('visits')
  visit(@Req() req: SaasRequest, @Body() input: VisitRequest): Promise<VisitResponse> {
    return this.core.request('/visits', customerContext(req), { method: 'POST', body: input });
  }
  @Get('coupons')
  @RequireFeature('orders.basic')
  wallet(@Req() req: SaasRequest): Promise<Offer[]> {
    return this.core.request('/coupons', customerContext(req));
  }
  @Post('coupons')
  @RequireFeature('orders.basic')
  claim(@Req() req: SaasRequest, @Body() input: ClaimOfferRequest): Promise<Offer[]> {
    return this.core.request('/coupons', customerContext(req), { method: 'POST', body: input });
  }
  @Get('checkout') @RequireFeature('orders.basic') mine(
    @Req() req: SaasRequest,
  ): Promise<OrderResponse[]> {
    return this.core.request('/checkout', customerContext(req));
  }
  @Post('checkout')
  @RequireFeature('orders.basic')
  checkout(@Req() req: SaasRequest, @Body() input: CouponCheckout): Promise<OrderResponse> {
    return this.core.request('/checkout', customerContext(req), { method: 'POST', body: input });
  }
  @Post()
  @ApiOperation({
    summary: '创建联系购买意向',
    description: '从实时校验后的选中购物车创建；不锁库存、不创建支付订单。',
  })
  create(
    @Req() req: SaasRequest,
    @Body() input: CreatePurchaseIntentDto,
  ): Promise<CreatePurchaseIntentResponse> {
    return this.core.request('/purchase-intents', customerContext(req), {
      method: 'POST',
      body: input,
    });
  }

  @Get()
  @ApiOperation({
    summary: '查询本人购买意向',
    description: '只返回当前消费者在可信租户内的意向与成交/关闭状态。',
  })
  listMine(@Req() req: SaasRequest): Promise<CustomerPurchaseIntentListResponse> {
    return this.core.request('/purchase-intents/customer', customerContext(req));
  }
}

@Controller('commerce')
@ApiTags('购买意向与门店联系资料')
@RequireFeature('products.basic')
export class MerchantPurchaseIntentController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Get('campaign')
  @RequirePermission('tenant.settings')
  campaign(@Req() req: SaasRequest): Promise<CampaignReport> {
    return this.core.request('/campaign', merchantContext(req));
  }
  @Put('campaign')
  @RequirePermission('tenant.settings')
  publish(@Req() req: SaasRequest, @Body() input: StoreCampaign): Promise<CampaignReport> {
    return this.core.request('/campaign', merchantContext(req), { method: 'PUT', body: input });
  }
  @Get('store-contact')
  @RequirePermission('tenant.settings')
  getContact(@Req() req: SaasRequest): Promise<StoreContactProfileResponse | null> {
    return this.core.request('/store-contact', merchantContext(req));
  }

  @Put('store-contact')
  @RequirePermission('tenant.settings')
  saveContact(
    @Req() req: SaasRequest,
    @Body() input: UpdateStoreContactProfileDto,
  ): Promise<StoreContactProfileResponse> {
    return this.core.request('/store-contact', merchantContext(req), {
      method: 'PUT',
      body: input,
    });
  }

  @Get('purchase-intents')
  @RequirePermission('products.read')
  list(
    @Req() req: SaasRequest,
    @Query() query: PurchaseIntentListQueryDto,
  ): Promise<PurchaseIntentListResponse> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    const suffix = params.size ? `?${params.toString()}` : '';
    return this.core.request(`/purchase-intents${suffix}`, merchantContext(req));
  }

  @Patch('purchase-intents/:id/status')
  @RequirePermission('products.write')
  updateStatus(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdatePurchaseIntentStatusDto,
  ): Promise<PurchaseIntentResponse> {
    return this.core.request(
      `/purchase-intents/${encodeURIComponent(id)}/status`,
      merchantContext(req),
      { method: 'PATCH', body: input },
    );
  }

  @Post('purchase-intents/:id/confirm-sale')
  @RequirePermission('products.write')
  @ApiOperation({
    summary: '确认私域成交',
    description: '原子完成意向成交、锁单转换、库存出库、商品已售、其他意向关闭和销售单据。',
  })
  confirmSale(
    @Req() req: SaasRequest,
    @Param('id') id: string,
    @Body() input: ConfirmPrivateSaleDto,
  ): Promise<ConfirmPrivateSaleResponse> {
    return this.core.request(
      `/purchase-intents/${encodeURIComponent(id)}/confirm-sale`,
      merchantContext(req),
      { method: 'POST', body: input },
    );
  }

  @Get('merchant-overview')
  @RequirePermission('products.read')
  overview(@Req() req: SaasRequest): Promise<MerchantOverview> {
    return this.core.request(`/merchant-overview`, merchantContext(req), { method: 'GET' });
  }
  @Get('store-settings')
  @RequirePermission('tenant.settings')
  store(@Req() req: SaasRequest): Promise<MerchantStore> {
    return this.core.request(`/store-settings`, merchantContext(req), { method: 'GET' });
  }
  @Put('store-settings')
  @RequirePermission('tenant.settings')
  saveStore(@Req() req: SaasRequest, @Body() input: StoreDto): Promise<MerchantStore> {
    return this.core.request(`/store-settings`, merchantContext(req), {
      method: 'PUT',
      body: input,
    });
  }
  @Get('staff')
  @RequirePermission('rbac.manage')
  staff(@Req() req: SaasRequest): Promise<StaffMember[]> {
    return this.core.request(`/staff`, merchantContext(req), { method: 'GET' });
  }
  @Post('staff')
  @RequirePermission('rbac.manage')
  addStaff(@Req() req: SaasRequest, @Body() input: StaffDto): Promise<StaffMember[]> {
    return this.core.request(`/staff`, merchantContext(req), { method: 'POST', body: input });
  }
  @Post('staff/:id/disable')
  @RequirePermission('rbac.manage')
  disableStaff(@Req() req: SaasRequest, @Param('id') id: string): Promise<StaffMember[]> {
    return this.core.request(`/staff/${encodeURIComponent(id)}/disable`, merchantContext(req), {
      method: 'POST',
    });
  }
  @Post('private-sales')
  @RequirePermission('products.write')
  @ApiOperation({ summary: '登记线下销售' })
  pos(@Req() req: SaasRequest, @Body() input: PosDto): Promise<ConfirmPrivateSaleResponse> {
    return this.core.request('/private-sales', merchantContext(req), {
      method: 'POST',
      body: input,
    });
  }

  @Get('private-sales')
  @RequirePermission('products.read')
  listPrivateSales(
    @Req() req: SaasRequest,
    @Query('page') page?: string,
  ): Promise<PrivateSaleReceiptListResponse> {
    return this.core.request(
      `/private-sales?page=${Number(page) || 1}&pageSize=100`,
      merchantContext(req),
    );
  }
}

interface CoreContext {
  tenantId: string;
  actorId: string;
  requestId: string;
}

function customerContext(req: SaasRequest): CoreContext {
  if (!req.tenantId || !req.actor || req.actor.type !== 'customer')
    throw new UnauthorizedException('Customer authentication context is unavailable');
  return {
    tenantId: req.tenantId,
    actorId: req.actor.id,
    requestId: req.requestId ?? 'gateway-intent',
  };
}

function merchantContext(req: SaasRequest): CoreContext {
  if (!req.tenantId || !req.actor || req.actor.type === 'customer')
    throw new UnauthorizedException('Merchant authentication context is unavailable');
  return {
    tenantId: req.tenantId,
    actorId: req.actor.id,
    requestId: req.requestId ?? 'gateway-intent',
  };
}
