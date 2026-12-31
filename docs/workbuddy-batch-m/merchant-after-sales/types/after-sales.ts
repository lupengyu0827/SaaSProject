/**
 * 售后领域统一类型定义（商家端）
 *
 * 【重要约定】
 * 本文件中的售后状态枚举与客户端售后模块共用同一枚举口径：
 *   pending    待审核      客户已提交售后申请，等待商家审核
 *   processing 处理中      商家已同意（换货场景）或退款审核被驳回后继续处理
 *   refunding  退款审核中  商家已同意退款，等待财务/商家进行退款审核
 *   refunded   已退款      退款审核通过，退款已完成
 *   completed  已完成      售后流程结束（换货完成等）
 *   rejected   已拒绝      商家拒绝了售后申请
 *
 * 两端（客户端 / 商家端）必须使用完全一致的取值与中文映射，
 * 禁止任何一端私自改动枚举值或增删状态。
 * 状态流转：
 *   pending --同意(仅退款/退货退款)--> refunding --通过--> refunded
 *           \-同意(换货)-------------> processing --完成--> completed
 *           \-拒绝-------------------> rejected
 *   refunding --驳回--> processing（可再次处理并重新发起退款）
 */

/** 售后单状态枚举（与客户端共用同一口径） */
export enum AfterSalesStatus {
  /** 待审核 */
  Pending = 'pending',
  /** 处理中 */
  Processing = 'processing',
  /** 退款审核中 */
  Refunding = 'refunding',
  /** 已退款 */
  Refunded = 'refunded',
  /** 已完成 */
  Completed = 'completed',
  /** 已拒绝 */
  Rejected = 'rejected',
}

/** 售后类型枚举（与客户端共用同一口径） */
export enum AfterSalesType {
  /** 仅退款 */
  RefundOnly = 'refund_only',
  /** 退货退款 */
  ReturnRefund = 'return_refund',
  /** 换货 */
  Exchange = 'exchange',
}

/** 售后状态中文映射（与客户端共用同一口径） */
export const STATUS_LABEL: Record<AfterSalesStatus, string> = {
  [AfterSalesStatus.Pending]: '待审核',
  [AfterSalesStatus.Processing]: '处理中',
  [AfterSalesStatus.Refunding]: '退款审核中',
  [AfterSalesStatus.Refunded]: '已退款',
  [AfterSalesStatus.Completed]: '已完成',
  [AfterSalesStatus.Rejected]: '已拒绝',
};

/** 售后类型中文映射（与客户端共用同一口径） */
export const TYPE_LABEL: Record<AfterSalesType, string> = {
  [AfterSalesType.RefundOnly]: '仅退款',
  [AfterSalesType.ReturnRefund]: '退货退款',
  [AfterSalesType.Exchange]: '换货',
};

/**
 * 状态标签主色（与 styles/after-sales.css 中的 --as-status-* 变量保持一致，
 * 列表 tab、详情状态流转、退款审核均使用同一套色板）
 */
export const STATUS_COLOR: Record<AfterSalesStatus, string> = {
  [AfterSalesStatus.Pending]: '#ff8f1f',
  [AfterSalesStatus.Processing]: '#2f6bff',
  [AfterSalesStatus.Refunding]: '#7b61ff',
  [AfterSalesStatus.Refunded]: '#00b578',
  [AfterSalesStatus.Completed]: '#00a870',
  [AfterSalesStatus.Rejected]: '#f53f3f',
};

/** 列表页 tab key（与客户端售后状态口径一致的分组方式） */
export type AfterSalesTabKey = 'audit' | 'processing' | 'done';

/** tab -> 状态分组映射：待审核 / 处理中 / 已完成 */
export const TAB_STATUS_MAP: Record<AfterSalesTabKey, AfterSalesStatus[]> = {
  /** 待审核：新申请待审核 + 退款审核中 */
  audit: [AfterSalesStatus.Pending, AfterSalesStatus.Refunding],
  /** 处理中 */
  processing: [AfterSalesStatus.Processing],
  /** 已完成：已完成 + 已退款 + 已拒绝 */
  done: [
    AfterSalesStatus.Completed,
    AfterSalesStatus.Refunded,
    AfterSalesStatus.Rejected,
  ],
};

/** 商品信息 */
export interface AfterSalesGoods {
  id: string;
  title: string;
  sku: string;
  /** 商品图片 URL */
  image: string;
  /** 单价（单位：分） */
  price: number;
  quantity: number;
}

/** 退款信息（原路退回） */
export interface RefundInfo {
  /** 支付渠道，如 wechat / alipay */
  channel: string;
  /** 支付渠道中文名 */
  channelLabel: string;
  /** 脱敏后的收款账户（原路退回账户） */
  accountMasked: string;
  /** 退款金额（单位：分） */
  amount: number;
  /** 预计到账时间说明 */
  expectedArrival: string;
}

/** 操作记录 */
export interface AfterSalesRecord {
  time: number;
  text: string;
}

/** 售后单 */
export interface AfterSalesOrder {
  id: string;
  /** 售后单号 */
  afterSalesNo: string;
  /** 关联订单号 */
  orderNo: string;
  type: AfterSalesType;
  status: AfterSalesStatus;
  /** 售后原因（预设选项） */
  reason: string;
  /** 客户补充说明 */
  description: string;
  /** 凭证图片 URL 列表 */
  evidences: string[];
  /** 申请退款金额（单位：分） */
  applyAmount: number;
  /** 申请时间（毫秒时间戳） */
  applyTime: number;
  goods: AfterSalesGoods;
  /** 客户信息（手机号已脱敏） */
  customer: {
    name: string;
    phone: string;
  };
  /** 退款信息（涉及退款时存在） */
  refund?: RefundInfo;
  /** 售后拒绝理由（status = rejected 时存在） */
  rejectReason?: string;
  /** 退款驳回理由（退款审核被驳回时存在） */
  refundRejectReason?: string;
  /** 操作记录（时间倒序） */
  records: AfterSalesRecord[];
}

/** 审核动作 */
export type AuditAction = 'approve' | 'reject';

/** 退款审核动作 */
export type RefundAuditAction = 'approve' | 'reject';
