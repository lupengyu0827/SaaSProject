import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd(), 'src');
const controllers = [
  'auth/admin-auth.controller.ts',
  'auth/admin-tenant.controller.ts',
  'auth/platform-merchants.controller.ts',
  'auth/merchant-auth.controller.ts',
  'auth/miniapp-auth.controller.ts',
  'cart/miniapp-cart.controller.ts',
  'demo/commerce-proxy.controller.ts',
  'demo/demo.controller.ts',
  'health/health.controller.ts',
  'media/media-proxy.controller.ts',
  'pipeline/cache-invalidation.controller.ts',
  'public-store/public-store.controller.ts',
];

describe('Swagger operation descriptions', () => {
  it.each(controllers)('%s documents every HTTP route with a Chinese summary', (path) => {
    const source = readFileSync(resolve(root, path), 'utf8');
    const routeCount = [...source.matchAll(/@(Get|Post|Patch|Put|Delete)\(/g)].length;
    const operations = [
      ...source.matchAll(/@ApiOperation\(\{\s*summary:\s*'([^']+)'[\s\S]*?\}\)/g),
    ];

    expect(operations, `${path} 应为每个路由声明 @ApiOperation`).toHaveLength(routeCount);
    for (const operation of operations) {
      expect(operation[1]).toMatch(/[\u3400-\u9fff]/u);
    }
  });
});
