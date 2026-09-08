/** Gateway 结构化访问日志：在鉴权前建立 requestId，覆盖 Guard 拒绝与业务响应。 */
import { Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';

import type { SaasRequest } from '../pipeline/request-context.js';
import { resolveTraceId } from './request-trace.js';

@Injectable()
export class RequestLoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('GatewayHttp');

  use(request: SaasRequest, response: Response, next: NextFunction): void {
    const requestId = resolveTraceId(request, response);
    const startedAt = process.hrtime.bigint();
    response.once('finish', () => {
      this.logger.log(
        JSON.stringify({
          event: 'http_request',
          service: 'gateway',
          requestId,
          method: request.method,
          path: request.path,
          statusCode: response.statusCode,
          outcome: response.statusCode < 400 ? 'success' : 'error',
          durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
          tenantId: request.tenantId ?? null,
          actorId: request.actor?.id ?? null,
          ip: request.ip,
        }),
      );
    });
    next();
  }
}
