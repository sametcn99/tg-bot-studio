import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export function parseAlbumFiles(
  value: unknown,
): Prisma.AutoresponderAlbumFileCreateWithoutAutoresponderInput[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 1 || value.length > 10) {
    throw new BadRequestException('An album must contain 2 to 10 files');
  }

  return value.map((file, position) => {
    const { fileName, data } = (file ?? {}) as Record<string, unknown>;
    if (
      typeof fileName !== 'string' ||
      !fileName.trim() ||
      /[\r\n\0]/.test(fileName) ||
      typeof data !== 'string'
    ) {
      throw new BadRequestException('Each album file must have a file name and data');
    }

    const base64 = data.replace(/^data:[^,]*;base64,/, '');
    const bytes = Buffer.from(base64, 'base64');
    if (!bytes.length || bytes.toString('base64') !== base64) {
      throw new BadRequestException('Each album file must contain valid, nonempty data');
    }
    return { position, fileName, data: bytes };
  });
}
