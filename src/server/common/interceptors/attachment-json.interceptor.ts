import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { json, type Request, type Response } from 'express';
import { MAX_ATTACHMENT_BYTES } from '../utils/attachment-upload.util';

// JSON carries uploads as base64. Leave room for a rule's settings and file names.
const attachmentJson = json({ limit: Math.ceil(MAX_ATTACHMENT_BYTES / 3) * 4 + 1024 * 1024 });

export function isAttachmentSaveRequest(method: string | undefined, url: string | undefined) {
  const path = url?.split('?', 1)[0] ?? '';
  const match = /^\/api\/bots\/[^/]+\/(?:autoresponders|scheduler\/posts)(?:\/([^/]+))?\/?$/i.exec(
    path,
  );
  if (!match) return false;
  return match[1] ? method === 'PATCH' : method === 'POST';
}

/** Parses larger request bodies on attachment writes after the JWT guard has accepted the caller. */
@Injectable()
export class AttachmentJsonInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    await new Promise<void>((resolve, reject) => {
      attachmentJson(http.getRequest<Request>(), http.getResponse<Response>(), (error) =>
        error ? reject(error) : resolve(),
      );
    });
    return next.handle();
  }
}
