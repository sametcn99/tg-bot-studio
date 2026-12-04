import type { ArgumentsHost } from '@nestjs/common';
import { expect, mock, test } from 'bun:test';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { isAttachmentSaveRequest } from '../common/interceptors/attachment-json.interceptor';
import { assertAttachmentSize, MAX_ATTACHMENT_BYTES } from '../common/utils/attachment-upload.util';

test('routes only the attachment save requests to the larger authenticated parser', () => {
  expect(isAttachmentSaveRequest('POST', '/api/bots/bot/autoresponders')).toBe(true);
  expect(isAttachmentSaveRequest('PATCH', '/api/bots/bot/autoresponders/id/?x=1')).toBe(true);
  expect(isAttachmentSaveRequest('POST', '/api/bots/bot/scheduler/posts/')).toBe(true);
  expect(isAttachmentSaveRequest('PATCH', '/api/bots/bot/scheduler/posts/id')).toBe(true);
  expect(isAttachmentSaveRequest('GET', '/api/bots/bot/autoresponders')).toBe(false);
  expect(isAttachmentSaveRequest('PATCH', '/api/bots/bot/autoresponders/id/media')).toBe(false);
  expect(isAttachmentSaveRequest('POST', '/api/auth/login')).toBe(false);
});

test('returns 413 and a localizable code for rejected JSON and oversized uploads', () => {
  const json = mock((_body: unknown) => undefined);
  const status = mock((_statusCode: number) => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as ArgumentsHost;
  const filter = new HttpExceptionFilter();
  const parserError = Object.assign(new Error('request entity too large'), {
    type: 'entity.too.large',
  });
  filter.catch(parserError, host);
  expect(status).toHaveBeenCalledWith(413);
  expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: 'PAYLOAD_TOO_LARGE' }));

  expect(() => assertAttachmentSize(MAX_ATTACHMENT_BYTES)).not.toThrow();
  expect(() => assertAttachmentSize(MAX_ATTACHMENT_BYTES + 1)).toThrow('50 MB');
});

test('returns 400 for malformed JSON without echoing the submitted body', () => {
  const json = mock((_body: unknown) => undefined);
  const status = mock((_statusCode: number) => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as ArgumentsHost;
  const parserError = Object.assign(new Error('invalid input containing user data'), {
    type: 'entity.parse.failed',
    body: 'private payload',
  });
  new HttpExceptionFilter().catch(parserError, host);
  expect(status).toHaveBeenCalledWith(400);
  expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Malformed request body' }));
  expect(JSON.stringify(json.mock.calls)).not.toContain('private payload');
});
