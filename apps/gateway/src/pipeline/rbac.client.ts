import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { ActorPermissionsResponse } from '@saas/contracts';

import { RedisService } from '../infrastructure/redis.service.js';

@Injectable()
export class RbacClient {
  constructor(@Inject(RedisService) private readonly redis: RedisService) {}

  async enforce(
    tenantId: string,
    actorId: string,
    permission?: string,
    fresh = false,
  ): Promise<void> {
    if (!permission && !fresh) return;
    const key = `rbac:${tenantId}:${actorId}`;
    let permissions: string[] | undefined;
    if (!fresh)
      try {
        const cached = await (await this.redis.getClient()).get(key);
        if (cached) permissions = JSON.parse(cached) as string[];
      } catch {
        // Continue with the source of truth.
      }
    if (!permissions) {
      const coreBaseUrl = process.env.CORE_BASE_URL ?? 'http://localhost:3101';
      const response = await fetch(
        `${coreBaseUrl}/api/platform/tenants/${tenantId}/actors/${actorId}/permissions`,
      );
      if (!response.ok) throw new ForbiddenException('Unable to resolve actor permissions');
      permissions = ((await response.json()) as ActorPermissionsResponse).permissions;
      if (!fresh)
        try {
          await (await this.redis.getClient()).set(key, JSON.stringify(permissions), { EX: 30 });
        } catch {
          // Short outages do not bypass authorization; permissions were loaded from Core.
        }
    }
    if (!permission) {
      if (!permissions.length) throw new ForbiddenException('员工已停用或没有权限');
      return;
    }
    if (!permissions.includes('*') && !permissions.includes(permission)) {
      throw new ForbiddenException(`Permission ${permission} is required`);
    }
  }
}
