import { NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { extname } from 'node:path';

const previewMimeByExtension = new Map([
  ['.avif', 'image/avif'],
  ['.bmp', 'image/bmp'],
  ['.gif', 'image/gif'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.mp4', 'video/mp4'],
  ['.mov', 'video/quicktime'],
  ['.webm', 'video/webm'],
]);
const previewMimeTypes = new Set(previewMimeByExtension.values());

export function attachmentPreviewMime(fileName: string, mime?: string | null) {
  const declared = mime?.toLowerCase();
  return (
    previewMimeByExtension.get(extname(fileName).toLowerCase()) ??
    (declared && !extname(fileName) && previewMimeTypes.has(declared) ? declared : undefined)
  );
}

export function sendAttachmentPreview(
  res: Response,
  file: { fileName: string; mime?: string | null; data: Uint8Array } | null,
) {
  const mime = file && attachmentPreviewMime(file.fileName, file.mime);
  if (!file || !mime) throw new NotFoundException('Preview not found');
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'private, no-cache');
  return res.send(Buffer.from(file.data));
}
