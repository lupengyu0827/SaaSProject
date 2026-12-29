import { HttpException, Injectable } from '@nestjs/common';
import type { TenantAccessState } from '@saas/contracts';

@Injectable()
export class CoreProxyService {
  async tenantAccessState(tenantId: string, requestId: string): Promise<TenantAccessState> {
    const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
    const response = await fetch(`${coreBaseUrl}/api/platform/tenants/${tenantId}/access-state`, {
      headers: { 'x-request-id': requestId },
    });
    const payload = (await response.json()) as TenantAccessState;
    if (!response.ok) throw new HttpException(payload as object, response.status);
    return payload;
  }

  async publicRequest<T>(path: string): Promise<T> {
    const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
    const response = await fetch(`${coreBaseUrl}/api/internal/public${path}`);
    const payload = (await response.json()) as T;
    if (!response.ok) throw new HttpException(payload as object, response.status);
    return payload;
  }

  async request<T>(
    path: string,
    context: { tenantId: string; actorId: string; requestId: string },
    init?: { method?: string; body?: unknown },
  ): Promise<T> {
    const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
    const response = await fetch(`${coreBaseUrl}/api/internal/commerce${path}`, {
      method: init?.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        'x-tenant-id': context.tenantId,
        'x-actor-id': context.actorId,
        'x-request-id': context.requestId,
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const payload = (await response.json()) as T;
    if (!response.ok) throw new HttpException(payload as object, response.status);
    return payload;
  }
}
