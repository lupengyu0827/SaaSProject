import type { ProductImageResponse } from '@saas/contracts';
import { describe, expect, it } from 'vitest';

import { needsDraftMediaBinding } from './product-publish';

describe('product publish media preflight', () => {
  it('detects new, removed, and reordered draft media', () => {
    const images = [image('asset-1'), image('asset-2')];

    expect(needsDraftMediaBinding(images, ['asset-1', 'asset-2'])).toBe(false);
    expect(needsDraftMediaBinding(images, ['asset-1', 'asset-2', 'asset-3'])).toBe(true);
    expect(needsDraftMediaBinding(images, ['asset-2', 'asset-1'])).toBe(true);
    expect(needsDraftMediaBinding(images, ['asset-1'])).toBe(true);
  });
});

function image(assetId: string): ProductImageResponse {
  return {
    id: `image-${assetId}`,
    assetId,
    url: `/api/media/assets/${assetId}/content`,
    altText: null,
    sortOrder: 0,
    isPrimary: false,
    sizeBytes: 1,
    mimeType: 'image/jpeg',
  };
}
