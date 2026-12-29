/** 锁单 OpenAPI 响应模型；金额均为字符串，定金仅为商家登记口径。 */
import type { ApiOkResponse } from '@nestjs/swagger';

type ResponseSchema = Extract<
  NonNullable<Parameters<typeof ApiOkResponse>[0]>,
  { schema: unknown }
>['schema'];

const reservationSchema: ResponseSchema = {
  type: 'object',
  required: [
    'id',
    'tenantId',
    'reservationNo',
    'productId',
    'variantId',
    'quantity',
    'status',
    'lockedBy',
    'lockedByName',
    'lockedAt',
    'expiresAt',
    'customerSnapshot',
    'reason',
    'depositDeclaredAmount',
    'depositStatus',
    'expectedDealAt',
    'version',
    'createdAt',
    'updatedAt',
    'product',
  ],
  properties: {
    id: { type: 'string', format: 'uuid' },
    tenantId: { type: 'string', format: 'uuid' },
    reservationNo: { type: 'string', example: 'RES-1725760800000-A1B2C3D4' },
    productId: { type: 'string', format: 'uuid' },
    variantId: { type: 'string', format: 'uuid' },
    quantity: { type: 'integer', minimum: 1 },
    status: { type: 'string', enum: ['active', 'converted', 'canceled', 'expired'] },
    lockedBy: { type: 'string', format: 'uuid' },
    lockedByName: { type: 'string', nullable: true },
    lockedAt: { type: 'string', format: 'date-time' },
    expiresAt: { type: 'string', format: 'date-time', nullable: true },
    customerSnapshot: { type: 'object', nullable: true },
    reason: { type: 'string', nullable: true },
    depositDeclaredAmount: {
      type: 'string',
      nullable: true,
      example: '500.00',
      description: '商家登记金额，不代表平台实收',
    },
    depositStatus: { type: 'string', enum: ['paid', 'unpaid'], nullable: true },
    expectedDealAt: { type: 'string', format: 'date-time', nullable: true },
    salespersonId: { type: 'string', format: 'uuid', nullable: true },
    salespersonName: { type: 'string', nullable: true },
    expectedDealAmount: { type: 'string', nullable: true, example: '12800.00' },
    deliveryAddress: { type: 'string', nullable: true },
    receiptMediaIds: {
      type: 'array',
      nullable: true,
      items: { type: 'string', format: 'uuid' },
    },
    convertedIntentId: { type: 'string', format: 'uuid', nullable: true },
    convertedOrderId: { type: 'string', format: 'uuid', nullable: true },
    canceledAt: { type: 'string', format: 'date-time', nullable: true },
    canceledBy: { type: 'string', format: 'uuid', nullable: true },
    cancelReason: { type: 'string', nullable: true },
    version: { type: 'integer', minimum: 0 },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    product: {
      type: 'object',
      nullable: true,
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        code: { type: 'string', nullable: true },
        primaryImage: { type: 'string', nullable: true },
        minimumPrice: { type: 'string', example: '12800.00' },
        maximumPrice: { type: 'string', example: '12800.00' },
      },
    },
  },
};

const envelope = (data: ResponseSchema): ResponseSchema => ({
  type: 'object',
  required: ['code', 'message', 'data', 'traceId'],
  properties: {
    code: { type: 'number', example: 0 },
    message: { type: 'string', example: 'ok' },
    traceId: { type: 'string', description: '端到端请求流水号' },
    data,
  },
});

export const productReservationResponseOptions = {
  description: '锁单详情；定金为商家登记，不代表平台收款',
  schema: envelope(reservationSchema),
} satisfies NonNullable<Parameters<typeof ApiOkResponse>[0]>;

export const productReservationListResponseOptions = {
  description: '锁单分页与当前租户聚合计数',
  schema: envelope({
    type: 'object',
    required: ['list', 'total', 'summary'],
    properties: {
      list: { type: 'array', items: reservationSchema },
      total: { type: 'integer', minimum: 0 },
      summary: {
        type: 'object',
        required: ['activeCount', 'myActiveCount', 'depositPendingCount', 'expiringSoonCount'],
        properties: {
          activeCount: { type: 'integer', description: '当前有效锁单总数' },
          myActiveCount: { type: 'integer', description: '当前登录员工的有效锁单数' },
          depositPendingCount: { type: 'integer', description: '未登记或未收定金的有效锁单数' },
          expiringSoonCount: { type: 'integer', description: '24 小时内到期的有效锁单数' },
        },
      },
    },
  }),
} satisfies NonNullable<Parameters<typeof ApiOkResponse>[0]>;

export const productReservationConflictOptions = {
  description:
    '锁单冲突：40910 库存不足；40911 已转成交；40912 已取消；40913 已过期；40914 版本冲突；40915 幂等键冲突',
};
