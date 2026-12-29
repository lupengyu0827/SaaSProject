import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  CartErrorCode,
  type AddCartItemRequest,
  type CartItemResponse,
  type CartResponse,
  type RecalculateCartResponse,
  type RemoveCartItemResponse,
  type UpdateCartItemRequest,
  type UpdateCartSelectionRequest,
} from '@saas/contracts';

import {
  CART_REPOSITORY,
  type CartItemRecord,
  type CartRepository,
} from '../domain/ports/cart.repository.port.js';

@Injectable()
export class CartService {
  constructor(@Inject(CART_REPOSITORY) private readonly repository: CartRepository) {}

  async get(tenantId: string, customerId: string): Promise<CartResponse> {
    return response(await this.repository.list(tenantId, customerId));
  }

  async add(
    tenantId: string,
    customerId: string,
    input: AddCartItemRequest,
  ): Promise<CartResponse> {
    if (input.quantity !== 1) throw invalidQuantity();
    const variant = await this.repository.findPurchasableVariant(tenantId, input.variantId);
    if (!variant || variant.availability !== 'available') {
      throw new ConflictException({
        code: CartErrorCode.PRODUCT_NOT_AVAILABLE,
        message: '该藏品当前不可加入购物车',
      });
    }
    await this.repository.upsert(tenantId, customerId, variant);
    return this.get(tenantId, customerId);
  }

  async update(
    tenantId: string,
    customerId: string,
    itemId: string,
    input: UpdateCartItemRequest,
  ): Promise<CartResponse> {
    if (input.quantity !== undefined && input.quantity !== 1) throw invalidQuantity();
    const changed = await this.repository.updateItem(tenantId, customerId, itemId, input.selected);
    if (!changed) {
      throw new NotFoundException({ code: CartErrorCode.ITEM_NOT_FOUND, message: '购物车条目不存在' });
    }
    return this.get(tenantId, customerId);
  }

  async select(
    tenantId: string,
    customerId: string,
    input: UpdateCartSelectionRequest,
  ): Promise<CartResponse> {
    await this.repository.replaceSelection(tenantId, customerId, [...new Set(input.selectedItemIds)]);
    return this.get(tenantId, customerId);
  }

  async remove(
    tenantId: string,
    customerId: string,
    itemId: string,
  ): Promise<RemoveCartItemResponse> {
    return { removed: await this.repository.remove(tenantId, customerId, itemId) };
  }

  async recalculate(tenantId: string, customerId: string): Promise<RecalculateCartResponse> {
    const current = response(await this.repository.list(tenantId, customerId));
    if (current.summary.selectedCount === 0) {
      throw new ConflictException({
        code: CartErrorCode.NO_VALID_SELECTION,
        message: '请先选择需要联系购买的藏品',
      });
    }
    await this.repository.refreshPriceSnapshots(tenantId, customerId);
    return {
      ...current,
      canProceed: current.summary.invalidSelectedCount === 0,
      recalculatedAt: new Date().toISOString(),
    };
  }
}

function response(records: CartItemRecord[]): CartResponse {
  const items = records.map(toItem);
  const selected = items.filter((item) => item.selected);
  return {
    items,
    summary: {
      selectedCount: selected.length,
      selectedTotal: moneyTotal(selected.map((item) => item.lineTotal)),
      allSelected: items.length > 0 && selected.length === items.length,
      invalidSelectedCount: selected.filter((item) => item.availability !== 'available').length,
    },
  };
}

function toItem(record: CartItemRecord): CartItemResponse {
  return {
    id: record.id,
    productId: record.productId,
    variantId: record.variantId,
    productName: record.productName,
    seriesLabel: record.seriesLabel,
    specsText: record.specsText,
    imageUrl: record.imageUrl,
    unitPrice: record.unitPrice,
    originalPrice: record.originalPrice,
    quantity: 1,
    selected: record.selected,
    lineTotal: record.unitPrice,
    availability: record.availability,
    priceChanged: record.unitPrice !== record.unitPriceSnapshot,
    addedAt: record.addedAt.toISOString(),
  };
}

function moneyTotal(values: string[]): string {
  const cents = values.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0);
  return (cents / 100).toFixed(2);
}

function invalidQuantity(): ConflictException {
  return new ConflictException({
    code: CartErrorCode.INVALID_QUANTITY,
    message: '孤品购物车数量只能为 1',
  });
}
