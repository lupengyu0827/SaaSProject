/** 商品视图转换工具单元测试。 */
import type { PublicProductResponse, PublicProductVariantResponse } from '@saas/contracts';
import { describe, expect, it } from 'vitest';

import { getApiBaseUrl } from '../config/runtime';

import {
  absolutePublicMediaUrl,
  conditionGradeLabel,
  formatCurrency,
  formatCurrencyCompact,
  getLowestPrice,
  getPrimaryImage,
  getVariantSpecText,
  hasAuthenticityRecord,
  officialGuidePriceText,
  productBadgeText,
  productBrandLine,
  productConditionLabel,
  productYearChip,
} from './product-view';

const BASE_PRODUCT: PublicProductResponse = {
  id: 'product-1',
  code: 'LUX-001',
  name: '测试藏品',
  description: null,
  categoryId: null,
  brandId: null,
  attributes: {},
  variants: [],
  images: [],
  detailMedia: [],
  primaryImage: null,
  availableStockQty: 0,
  minimumPrice: '0.00',
  maximumPrice: '0.00',
  createdAt: '2026-08-27T00:00:00.000Z',
};

describe('product view helpers', () => {
  it('formats currency without converting to floating point', () => {
    expect(formatCurrency('1280000.5')).toBe('¥ 1,280,000.50');
  });

  it('selects the exact lowest decimal price', () => {
    const product = {
      ...BASE_PRODUCT,
      variants: [createVariant('12000.00'), createVariant('9999.99')],
    };
    expect(getLowestPrice(product)).toBe('9999.99');
  });

  it('reads the first image from the public image list', () => {
    expect(
      getPrimaryImage({
        ...BASE_PRODUCT,
        images: [
          {
            id: 'image-1',
            assetId: null,
            url: 'https://image.test/1',
            altText: null,
            sortOrder: 0,
            isPrimary: true,
            sizeBytes: 1,
            mimeType: 'image/jpeg',
          },
        ],
      }),
    ).toBe('https://image.test/1');
  });

  it('converts relative public media paths to the configured Gateway origin', () => {
    expect(absolutePublicMediaUrl('/api/public/stores/store/media/asset/content')).toBe(
      `${getApiBaseUrl()}/public/stores/store/media/asset/content`,
    );
    expect(absolutePublicMediaUrl('https://cdn.example/image.jpg')).toBe(
      'https://cdn.example/image.jpg',
    );
  });

  it('converts primitive specification values to readable text', () => {
    const variant = { ...createVariant('100.00'), specs: { material: '18K金', size: 12 } };
    expect(getVariantSpecText(variant)).toBe('18K金 · 12');
  });

  it('formats the archive price without a space and drops whole-yuan cents', () => {
    expect(formatCurrencyCompact('98000')).toBe('¥98,000');
    expect(formatCurrencyCompact('126000.00')).toBe('¥126,000');
    expect(formatCurrencyCompact('9999.99')).toBe('¥9,999.99');
  });

  it('maps condition grades to the design copy', () => {
    expect(conditionGradeLabel('new')).toBe('全新');
    expect(conditionGradeLabel('excellent')).toBe('近新');
    expect(conditionGradeLabel('good')).toBe('品相良好');
    expect(conditionGradeLabel('fair')).toBe('有使用痕迹');
    expect(conditionGradeLabel(undefined)).toBe('品相良好');
  });

  it('falls back to intake usage condition when no condition grade exists', () => {
    expect(
      productConditionLabel({
        ...BASE_PRODUCT,
        attributes: { usageCondition: 'unused' },
      }),
    ).toBe('闲置未使用');
    expect(
      productConditionLabel({
        ...BASE_PRODUCT,
        attributes: { usageCondition: 'preowned' },
      }),
    ).toBe('二手品相');
  });

  it('builds the badge from grade and year, and omits a missing year', () => {
    expect(
      productBadgeText({
        ...BASE_PRODUCT,
        attributes: { conditionGrade: 'excellent', year: 1993 },
      }),
    ).toBe('近新 · 1993年');
    expect(productBadgeText({ ...BASE_PRODUCT, attributes: { conditionGrade: 'good' } })).toBe(
      '品相良好',
    );
    expect(productYearChip({ ...BASE_PRODUCT, attributes: { year: 0 } })).toBeNull();
  });

  it('falls back for the brand line until the public whitelist carries a brand name', () => {
    expect(
      productBrandLine({
        ...BASE_PRODUCT,
        attributes: { seriesName: 'Birkin', modelName: 'Epsom 30', material: '小羊皮' },
      }),
    ).toBe('Birkin');
    expect(productBrandLine({ ...BASE_PRODUCT, attributes: { material: '小羊皮' } })).toBe(
      '小羊皮',
    );
    expect(productBrandLine(BASE_PRODUCT)).toBe('在库藏品');
  });

  it('only shows the guide price when it is a plain decimal string', () => {
    expect(
      officialGuidePriceText({ ...BASE_PRODUCT, attributes: { officialGuidePrice: '126000' } }),
    ).toBe('公价参考 ¥126,000');
    expect(officialGuidePriceText({ ...BASE_PRODUCT, attributes: {} })).toBeNull();
    expect(
      officialGuidePriceText({ ...BASE_PRODUCT, attributes: { officialGuidePrice: '面议' } }),
    ).toBeNull();
  });

  it('detects an authenticity record from the certificate or the status', () => {
    expect(
      hasAuthenticityRecord({ ...BASE_PRODUCT, attributes: { appraisalCertificateNo: 'CCIC-1' } }),
    ).toBe(true);
    expect(
      hasAuthenticityRecord({
        ...BASE_PRODUCT,
        attributes: { authenticityStatus: 'authenticated' },
      }),
    ).toBe(true);
    expect(
      hasAuthenticityRecord({ ...BASE_PRODUCT, attributes: { authenticityStatus: 'pending' } }),
    ).toBe(false);
  });
});

function createVariant(price: string): PublicProductVariantResponse {
  return {
    id: `variant-${price}`,
    specs: {},
    price,
    availableStockQty: 1,
  };
}
