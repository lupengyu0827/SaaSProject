import { ConflictException, NotFoundException } from '@nestjs/common';
import type {
  ConfirmPrivateSaleRequest,
  PrivateSaleReceiptListQuery,
  PrivateSaleReceiptListResponse,
} from '@saas/contracts';
import { describe, expect, it } from 'vitest';

import { PrivateSaleService } from '../src/commerce/application/private-sale.service.js';
import type { ConfirmPrivateSaleResult, PrivateSaleRepository } from '../src/commerce/domain/ports/private-sale.repository.port.js';

class MemoryPrivateSaleRepository implements PrivateSaleRepository {
  result: ConfirmPrivateSaleResult = 'intent_not_found';
  confirm(): Promise<ConfirmPrivateSaleResult> { return Promise.resolve(this.result); }
  list(tenantId: string, query: PrivateSaleReceiptListQuery): Promise<PrivateSaleReceiptListResponse> {
    void tenantId;
    return Promise.resolve({ list:[], total:0, page:query.page ?? 1, pageSize:query.pageSize ?? 20 });
  }
}

describe('PrivateSaleService', () => {
  it('maps missing intents to not found', async () => {
    await expect(service('intent_not_found').confirm('tenant-a','actor-a','intent-a',request())).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each(['intent_not_active','product_sold','insufficient_stock','idempotency_conflict'] as const)(
    'maps %s to a business conflict',
    async (result) => {
      await expect(service(result).confirm('tenant-a','actor-a','intent-a',request())).rejects.toBeInstanceOf(ConflictException);
    },
  );
});

function service(result: ConfirmPrivateSaleResult): PrivateSaleService {
  const repository = new MemoryPrivateSaleRepository();
  repository.result = result;
  return new PrivateSaleService(repository);
}
function request(): ConfirmPrivateSaleRequest {
  return { idempotencyKey:'sale-key-001', declarationAcknowledged:true };
}
