import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Post,
  Put,
  Query,
  Req,
  Res,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { attachmentPreviewMime } from '../common/utils/attachment-preview.util';
import { telegramUploadLimit } from '../common/utils/telegram-api.util';
import { UploadsService, UPLOAD_CHUNK_SIZE, UPLOAD_LIMIT } from './uploads.service';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post()
  async create(@Body() body: Record<string, unknown>) {
    if (!body) throw new BadRequestException('File metadata is required');
    return {
      ...(await this.uploads.create(body)),
      chunkSize: UPLOAD_CHUNK_SIZE,
      maxSize: UPLOAD_LIMIT,
      telegramLimit: telegramUploadLimit(),
    };
  }

  @Get(':id')
  info(@Param('id', ParseUUIDPipe) id: string) {
    return this.uploads.get(id);
  }

  @Put(':id/chunk')
  async chunk(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('offset', ParseIntPipe) offset: number,
    @Req() request: Request,
  ) {
    if (!request.is('application/octet-stream')) throw new UnsupportedMediaTypeException();
    const declared = request.headers['content-length'];
    if (declared !== undefined && Number(declared) > UPLOAD_CHUNK_SIZE) {
      throw new PayloadTooLargeException('Upload chunk is too large');
    }
    return this.uploads.acceptChunk(id, offset, request.iterator({ destroyOnReturn: false }));
  }

  @Delete(':id')
  @HttpCode(204)
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.uploads.cancel(id);
  }

  @Get(':id/file')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('range') rangeHeader: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.uploads.requireComplete(id);
    const previewMime = attachmentPreviewMime(file.fileName, file.mime);
    const mime =
      previewMime?.startsWith('image/') && file.size > 10_000_000 ? undefined : previewMime;
    response.setHeader('Content-Type', mime ?? 'application/octet-stream');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    if (!mime) response.attachment(file.fileName).type('application/octet-stream');

    let start = 0;
    let end = file.size - 1;
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      if (!match || (!match[1] && !match[2])) {
        response.status(416).setHeader('Content-Range', `bytes */${file.size}`).end();
        return;
      }
      start = match[1] ? Number(match[1]) : Math.max(0, file.size - Number(match[2]));
      end = match[1] && match[2] ? Math.min(Number(match[2]), end) : end;
      if (start > end || start >= file.size) {
        response.status(416).setHeader('Content-Range', `bytes */${file.size}`).end();
        return;
      }
      response.status(206).setHeader('Content-Range', `bytes ${start}-${end}/${file.size}`);
    }
    response.setHeader('Accept-Ranges', 'bytes');
    response.setHeader('Content-Length', end - start + 1);
    await pipeline(Readable.from(this.uploads.read(file, start, end)), response).catch((error) => {
      if (!response.destroyed) throw error;
    });
  }
}
