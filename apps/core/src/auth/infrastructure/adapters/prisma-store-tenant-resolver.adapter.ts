import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service.js';
import type { StoreTenantResolverPort } from '../../application/ports/store-tenant-resolver.port.js';

@Injectable()
export class PrismaStoreTenantResolverAdapter implements StoreTenantResolverPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolveTenantId(storeCode: string): Promise<string> {
    if (!/^s_[a-f0-9]{16}$/.test(storeCode)) throw new NotFoundException('店铺不存在');
    const tenant = await this.prisma.tenant.findFirst({
      where: { publicStoreCode: storeCode, status: 'active' },
      select: { id: true },
    });
    if (!tenant) throw new NotFoundException('店铺不存在');
    return tenant.id;
  }
}
