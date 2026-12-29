import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { CartItemAvailability } from '@saas/contracts';

import type { Prisma } from '../../generated/prisma/index.js';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import type {
  CartItemRecord,
  CartRepository,
  CartVariantRecord,
} from '../domain/ports/cart.repository.port.js';

const itemInclude = {
  product: { include: { images: { where: { deletedAt: null }, orderBy: { sortOrder: 'asc' } } } },
  variant: { include: { inventoryTransactions: true } },
  tenant: { select: { publicStoreCode: true } },
} satisfies Prisma.CartItemInclude;

type CartRow = Prisma.CartItemGetPayload<{ include: typeof itemInclude }>;

@Injectable()
export class PrismaCartRepository implements CartRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findPurchasableVariant(
    tenantId: string,
    variantId: string,
  ): Promise<CartVariantRecord | null> {
    const row = await this.prisma.productVariant.findFirst({
      where: { id: variantId, tenantId, deletedAt: null, product: { deletedAt: null } },
      include: { product: true, inventoryTransactions: true },
    });
    if (!row) return null;
    return {
      productId: row.productId,
      variantId: row.id,
      unitPrice: row.price.toFixed(2),
      availability: availability(row.product.status, stockOf(row.inventoryTransactions)),
    };
  }

  async upsert(
    tenantId: string,
    customerId: string,
    variant: CartVariantRecord,
  ): Promise<void> {
    await this.assertCustomer(tenantId, customerId);
    await this.prisma.cartItem.upsert({
      where: { tenantId_customerId_variantId: { tenantId, customerId, variantId: variant.variantId } },
      update: { selected: true, unitPriceSnapshot: variant.unitPrice },
      create: {
        tenantId,
        customerId,
        productId: variant.productId,
        variantId: variant.variantId,
        quantity: 1,
        selected: true,
        unitPriceSnapshot: variant.unitPrice,
      },
    });
  }

  async list(tenantId: string, customerId: string): Promise<CartItemRecord[]> {
    await this.assertCustomer(tenantId, customerId);
    const rows = await this.prisma.cartItem.findMany({
      where: { tenantId, customerId },
      include: itemInclude,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toRecord);
  }

  async updateItem(
    tenantId: string,
    customerId: string,
    itemId: string,
    selected: boolean | undefined,
  ): Promise<boolean> {
    const changed = await this.prisma.cartItem.updateMany({
      where: { id: itemId, tenantId, customerId },
      data: selected === undefined ? {} : { selected },
    });
    return changed.count === 1;
  }

  async replaceSelection(
    tenantId: string,
    customerId: string,
    selectedItemIds: string[],
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.cartItem.updateMany({ where: { tenantId, customerId }, data: { selected: false } }),
      ...(selectedItemIds.length
        ? [
            this.prisma.cartItem.updateMany({
              where: { tenantId, customerId, id: { in: selectedItemIds } },
              data: { selected: true },
            }),
          ]
        : []),
    ]);
  }

  async remove(tenantId: string, customerId: string, itemId: string): Promise<boolean> {
    const result = await this.prisma.cartItem.deleteMany({ where: { id: itemId, tenantId, customerId } });
    return result.count === 1;
  }

  async refreshPriceSnapshots(tenantId: string, customerId: string): Promise<void> {
    const rows = await this.prisma.cartItem.findMany({
      where: { tenantId, customerId, selected: true },
      select: { id: true, variant: { select: { price: true } } },
    });
    await this.prisma.$transaction(
      rows.map((row) =>
        this.prisma.cartItem.update({
          where: { id: row.id },
          data: { unitPriceSnapshot: row.variant.price },
        }),
      ),
    );
  }

  private async assertCustomer(tenantId: string, customerId: string): Promise<void> {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId, status: 'active' },
      select: { id: true },
    });
    if (!customer) throw new UnauthorizedException('Customer authentication context is unavailable');
  }
}

function toRecord(row: CartRow): CartItemRecord {
  const attributes = asRecord(row.product.attributes);
  const image = row.product.images.find((item) => item.isPrimary) ?? row.product.images[0];
  return {
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    productName: row.product.name,
    seriesLabel: typeof attributes.seriesName === 'string' ? attributes.seriesName : null,
    specsText: specsText(row.variant.specs),
    imageUrl: image ? publicImageUrl(row.tenant.publicStoreCode, image.mediaAssetId, image.url) : null,
    unitPrice: row.variant.price.toFixed(2),
    originalPrice:
      typeof attributes.officialGuidePrice === 'string' ? attributes.officialGuidePrice : null,
    quantity: 1,
    selected: row.selected,
    unitPriceSnapshot: row.unitPriceSnapshot.toFixed(2),
    availability: availability(
      row.product.deletedAt ? 'deleted' : row.product.status,
      stockOf(row.variant.inventoryTransactions),
    ),
    addedAt: row.createdAt,
  };
}

function availability(status: string, stock: number): CartItemAvailability {
  if (status === 'sold') return 'sold';
  if (status !== 'active') return 'unlisted';
  return stock > 0 ? 'available' : 'out_of_stock';
}

function stockOf(rows: Array<{ qtyChange: number }>): number {
  return rows.reduce((sum, row) => sum + row.qtyChange, 0);
}

function specsText(value: Prisma.JsonValue): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '孤品 · 单件';
  const values = Object.values(value).filter((item): item is string => typeof item === 'string');
  return values.length ? values.join(' · ') : '孤品 · 单件';
}

function asRecord(value: Prisma.JsonValue): Record<string, Prisma.JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

function publicImageUrl(storeCode: string, assetId: string | null, fallback: string): string {
  return assetId
    ? `/api/public/stores/${encodeURIComponent(storeCode)}/media/${encodeURIComponent(assetId)}/content`
    : fallback;
}
