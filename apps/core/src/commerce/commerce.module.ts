import { PublicCategories } from './infrastructure/public-categories.js';
import { Module } from '@nestjs/common';

import { CatalogService } from './application/catalog.service.js';
import { ProductService } from './application/product.service.js';
import { CommerceController } from './interfaces/commerce.controller.js';
import { InventoryService } from './application/inventory.service.js';
import { OrderService } from './application/order.service.js';
import { PaymentService } from './application/payment.service.js';
import { OrderExpirationScheduler } from './infrastructure/order-expiration.scheduler.js';
import { MockPaymentProvider } from './infrastructure/mock-payment.provider.js';
import { PaymentProviderRegistry } from './infrastructure/payment-provider.registry.js';
import { WechatPayProvider } from './infrastructure/wechat-pay.provider.js';
import { WechatPayCallbackService } from './infrastructure/wechat-pay-callback.service.js';
import { PaymentCallbackController } from './interfaces/payment-callback.controller.js';
import { PaymentWebhookInboxService } from './application/payment-webhook-inbox.service.js';
import { PaymentWebhookScheduler } from './infrastructure/payment-webhook.scheduler.js';
import { ShipmentService } from './application/shipment.service.js';
import { RefundService } from './application/refund.service.js';
import { RefundWebhookInboxService } from './application/refund-webhook-inbox.service.js';
import { RefundWebhookScheduler } from './infrastructure/refund-webhook.scheduler.js';
import { WechatRefundCallbackService } from './infrastructure/wechat-refund-callback.service.js';
import { PaymentReconciliationService } from './application/payment-reconciliation.service.js';
import { PaymentReconciliationScheduler } from './infrastructure/payment-reconciliation.scheduler.js';
import { PaymentBillReconciliationService } from './application/payment-bill-reconciliation.service.js';
import { PaymentBillReconciliationScheduler } from './infrastructure/payment-bill-reconciliation.scheduler.js';
import { WebhookOperationsService } from './application/webhook-operations.service.js';
import { ProductIntakeService } from './application/product-intake.service.js';
import { TenantModule } from '../tenant/tenant.module.js';
import { PublicStoreService } from './application/public-store.service.js';
import { PublicStoreController } from './interfaces/public-store.controller.js';
import { ProductReservationService } from './application/product-reservation.service.js';
import { ProductReservationExpirationScheduler } from './infrastructure/product-reservation-expiration.scheduler.js';
import { ProductRestockService } from './application/product-restock.service.js';
import { CartService } from './application/cart.service.js';
import { CART_REPOSITORY } from './domain/ports/cart.repository.port.js';
import { PrismaCartRepository } from './infrastructure/prisma-cart.repository.js';
import { PurchaseIntentService } from './application/purchase-intent.service.js';
import { PURCHASE_INTENT_REPOSITORY } from './domain/ports/purchase-intent.repository.port.js';
import { PrismaPurchaseIntentRepository } from './infrastructure/prisma-purchase-intent.repository.js';
import {MerchantPort} from './domain/ports/merchant.port.js';
import {PrismaMerchant} from './infrastructure/prisma-merchant.js';
import { PrivateSaleService } from './application/private-sale.service.js';
import { PRIVATE_SALE_REPOSITORY } from './domain/ports/private-sale.repository.port.js';
import { PrismaPrivateSaleRepository } from './infrastructure/prisma-private-sale.repository.js';

@Module({
  imports: [TenantModule],
  controllers: [CommerceController, PaymentCallbackController, PublicStoreController],
  providers: [
    PublicCategories,
    CatalogService,
    ProductService,
    InventoryService,
    OrderService,
    PaymentService,
    OrderExpirationScheduler,
    MockPaymentProvider,
    WechatPayProvider,
    PaymentProviderRegistry,
    WechatPayCallbackService,
    PaymentWebhookInboxService,
    PaymentWebhookScheduler,
    ShipmentService,
    RefundService,
    RefundWebhookInboxService,
    RefundWebhookScheduler,
    WechatRefundCallbackService,
    PaymentReconciliationService,
    PaymentReconciliationScheduler,
    PaymentBillReconciliationService,
    PaymentBillReconciliationScheduler,
    WebhookOperationsService,
    ProductIntakeService,
    PublicStoreService,
    ProductReservationService,
    ProductReservationExpirationScheduler,
    ProductRestockService,
    CartService,
    PrismaCartRepository,
    { provide: CART_REPOSITORY, useExisting: PrismaCartRepository },
    PurchaseIntentService,
    PrismaPurchaseIntentRepository,
    { provide: PURCHASE_INTENT_REPOSITORY, useExisting: PrismaPurchaseIntentRepository },
    PrivateSaleService,
    {provide:MerchantPort,useClass:PrismaMerchant},
    PrismaPrivateSaleRepository,
    { provide: PRIVATE_SALE_REPOSITORY, useExisting: PrismaPrivateSaleRepository },
  ],
})
export class CommerceModule {}
