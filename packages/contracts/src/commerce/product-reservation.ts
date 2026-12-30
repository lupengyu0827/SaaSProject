/**
 * 锁单（人工预留库存）契约。
 *
 * 与正式订单区分：ProductReservation 表达“商家人工为客户预留库存”的业务记录，
 * 库存锁定/解锁通过 inventory lock/unlock 流水关联（referenceId = reservation.id）。
 *
 * 状态机：active → converted | canceled | expired
 */

export type ProductReservationStatus = 'active' | 'converted' | 'canceled' | 'expired';

/** 锁定时的客户快照（锁定即定格，避免后续客户资料变更影响历史）。 */
export interface ProductReservationCustomerSnapshot {
  name?: string;
  phone?: string;
  note?: string;
}

/** 定金：商家登记口径，不代表平台实际收款。 */
export type ProductReservationDepositStatus = 'paid' | 'unpaid';

export interface ProductReservationProductSnapshot {
  id: string;
  name: string;
  code: string | null;
  primaryImage: string | null;
  minimumPrice: string;
  maximumPrice: string;
}

export interface ProductReservationResponse {
  id: string;
  tenantId: string;
  /** 业务可读编号，如 RES-20260908-0001。 */
  reservationNo: string;
  productId: string;
  variantId: string;
  quantity: number;
  status: ProductReservationStatus;
  /** 锁定人（Gateway 认证 actorId，禁止前端传 employeeId 冒充）。 */
  lockedBy: string;
  lockedByName: string | null;
  lockedAt: string;
  expiresAt: string | null;
  customerSnapshot: ProductReservationCustomerSnapshot | null;
  reason: string | null;
  /** 商家登记的定金金额（元），非平台实收。 */
  depositDeclaredAmount: string | null;
  depositStatus: ProductReservationDepositStatus | null;
  /** 预计成交时间。 */
  expectedDealAt: string | null;
  /** 销售人员（商户下员工，选填）。 */
  salespersonId?: string | null;
  salespersonName?: string | null;
  /** 预计成交金额（元），不填默认为 0。 */
  expectedDealAmount?: string | null;
  /** 收货地址（选填）。 */
  deliveryAddress?: string | null;
  /** 凭证媒体（图片 assetId 列表，锁定凭证，必填）。 */
  receiptMediaIds?: string[] | null;
  /** 转成交后的意图/订单关联（第一期可为空）。 */
  convertedIntentId: string | null;
  convertedOrderId: string | null;
  canceledAt: string | null;
  canceledBy: string | null;
  cancelReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** 商品快照，列表展示用（由服务端聚合，避免 N+1）。 */
  product: ProductReservationProductSnapshot | null;
}

export interface ProductReservationListQuery {
  productId?:string;
  page?: number;
  pageSize?: number;
  /** 商品名/描述/独立编码/系统编码。 */
  keyword?: string;
  categoryId?: string;
  status?: ProductReservationStatus | 'all';
  /** 锁定人过滤（服务端按 actorId 解析）。 */
  lockedBy?: string;
  depositStatus?: ProductReservationDepositStatus;
  /** 锁单时间范围（ISO 8601）。 */
  lockedStartAt?: string;
  lockedEndAt?: string;
  sortBy?: 'lockedAt' | 'expectedDealAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface ProductReservationSummary {
  /** 当前有效（active）锁单总数。 */
  activeCount: number;
  /** 当前用户（actorId）有效锁单数，即“我锁单数量”。 */
  myActiveCount: number;
  /** 定金未登记/未收的有效锁单数。 */
  depositPendingCount: number;
  /** 临近到期的有效锁单数（如 24 小时内到期）。 */
  expiringSoonCount: number;
}

export interface ProductReservationListResponse {
  list: ProductReservationResponse[];
  total: number;
  summary: ProductReservationSummary;
}

export interface CreateProductReservationRequest {
  idempotencyKey: string;
  productId: string;
  variantId: string;
  quantity: number;
  expiresAt?: string;
  customerSnapshot?: ProductReservationCustomerSnapshot;
  reason?: string;
  depositDeclaredAmount?: string;
  depositStatus?: ProductReservationDepositStatus;
  expectedDealAt?: string;
  /** 销售人员（商户下员工，选填）。 */
  salespersonId?: string;
  salespersonName?: string;
  /** 预计成交金额（元），不填默认为 0。 */
  expectedDealAmount?: string;
  /** 收货地址（选填）。 */
  deliveryAddress?: string;
  /** 凭证媒体 assetId 列表（锁定凭证，必填）。 */
  receiptMediaIds?: string[];
}

/** 修改锁单（乐观锁：version 必填）。 */
export interface UpdateProductReservationRequest {
  version: number;
  salespersonId?: string;
  salespersonName?: string;
  depositDeclaredAmount?: string;
  /** 预计成交金额（元）。 */
  expectedDealAmount?: string;
  deliveryAddress?: string;
  receiptMediaIds?: string[];
  reason?: string;
}

export interface CancelProductReservationRequest {
  version: number;
  reason: string;
}

export enum ProductReservationErrorCode {
  PRODUCT_NOT_FOUND = 40410,
  VARIANT_NOT_FOUND = 40411,
  RESERVATION_NOT_FOUND = 40420,
  INSUFFICIENT_STOCK = 40910,
  ALREADY_CONVERTED = 40911,
  ALREADY_CANCELED = 40912,
  ALREADY_EXPIRED = 40913,
  VERSION_CONFLICT = 40914,
}
