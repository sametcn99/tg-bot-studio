import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';

export const MAX_ATTACHMENT_BYTES = 50_000_000;

export function assertAttachmentSize(bytes: number): void {
  if (bytes > MAX_ATTACHMENT_BYTES) {
    throw new PayloadTooLargeException('Attachments can total up to 50 MB');
  }
}

export function parseAttachmentUpload(value: unknown) {
  const { fileName, data } = (value ?? {}) as Record<string, unknown>;
  if (
    typeof fileName !== 'string' ||
    !fileName.trim() ||
    /[\r\n\0]/.test(fileName) ||
    typeof data !== 'string'
  ) {
    throw new BadRequestException('Each attachment must have a file name and data');
  }

  const prefix = data.match(/^data:[^,]*;base64,/)?.[0] ?? '';
  const base64 = data.slice(prefix.length);
  assertAttachmentSize(Buffer.byteLength(base64, 'base64'));
  const bytes = Buffer.from(base64, 'base64');
  if (!bytes.length || bytes.toString('base64') !== base64) {
    throw new BadRequestException('Each attachment must contain valid, nonempty data');
  }
  return { fileName, data: bytes };
}

export function parseAlbumFiles(value: unknown) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 1 || value.length > 10) {
    throw new BadRequestException('An album must contain 2 to 10 files');
  }

  let size = 0;
  return value.map((file, position) => {
    const attachment = parseAttachmentUpload(file);
    size += attachment.data.length;
    assertAttachmentSize(size);
    return { position, ...attachment };
  });
}
