import type { MerchantOverview, MerchantStore, StaffInput, StaffMember } from '@saas/contracts';
export abstract class MerchantPort {
  abstract overview(tenantId: string): Promise<MerchantOverview>;
  abstract store(tenantId: string, actorId: string, input?: MerchantStore): Promise<MerchantStore>;
  abstract staff(
    tenantId: string,
    actorId: string,
    command?: StaffInput | string,
  ): Promise<StaffMember[]>;
}
