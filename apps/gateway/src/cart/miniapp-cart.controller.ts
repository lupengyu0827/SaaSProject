import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  CartResponse,
  RecalculateCartResponse,
  RemoveCartItemResponse,
} from '@saas/contracts';

import { CoreProxyService } from '../infrastructure/core-proxy.service.js';
import { RequireFeature } from '../pipeline/pipeline.metadata.js';
import type { SaasRequest } from '../pipeline/request-context.js';
import { AddCartItemDto, UpdateCartItemDto, UpdateCartSelectionDto } from '../http/dto/cart.dto.js';

@Controller('miniapp/cart')
@ApiTags('消费者购物车')
@RequireFeature('products.basic')
export class MiniappCartController {
  constructor(@Inject(CoreProxyService) private readonly core: CoreProxyService) {}

  @Get()
  @ApiOperation({ summary: '查询当前消费者购物车', description: '按可信消费者 Token 与租户上下文读取。' })
  get(@Req() request: SaasRequest): Promise<CartResponse> {
    return this.core.request('/cart', customerContext(request));
  }

  @Post('items')
  @ApiOperation({ summary: '加入购物车', description: '重复加购同一规格合并为一条，孤品数量固定为 1。' })
  add(@Req() request: SaasRequest, @Body() input: AddCartItemDto): Promise<CartResponse> {
    return this.core.request('/cart/items', customerContext(request), { method: 'POST', body: input });
  }

  @Put('items/:id')
  @ApiOperation({ summary: '更新购物车条目', description: '更新选中态；数量只允许为 1。' })
  update(
    @Req() request: SaasRequest,
    @Param('id') id: string,
    @Body() input: UpdateCartItemDto,
  ): Promise<CartResponse> {
    return this.core.request(`/cart/items/${encodeURIComponent(id)}`, customerContext(request), {
      method: 'PUT',
      body: input,
    });
  }

  @Delete('items/:id')
  @ApiOperation({ summary: '删除购物车条目', description: '按当前消费者边界幂等删除。' })
  remove(
    @Req() request: SaasRequest,
    @Param('id') id: string,
  ): Promise<RemoveCartItemResponse> {
    return this.core.request(`/cart/items/${encodeURIComponent(id)}`, customerContext(request), {
      method: 'DELETE',
    });
  }

  @Put('selection')
  @ApiOperation({ summary: '批量更新购物车选中态', description: '请求数组表示当前购物车的完整选中集合。' })
  select(
    @Req() request: SaasRequest,
    @Body() input: UpdateCartSelectionDto,
  ): Promise<CartResponse> {
    return this.core.request('/cart/selection', customerContext(request), {
      method: 'PUT',
      body: input,
    });
  }

  @Post('recalculate')
  @ApiOperation({ summary: '联系购买前重算购物车', description: '实时校验商品状态、价格与库存，不锁库存、不创建订单。' })
  recalculate(@Req() request: SaasRequest): Promise<RecalculateCartResponse> {
    return this.core.request('/cart/recalculate', customerContext(request), { method: 'POST' });
  }
}

function customerContext(request: SaasRequest): {
  tenantId: string;
  actorId: string;
  requestId: string;
} {
  if (!request.tenantId || !request.actor || request.actor.type !== 'customer') {
    throw new UnauthorizedException('Customer authentication context is unavailable');
  }
  return {
    tenantId: request.tenantId,
    actorId: request.actor.id,
    requestId: request.requestId ?? 'gateway-cart',
  };
}
