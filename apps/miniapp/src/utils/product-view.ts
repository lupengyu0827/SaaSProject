/** 商品契约到视图文本的纯转换工具。 */
import type { PublicProductResponse, PublicProductVariantResponse } from '@saas/contracts';

import { getApiBaseUrl } from '../config/runtime';

/** 格式化人民币金额，避免浮点数转换。 */
export function formatCurrency(amount: string): string {
  const [integerPart = '0', decimalPart = '00'] = amount.split('.');
  const groupedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `¥ ${groupedInteger}.${decimalPart.padEnd(2, '0').slice(0, 2)}`;
}

/** 获取最低规格价格。 */
export function getLowestPrice(product: PublicProductResponse): string | null {
  return product.variants.reduce<string | null>((lowestPrice, variant) => {
    if (lowestPrice === null) return variant.price;
    return compareDecimal(variant.price, lowestPrice) < 0 ? variant.price : lowestPrice;
  }, null);
}

/** 从扩展属性安全读取主图。 */
export function getPrimaryImage(product: PublicProductResponse): string | null {
  const url = product.primaryImage ?? product.images[0]?.url ?? null;
  return url ? absolutePublicMediaUrl(url) : null;
}

/** 公开媒体接口返回相对路径时，统一拼接 Gateway 地址供小程序媒体组件加载。 */
export function absolutePublicMediaUrl(url: string): string {
  if (!url || /^https?:\/\//i.test(url) || url.startsWith('/static/')) return url;
  return `${getApiBaseUrl()}/${url.replace(/^\/?(?:api\/)?/, '')}`;
}

/** 将 SKU specs 转成短文本。 */
export function getVariantSpecText(variant: PublicProductVariantResponse): string {
  if (!isRecord(variant.specs)) return '默认规格';
  const values = Object.values(variant.specs)
    .filter((value): value is string | number => ['string', 'number'].includes(typeof value))
    .slice(0, 3);
  return values.length > 0 ? values.join(' · ') : '默认规格';
}

/**
 * L'ARCHIVE 设计规范的金额写法：`¥` 与数字之间不留空格，整元金额省略 `.00`。
 * 与 `formatCurrency`（留空且固定两位小数）并存，用于新设计页面，
 * 避免一次性改动其它页面的既有排版。
 */
export function formatCurrencyCompact(amount: string): string {
  const trimmed = amount.trim();
  const isWholeYuan = /^\d+(\.0{0,2})?$/.test(trimmed);
  const formatted = formatCurrency(trimmed).replace('¥ ', '¥');
  return isWholeYuan ? formatted.replace(/\.00$/, '') : formatted;
}

/** 品相枚举 → 设计稿角标中文。 */
export function conditionGradeLabel(
  grade: PublicProductResponse['attributes']['conditionGrade'],
): string {
  if (grade === 'new') return '全新';
  if (grade === 'excellent') return '近新';
  if (grade === 'fair') return '有使用痕迹';
  return '品相良好';
}

/** 商品成色兼容草稿 conditionGrade 与入库流程 usageCondition 两种真实来源。 */
export function productConditionLabel(product: PublicProductResponse): string {
  if (product.attributes.conditionGrade) {
    return conditionGradeLabel(product.attributes.conditionGrade);
  }
  if (product.attributes.usageCondition === 'unused') return '闲置未使用';
  if (product.attributes.usageCondition === 'preowned') return '二手品相';
  return conditionGradeLabel(undefined);
}

/**
 * 商品卡左上角成色角标，格式对齐设计稿的「95新 · 1993年」。
 * 年份缺失时只展示品相，不补占位符。
 */
export function productBadgeText(product: PublicProductResponse): string {
  const grade = productConditionLabel(product);
  const year = product.attributes.year;
  return typeof year === 'number' && year > 0 ? `${grade} · ${year}年` : grade;
}

/** 商品卡品牌行；公开白名单未下发品牌名，按系列 → 型号 → 材质逐级回退。 */
export function productBrandLine(product: PublicProductResponse): string {
  const attributes = product.attributes;
  return attributes.seriesName ?? attributes.modelName ?? attributes.material ?? '在库藏品';
}

/** 年份角标；无年份时不渲染该角标。 */
export function productYearChip(product: PublicProductResponse): string | null {
  const year = product.attributes.year;
  return typeof year === 'number' && year > 0 ? `${year}年` : null;
}

/** 公价参考文案；未登记公价时返回 null，由调用方隐藏该行。 */
export function officialGuidePriceText(product: PublicProductResponse): string | null {
  const guidePrice = product.attributes.officialGuidePrice;
  if (!guidePrice || !/^\d+(\.\d+)?$/.test(guidePrice)) return null;
  return `公价参考 ${formatCurrencyCompact(guidePrice)}`;
}

/** 是否具备可展示的鉴定/一物一码记录。 */
export function hasAuthenticityRecord(product: PublicProductResponse): boolean {
  const attributes = product.attributes;
  if (attributes.appraisalCertificateNo) return true;
  return attributes.authenticityStatus === 'authenticated';
}

function compareDecimal(left: string, right: string): number {
  const normalizedLeft = normalizeDecimal(left);
  const normalizedRight = normalizeDecimal(right);
  if (normalizedLeft.length !== normalizedRight.length) {
    return normalizedLeft.length - normalizedRight.length;
  }
  return normalizedLeft.localeCompare(normalizedRight);
}

function normalizeDecimal(value: string): string {
  const [integerPart = '0', decimalPart = ''] = value.replace(/^\+/, '').split('.');
  return `${integerPart.replace(/^0+(?=\d)/, '')}${decimalPart.padEnd(2, '0').slice(0, 2)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
