import { ConflictException } from '@nestjs/common';
import type { CouponCheckout, Offer } from '@saas/contracts';
import { Prisma } from '../../generated/prisma/index.js';
import { terms } from '../domain/campaign.js';

export async function calculateCoupon(
  tx: Prisma.TransactionClient,
  tenantId: string,
  customerId: string,
  checkout: CouponCheckout,
  subtotal: Prisma.Decimal,
): Promise<Prisma.Decimal> {
  const tenant = await tx.tenant.findFirst({ where: { id: tenantId, status: 'active' } });
  const claim = await tx.couponClaim.findFirst({
    where: {
      tenantId,
      customerId,
      offerId: checkout.offerId,
      orderId: null,
      customer: { tenantId, status: 'active' },
    },
  });
  const cart = await tx.cartItem.findMany({ where: { tenantId, customerId, selected: true } });
  if (
    !tenant ||
    (tenant.settings as Prisma.JsonObject)?.storeOpen === false ||
    !claim ||
    cart.length !== checkout.variantIds.length ||
    cart.some((i) => !checkout.variantIds.includes(i.variantId))
  )
    throw new ConflictException('店铺、领券状态或购物车已变化');
  const offer = terms(claim.terms as unknown as Offer);
  if (subtotal.lt(offer.minimum)) throw new ConflictException('未达到使用门槛');
  const discount =
    offer.kind === 'percent'
      ? subtotal.mul(offer.value).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      : Prisma.Decimal.min(subtotal, offer.value);
  if (discount.lte(0) || subtotal.minus(discount).toFixed(2) !== checkout.expectedTotal)
    throw new ConflictException('金额已变化，请重新确认');
  return discount;
}
export async function redeem(
  tx: Prisma.TransactionClient,
  tenantId: string,
  customerId: string,
  offerId: string,
  orderId: string,
): Promise<void> {
  const result = await tx.couponClaim.updateMany({
    where: { tenantId, customerId, offerId, orderId: null },
    data: { orderId },
  });
  if (result.count !== 1) throw new ConflictException('优惠券已核销');
  await tx.cartItem.deleteMany({ where: { tenantId, customerId, selected: true } });
  await tx.auditLog.create({
    data: {
      tenantId,
      actorType: 'customer',
      actorId: customerId,
      resourceType: 'order',
      resourceId: orderId,
      action: 'coupon.redeemed',
      diff: { offerId },
    },
  });
  await tx.domainEventOutbox.create({
    data: {
      tenantId,
      aggregateType: 'order',
      aggregateId: orderId,
      eventType: 'coupon.redeemed',
      payload: { offerId },
    },
  });
}

// Only replay the entire idempotent checkout after PostgreSQL rolls back a serialization conflict.
export async function retryCheckout<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034')
        throw error;
      if (attempt >= 2) throw new ConflictException('结算繁忙，请重试');
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
}
