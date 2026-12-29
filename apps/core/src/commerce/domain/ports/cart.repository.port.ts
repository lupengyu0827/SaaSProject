import type { CartItemAvailability } from '@saas/contracts';

export const CART_REPOSITORY = Symbol('CART_REPOSITORY');

export interface CartVariantRecord {
  productId: string;
  variantId: string;
  unitPrice: string;
  availability: CartItemAvailability;
}

export interface CartItemRecord extends CartVariantRecord {
  id: string;
  productName: string;
  seriesLabel: string | null;
  specsText: string;
  imageUrl: string | null;
  originalPrice: string | null;
  quantity: 1;
  selected: boolean;
  unitPriceSnapshot: string;
  addedAt: Date;
}

export interface CartRepository {
  findPurchasableVariant(tenantId: string, variantId: string): Promise<CartVariantRecord | null>;
  upsert(
    tenantId: string,
    customerId: string,
    variant: CartVariantRecord,
  ): Promise<void>;
  list(tenantId: string, customerId: string): Promise<CartItemRecord[]>;
  updateItem(
    tenantId: string,
    customerId: string,
    itemId: string,
    selected: boolean | undefined,
  ): Promise<boolean>;
  replaceSelection(
    tenantId: string,
    customerId: string,
    selectedItemIds: string[],
  ): Promise<void>;
  remove(tenantId: string, customerId: string, itemId: string): Promise<boolean>;
  refreshPriceSnapshots(tenantId: string, customerId: string): Promise<void>;
}
