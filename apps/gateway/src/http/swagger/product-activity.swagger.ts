import { applyDecorators } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiParam } from '@nestjs/swagger';

/** 商品经营活动接口文档；业务 Controller 仅引用组合装饰器。 */
export function ApiProductActivities(): MethodDecorator {
  return applyDecorators(
    ApiParam({ name: 'id', type: String, format: 'uuid', description: '商品 ID' }),
    ApiOkResponse({
      description: '商品经营活动；summary 由后端生成，可直接展示',
      schema: {
        type: 'object',
        required: ['code', 'message', 'data', 'traceId'],
        properties: {
          code: { type: 'number', example: 0 },
          message: { type: 'string', example: 'ok' },
          traceId: { type: 'string', description: '端到端请求流水号' },
          data: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'type', 'actor', 'occurredAt', 'summary'],
              properties: {
                id: { type: 'string', example: 'audit:1024' },
                type: {
                  type: 'string',
                  enum: [
                    'product_created',
                    'product_updated',
                    'media_added',
                    'price_changed',
                    'inventory_locked',
                    'inventory_unlocked',
                    'reservation_created',
                    'reservation_canceled',
                    'published',
                    'unlisted',
                    'relisted',
                    'sold',
                  ],
                },
                actor: {
                  type: 'object',
                  required: ['id', 'displayName'],
                  properties: {
                    id: { type: 'string', format: 'uuid', nullable: true },
                    displayName: { type: 'string', nullable: true },
                  },
                },
                occurredAt: { type: 'string', format: 'date-time' },
                summary: { type: 'string', example: '林晓 创建锁单（RES-20260908-A1B2）' },
                requestId: { type: 'string', description: '关联运维日志的请求 ID' },
                metadata: { type: 'object', additionalProperties: true },
              },
            },
          },
        },
      },
    }),
    ApiNotFoundResponse({ description: '商品不存在或不属于当前租户' }),
  );
}
