import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service.js';

export interface PublicTenantContext {
  tenantId: string;
  storeCode: string;
  name: string;
  logoUrl: string | null;
  themeKey: string;
  open?: boolean;
}

/** 把公开店铺码转换为可信租户上下文，停用租户对外统一表现为不存在。 */
@Injectable()
export class PublicTenantResolverService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolve(storeCode: string): Promise<PublicTenantContext> {
    if (!/^s_[a-f0-9]{16}$/.test(storeCode)) throw new NotFoundException('店铺不存在');
    const tenant = await this.prisma.tenant.findFirst({
      where: { publicStoreCode: storeCode, status: 'active' },
      select: { id: true, publicStoreCode: true, name: true, settings: true },
    });
    if (!tenant) throw new NotFoundException('店铺不存在');
    const settings = publicSettings(tenant.settings);
    return {
      tenantId: tenant.id,
      storeCode: tenant.publicStoreCode,
      name: tenant.name,
      ...(tenant.settings &&
      typeof tenant.settings === 'object' &&
      !Array.isArray(tenant.settings) &&
      tenant.settings.storeOpen === false
        ? { open: false }
        : {}),
      logoUrl: settings.logoUrl,
      themeKey: settings.themeKey,
    };
  }
}

function publicSettings(value: unknown): { logoUrl: string | null; themeKey: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { logoUrl: null, themeKey: 'light' };
  }
  const settings = value as Record<string, unknown>;
  return {
    logoUrl: typeof settings.storeLogoUrl === 'string' ? settings.storeLogoUrl : null,
    themeKey: typeof settings.storeThemeKey === 'string' ? settings.storeThemeKey : 'light',
  };
}
