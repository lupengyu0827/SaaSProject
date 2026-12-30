import type { PosSaleRequest } from '@saas/contracts';
import { POS_METHODS } from '@saas/contracts';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PrivateSaleErrorCode,
  type ConfirmPrivateSaleRequest,
  type ConfirmPrivateSaleResponse,
  type PrivateSaleReceiptListQuery,
  type PrivateSaleReceiptListResponse,
} from '@saas/contracts';

import {
  PRIVATE_SALE_REPOSITORY,
  type PrivateSaleRepository,
} from '../domain/ports/private-sale.repository.port.js';

@Injectable()
export class PrivateSaleService {
  constructor(
    @Inject(PRIVATE_SALE_REPOSITORY) private readonly repository: PrivateSaleRepository,
  ) {}

  async confirm(
    tenantId: string,
    actorId: string,
    intentId: string | null,
    input: ConfirmPrivateSaleRequest | PosSaleRequest,
  ): Promise<ConfirmPrivateSaleResponse> {
    if (
      input.declarationAcknowledged !== true ||
      !input.idempotencyKey?.trim() ||
      ('variantId' in input
        ? typeof input.amount !== 'string' ||
          !input.variantId ||
          !POS_METHODS.includes(input.paymentMethod) ||
          !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(input.amount) ||
          Number(input.amount) <= 0 ||
          (input.phone && !/^1\d{10}$/.test(input.phone))
        : !intentId)
    )
      throw new BadRequestException('请核对商品、金额、手机及线下收款声明');
    const result = await this.repository.confirm(tenantId, actorId, intentId, input);
    if (typeof result !== 'string') return result;
    if (result === 'intent_not_found') {
      throw new NotFoundException({
        code: PrivateSaleErrorCode.INTENT_NOT_FOUND,
        message: '购买意向不存在',
      });
    }
    const mapping = {
      intent_not_active: [PrivateSaleErrorCode.INTENT_NOT_ACTIVE, '该购买意向已关闭或不可成交'],
      product_sold: [PrivateSaleErrorCode.PRODUCT_ALREADY_SOLD, '该商品已经成交，不能重复确认'],
      insufficient_stock: [PrivateSaleErrorCode.INSUFFICIENT_STOCK, '商品库存不足，无法确认成交'],
      idempotency_conflict: [
        PrivateSaleErrorCode.IDEMPOTENCY_CONFLICT,
        '幂等键已被其他成交请求使用',
      ],
    } as const;
    const [code, message] = mapping[result];
    throw new ConflictException({ code, message });
  }

  list(
    tenantId: string,
    query: PrivateSaleReceiptListQuery,
  ): Promise<PrivateSaleReceiptListResponse> {
    return this.repository.list(tenantId, query);
  }
}
