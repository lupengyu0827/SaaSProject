import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  PurchaseIntentErrorCode,
  type CreatePurchaseIntentRequest,
  type CreatePurchaseIntentResponse,
  type PurchaseIntentListQuery,
  type PurchaseIntentListResponse,
  type PurchaseIntentResponse,
  type StoreContactProfileResponse,
  type UpdatePurchaseIntentStatusRequest,
  type UpdateStoreContactProfileRequest,
  type CustomerPurchaseIntentListResponse,
} from '@saas/contracts';

import {
  PURCHASE_INTENT_REPOSITORY,
  type PurchaseIntentRepository,
} from '../domain/ports/purchase-intent.repository.port.js';

export const PRIVATE_TRADE_RISK_NOTICE = '平台不代收款，交易价格、付款、交付与售后条件请由双方自行确认。';

@Injectable()
export class PurchaseIntentService {
  constructor(
    @Inject(PURCHASE_INTENT_REPOSITORY)
    private readonly repository: PurchaseIntentRepository,
  ) {}

  async getContact(tenantId: string): Promise<StoreContactProfileResponse | null> {
    return this.repository.getContact(tenantId);
  }

  async saveContact(
    tenantId: string,
    actorId: string,
    input: UpdateStoreContactProfileRequest,
  ): Promise<StoreContactProfileResponse> {
    const saved = await this.repository.saveContact(tenantId, actorId, input);
    if (!saved) {
      throw new ConflictException({
        code: PurchaseIntentErrorCode.CONTACT_MEDIA_INVALID,
        message: '二维码素材不存在、不是店铺素材或不属于当前店铺',
      });
    }
    return saved;
  }

  async create(
    tenantId: string,
    customerId: string,
    input: CreatePurchaseIntentRequest,
  ): Promise<CreatePurchaseIntentResponse> {
    const contact = await this.repository.getContact(tenantId);
    if (!contact?.enabled || !contact.wechatId || !contact.qrMediaAssetId) {
      throw new ConflictException({
        code: PurchaseIntentErrorCode.CONTACT_NOT_CONFIGURED,
        message: '店铺尚未配置官方微信，请联系商家后重试',
      });
    }
    const result = await this.repository.createFromSelectedCart({
      tenantId,
      customerId,
      idempotencyKey: input.idempotencyKey,
      source: input.source,
      now: new Date(),
    });
    if (!result.intents.length && !result.invalidProductNames.length) {
      throw new ConflictException({
        code: PurchaseIntentErrorCode.NO_VALID_SELECTION,
        message: '请先选择需要联系购买的藏品',
      });
    }
    if (result.invalidProductNames.length) {
      throw new ConflictException({
        code: PurchaseIntentErrorCode.PRODUCT_NOT_AVAILABLE,
        message: `以下藏品当前不可联系购买：${result.invalidProductNames.join('、')}`,
      });
    }
    return {
      intents: result.intents,
      contact,
      consultationSummary: result.intents
        .map((item) => `${item.productName}（${item.productCode}，展示价 ¥${item.displayPrice}）`)
        .join('\n'),
      riskNotice: PRIVATE_TRADE_RISK_NOTICE,
      reused: result.reused,
    };
  }

  list(tenantId: string, query: PurchaseIntentListQuery): Promise<PurchaseIntentListResponse> {
    return this.repository.list(tenantId, query);
  }

  async listForCustomer(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerPurchaseIntentListResponse> {
    return { list: await this.repository.listForCustomer(tenantId, customerId) };
  }

  async updateStatus(
    tenantId: string,
    actorId: string,
    id: string,
    input: UpdatePurchaseIntentStatusRequest,
  ): Promise<PurchaseIntentResponse> {
    const result = await this.repository.updateStatus(tenantId, actorId, id, input.status, input.reason);
    if (result === 'invalid_transition') {
      throw new ConflictException({
        code: PurchaseIntentErrorCode.INVALID_STATUS_TRANSITION,
        message: '当前意向状态不允许此操作',
      });
    }
    if (!result) {
      throw new NotFoundException({ code: PurchaseIntentErrorCode.NOT_FOUND, message: '购买意向不存在' });
    }
    return result;
  }
}
