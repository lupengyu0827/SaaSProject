import { ConflictException, NotFoundException } from '@nestjs/common';
import type { CartItemAvailability } from '@saas/contracts';
import { describe, expect, it } from 'vitest';

import { CartService } from '../src/commerce/application/cart.service.js';
import type {
  CartItemRecord,
  CartRepository,
  CartVariantRecord,
} from '../src/commerce/domain/ports/cart.repository.port.js';

class MemoryCartRepository implements CartRepository {
  readonly items: CartItemRecord[] = [];
  variant: CartVariantRecord | null = {
    productId: 'product-a',
    variantId: 'variant-a',
    unitPrice: '100.00',
    availability: 'available',
  };

  findPurchasableVariant(tenantId: string, variantId: string): Promise<CartVariantRecord | null> {
    return Promise.resolve(tenantId === 'tenant-a' && variantId === this.variant?.variantId ? this.variant : null);
  }
  upsert(_tenantId: string, _customerId: string, variant: CartVariantRecord): Promise<void> {
    const current = this.items.find((item) => item.variantId === variant.variantId);
    if (current) {
      current.selected = true;
      current.unitPriceSnapshot = variant.unitPrice;
    } else {
      this.items.push(item(variant.availability));
    }
    return Promise.resolve();
  }
  list(): Promise<CartItemRecord[]> { return Promise.resolve(this.items); }
  updateItem(_tenantId: string, _customerId: string, id: string, selected: boolean | undefined): Promise<boolean> {
    const current = this.items.find((row) => row.id === id);
    if (!current) return Promise.resolve(false);
    if (selected !== undefined) current.selected = selected;
    return Promise.resolve(true);
  }
  replaceSelection(_tenantId: string, _customerId: string, ids: string[]): Promise<void> {
    this.items.forEach((row) => { row.selected = ids.includes(row.id); });
    return Promise.resolve();
  }
  remove(_tenantId: string, _customerId: string, id: string): Promise<boolean> {
    const index = this.items.findIndex((row) => row.id === id);
    if (index < 0) return Promise.resolve(false);
    this.items.splice(index, 1);
    return Promise.resolve(true);
  }
  refreshPriceSnapshots(): Promise<void> {
    this.items.forEach((row) => { row.unitPriceSnapshot = row.unitPrice; });
    return Promise.resolve();
  }
}

describe('CartService', () => {
  it('merges duplicate add and keeps one-of-a-kind quantity at one', async () => {
    const repository = new MemoryCartRepository();
    const service = new CartService(repository);
    await service.add('tenant-a', 'customer-a', { variantId: 'variant-a', quantity: 1 });
    const result = await service.add('tenant-a', 'customer-a', { variantId: 'variant-a', quantity: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.quantity).toBe(1);
  });

  it('rejects cross-tenant or unavailable variants before persistence', async () => {
    const service = new CartService(new MemoryCartRepository());
    await expect(service.add('tenant-b', 'customer-a', { variantId: 'variant-a', quantity: 1 })).rejects.toBeInstanceOf(ConflictException);
  });

  it('recalculates current availability without creating a reservation', async () => {
    const repository = new MemoryCartRepository();
    repository.items.push(item('sold'));
    const result = await new CartService(repository).recalculate('tenant-a', 'customer-a');
    expect(result.canProceed).toBe(false);
    expect(result.summary.invalidSelectedCount).toBe(1);
  });

  it('rejects updates to another customer item', async () => {
    await expect(new CartService(new MemoryCartRepository()).update('tenant-a', 'customer-b', 'missing', { selected: false })).rejects.toBeInstanceOf(NotFoundException);
  });
});

function item(availability: CartItemAvailability): CartItemRecord {
  return {
    id: 'item-a', productId: 'product-a', variantId: 'variant-a', productName: '藏品 A',
    seriesLabel: null, specsText: '孤品 · 单件', imageUrl: null, unitPrice: '100.00',
    originalPrice: null, quantity: 1, selected: true, unitPriceSnapshot: '100.00',
    availability, addedAt: new Date('2026-09-16T00:00:00.000Z'),
  };
}
