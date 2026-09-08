/**
 * 商品展示文案全局口径。
 * 所有页面必须从这里读取枚举→文案映射，禁止在页面内各自定义（曾导致
 * conditionGrade 同一枚举出现「近新 / 闲置未使用」等多套文案）。
 */
import type { ProductStatus } from '@saas/contracts';

/** 商品成色等级展示文案。 */
export const CONDITION_GRADE_TEXT: Record<string, string> = {
  new: '全新',
  excellent: '闲置未使用',
  good: '二手',
  fair: '明显痕迹',
};

/** 商品状态展示文案。 */
export const STATUS_TEXT: Record<ProductStatus, string> = {
  draft: '草稿',
  active: '在售',
  archived: '下架',
  sold: '已售',
};

/** 使用状态展示文案。 */
export const USAGE_CONDITION_TEXT: Record<string, string> = {
  unused: '闲置未使用',
  preowned: '二手',
};

/** 附件展示文案。 */
export const ACCESSORY_TEXT: Record<string, string> = {
  none: '无',
  box: '包装盒',
  invoice: '发票',
  receipt: '收据',
  warranty_card: '保卡',
  identity_card: '身份证',
  dust_bag: '防尘袋',
  manual: '说明书',
  bag: '品牌包',
};

/** 保卡状态展示文案。 */
export const WARRANTY_TEXT: Record<string, string> = {
  present: '有',
  absent: '无',
};

/** 鉴定状态展示文案。 */
export const AUTHENTICITY_TEXT: Record<string, string> = {
  pending: '待鉴定',
  authenticated: '已鉴定',
  rejected: '未通过',
};

/** 生命周期事件展示文案。 */
export const LIFECYCLE_TEXT: Record<string, string> = {
  published: '发布上架',
  unlisted: '下架',
  relisted: '重新上架',
  sold: '标记为已售',
};
