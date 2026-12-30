import type { VisitResponse } from '@saas/contracts';
import type { StoreCampaign, CampaignReport, Offer } from '@saas/contracts';
import type { MerchantOverview, MerchantStore, StaffInput, StaffMember } from '@saas/contracts';
export abstract class MerchantPort {
  abstract manage(tenant: string, actor: string, input?: StoreCampaign): Promise<CampaignReport>;
  abstract wallet(tenant: string, actor: string, id?: string): Promise<Offer[]>;
  abstract visit(tenant: string, actor: string, id: string): Promise<VisitResponse>;
  abstract overview(tenantId: string): Promise<MerchantOverview>;
  abstract store(tenantId: string, actorId: string, input?: MerchantStore): Promise<MerchantStore>;
  abstract staff(
    tenantId: string,
    actorId: string,
    command?: StaffInput | string,
  ): Promise<StaffMember[]>;
}
