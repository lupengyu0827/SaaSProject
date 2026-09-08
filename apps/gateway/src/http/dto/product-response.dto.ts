/** 商家商品详情 OpenAPI 响应模型；运行时数据类型仍以 @saas/contracts 为准。 */
import type { ApiOkResponse } from '@nestjs/swagger';

export const merchantProductResponseOptions = {
  description: '商家商品详情（含全部入库媒体）',
  schema: {
    type: 'object',
    required: ['code', 'message', 'data', 'traceId'],
    properties: {
      code: { type: 'number', example: 0 },
      message: { type: 'string', example: 'ok' },
      traceId: {
        type: 'string',
        description: '端到端请求流水号',
        example: 'merchant-product-1725760800000-a1b2c3',
      },
      data: {
        type: 'object',
        description: 'ProductResponse；包含商家内部库位、入库人员快照和全部入库媒体',
        required: [
          'id',
          'name',
          'status',
          'variants',
          'images',
          'detailMedia',
          'storageLocation',
          'intakeSummary',
        ],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          status: { type: 'string', enum: ['draft', 'active', 'archived', 'sold'] },
          variants: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                stockQty: { type: 'integer', description: '在库总量（含已预留）' },
                lockedQty: { type: 'integer', description: '当前锁定数量' },
                availableStockQty: { type: 'integer', description: '当前可售数量' },
              },
            },
          },
          images: { type: 'array', items: { type: 'object' } },
          storageLocation: {
            type: 'string',
            nullable: true,
            description: '商家内部当前库位，消费者不可见',
            example: 'A-01-03',
          },
          appraiserName: {
            type: 'string',
            nullable: true,
            description: '列表兼容字段：鉴定人员姓名快照',
          },
          recyclingEmployeeName: {
            type: 'string',
            nullable: true,
            description: '列表兼容字段：回收人员姓名快照',
          },
          intakeSummary: {
            type: 'object',
            nullable: true,
            description: '商品入库时间以及鉴定、回收人员姓名快照',
            required: ['stockedAt', 'appraiser', 'recycler'],
            properties: {
              stockedAt: { type: 'string', format: 'date-time' },
              appraiser: {
                type: 'object',
                required: ['id', 'displayName'],
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  displayName: { type: 'string' },
                },
              },
              recycler: {
                type: 'object',
                nullable: true,
                required: ['id', 'displayName'],
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  displayName: { type: 'string' },
                },
              },
            },
          },
          detailMedia: {
            type: 'array',
            description: '商家可见的全部入库媒体，不受 public 可见性过滤',
            items: {
              type: 'object',
              required: ['assetId', 'type', 'url', 'mimeType', 'sortOrder', 'durationSeconds'],
              properties: {
                assetId: { type: 'string', format: 'uuid' },
                type: { type: 'string', enum: ['image', 'video'] },
                url: {
                  type: 'string',
                  example: '/api/media/public/assets/asset-id/content?tenantId=tenant-id',
                },
                mimeType: { type: 'string', example: 'video/mp4' },
                sortOrder: { type: 'integer', minimum: 0 },
                durationSeconds: { type: 'integer', nullable: true, example: 12 },
              },
            },
          },
        },
      },
    },
  },
} satisfies NonNullable<Parameters<typeof ApiOkResponse>[0]>;
