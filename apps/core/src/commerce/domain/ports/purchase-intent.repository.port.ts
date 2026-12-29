import type {
  PurchaseIntentListQuery,
  PurchaseIntentResponse,
  StoreContactProfileResponse,
  UpdateStoreContactProfileRequest,
} from '@saas/contracts';

export const PURCHASE_INTENT_REPOSITORY = Symbol('PURCHASE_INTENT_REPOSITORY');

export interface CreateSelectedIntentResult {
  intents: PurchaseIntentResponse[];
  reused: boolean;
  invalidProductNames: string[];
}

export interface PurchaseIntentRepository {
  getContact(tenantId: string): Promise<StoreContactProfileResponse | null>;
  saveContact(
    tenantId: string,
    actorId: string,
    input: UpdateStoreContactProfileRequest,
  ): Promise<StoreContactProfileResponse | null>;
  createFromSelectedCart(input: {
    tenantId: string;
    customerId: string;
    idempotencyKey: string;
    source: 'cart' | 'product_detail';
    now: Date;
  }): Promise<CreateSelectedIntentResult>;
  list(
    tenantId: string,
    query: PurchaseIntentListQuery,
  ): Promise<{ list: PurchaseIntentResponse[]; total: number; page: number; pageSize: number }>;
  listForCustomer(tenantId: string, customerId: string): Promise<PurchaseIntentResponse[]>;
  updateStatus(
    tenantId: string,
    actorId: string,
    id: string,
    status: 'contacted' | 'closed',
    reason?: string,
  ): Promise<PurchaseIntentResponse | 'invalid_transition' | null>;
}
