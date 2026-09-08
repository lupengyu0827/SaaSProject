/** Core 结构化访问日志：沿用 Gateway 透传的 requestId。 */
import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';

interface HttpRequest {
  method: string;
  path: string;
  header(name: string): string | undefined;
}

interface HttpResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
}

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('CoreHttp');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<HttpRequest>();
    const response = http.getResponse<HttpResponse>();
    const requestId = request.header('x-request-id') ?? crypto.randomUUID();
    response.setHeader('x-request-id', requestId);
    const startedAt = process.hrtime.bigint();
    const write = (statusCode: number, outcome: 'success' | 'error'): void => {
      this.logger.log(
        JSON.stringify({
          event: 'http_request',
          service: 'core',
          requestId,
          method: request.method,
          path: request.path,
          statusCode,
          outcome,
          durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
          tenantId: request.header('x-tenant-id') ?? null,
          actorId: request.header('x-actor-id') ?? null,
        }),
      );
    };
    return next.handle().pipe(
      tap({
        next: () => write(response.statusCode, 'success'),
        error: (error: unknown) =>
          write(error instanceof HttpException ? error.getStatus() : 500, 'error'),
      }),
    );
  }
}
