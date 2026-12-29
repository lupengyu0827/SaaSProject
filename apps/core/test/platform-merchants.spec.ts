import jwt from 'jsonwebtoken';
import { afterEach, expect, it, vi } from 'vitest';
import { PlatformMerchants } from '../src/tenant/infrastructure/platform-merchants.js';

afterEach(() => {
  vi.unstubAllEnvs();
});
function setup(
  assigned: boolean,
  tenantId = 'platform',
  actorType = 'admin_user',
): {
  service: PlatformMerchants;
  header: string;
  db: {
    adminUser: { findFirst: ReturnType<typeof vi.fn> };
    tenant: { findMany: ReturnType<typeof vi.fn> };
  };
  tx: {
    tenant: { updateMany: ReturnType<typeof vi.fn> };
    auditLog: { create: ReturnType<typeof vi.fn> };
  };
} {
  const secret = 'test-only'.repeat(5);
  vi.stubEnv('PLATFORM_TENANT_ID', 'platform');
  vi.stubEnv('JWT_ACCESS_SECRET', secret);
  const header =
    'Bearer ' +
    jwt.sign({ actorType, tenantId, tokenType: 'access' }, secret, {
      subject: 'user',
      issuer: 'saas-core',
      audience: 'saas-gateway',
    });
  const tx = {
    tenant: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    $executeRaw: vi.fn(),
    auditLog: { create: vi.fn() },
  };
  const db = {
    adminUser: { findFirst: vi.fn().mockResolvedValue(assigned ? { id: 'user' } : null) },
    tenant: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: (fn: (client: typeof tx) => unknown): unknown => fn(tx),
  };
  return { service: new PlatformMerchants(db as never), db, tx, header };
}
const input = { name: 'Shop', status: 'suspended' as const, updatedAt: '2026-01-01T00:00:00.000Z' };
it.each([
  [false, 'platform', 'admin_user'],
  [true, 'other', 'admin_user'],
  [true, 'platform', 'merchant_owner'],
] as const)('denies unauthorized platform access %s %s %s', async (assigned, tenant, actor) => {
  const { service, db, header, tx } = setup(assigned, tenant, actor);
  await expect(service.list(header)).rejects.toMatchObject({ status: 403 });
  await expect(service.update(header, 'shop', input)).rejects.toMatchObject({ status: 403 });
  expect(db.tenant.findMany).not.toHaveBeenCalled();
  expect(tx.tenant.updateMany).not.toHaveBeenCalled();
});
it('requires the platform role and audits versioned changes only', async () => {
  const { service, db, tx, header } = setup(true);
  await expect(service.update(header, 'platform', input)).rejects.toMatchObject({ status: 403 });
  await service.update(header, 'shop', input);
  expect(db.adminUser.findFirst.mock.calls[0]?.[0]).toMatchObject({
    where: { userRoles: { some: { role: { tenantId: 'platform', code: 'platform_admin' } } } },
  });
  expect(tx.auditLog.create).toHaveBeenCalledOnce();
  tx.tenant.updateMany.mockResolvedValue({ count: 0 });
  await expect(service.update(header, 'shop', input)).rejects.toMatchObject({ status: 409 });
  expect(tx.auditLog.create).toHaveBeenCalledOnce();
});
