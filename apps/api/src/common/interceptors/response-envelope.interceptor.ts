import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';

export const RAW_RESPONSE_KEY = 'propflow:raw_response';
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isRaw) {
      return next.handle();
    }

    return next.handle().pipe(
      map((payload) => {
        if (
          payload &&
          typeof payload === 'object' &&
          'success' in payload &&
          'data' in payload &&
          'error' in payload
        ) {
          return payload;
        }

        if (
          payload &&
          typeof payload === 'object' &&
          '__envelopeMeta' in payload &&
          'data' in payload
        ) {
          const wrapped = payload as { data: unknown; __envelopeMeta: Record<string, unknown> };
          return {
            success: true,
            data: wrapped.data,
            meta: wrapped.__envelopeMeta,
            error: null,
          };
        }

        return {
          success: true,
          data: payload ?? null,
          error: null,
        };
      }),
    );
  }
}
