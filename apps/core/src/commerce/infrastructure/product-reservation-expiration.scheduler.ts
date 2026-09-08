import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';
import { ProductReservationService } from '../application/product-reservation.service.js';

@Injectable()
export class ProductReservationExpirationScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProductReservationExpirationScheduler.name);
  private timer?: NodeJS.Timeout;
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(ProductReservationService) private readonly reservations: ProductReservationService,
  ) {}
  onModuleInit(): void {
    if (process.env.PRODUCT_RESERVATION_EXPIRATION_SCHEDULER_ENABLED === 'false') return;
    this.timer = setInterval(
      () => void this.runOnce(),
      Math.max(Number(process.env.PRODUCT_RESERVATION_SCAN_INTERVAL_MS ?? 60_000), 10_000),
    );
    this.timer.unref();
    void this.runOnce();
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
  async runOnce(): Promise<void> {
    const tenants = await this.prisma.tenant.findMany({
      where: { status: 'active' },
      select: { id: true },
    });
    for (const tenant of tenants) {
      try {
        const count = await this.reservations.expireDue(tenant.id);
        if (count) this.logger.log(`Expired ${count} reservations for tenant ${tenant.id}`);
      } catch (error) {
        this.logger.error(
          `Reservation expiration failed for tenant ${tenant.id}: ${error instanceof Error ? error.message : 'unknown'}`,
        );
      }
    }
  }
}
