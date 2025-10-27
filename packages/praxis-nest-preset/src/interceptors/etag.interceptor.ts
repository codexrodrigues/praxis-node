import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import crypto from 'crypto';
import { ifNoneMatchStrongEquals } from '../http/if-none-match';

function strongEtag(value: any): string {
  const json = typeof value === 'string' ? value : JSON.stringify(value);
  const hash = crypto.createHash('sha256').update(json).digest('hex');
  return `"${hash}"`;
}

@Injectable()
export class ETagInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const res = context.switchToHttp().getResponse();
    const req = context.switchToHttp().getRequest();

    return next.handle().pipe(
      map((body) => {
        // If controller already set ETag, respect it and do not override
        const existing = res.getHeader('ETag');
        if (existing) {
          return body;
        }

        const etag = strongEtag(body);
        const inm: string | undefined = req.header('if-none-match');
        if (ifNoneMatchStrongEquals(inm, etag)) {
          res.setHeader('ETag', etag);
          res.setHeader('X-Schema-Hash', etag.replace(/\"/g, ''));
          res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
          res.setHeader('Vary', 'Accept-Encoding');
          res.status(304);
          return undefined;
        }

        res.setHeader('ETag', etag);
        res.setHeader('X-Schema-Hash', etag.replace(/\"/g, ''));
        res.setHeader('Access-Control-Expose-Headers', 'ETag,X-Schema-Hash');
        res.setHeader('Vary', 'Accept-Encoding');
        return body;
      }),
    );
  }
}

export const buildStrongEtag = strongEtag;
