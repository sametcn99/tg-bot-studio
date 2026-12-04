import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';

const gameDirectory = () => resolve(process.env.DATA_DIR || 'data', 'ai-games');
const gameId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const limit = 64 * 1024;
const lifetime = 7 * 86_400_000;

function gameOrigin(origin: string | undefined): URL | undefined {
  try {
    const url = new URL(origin ?? '');
    const studio = process.env.APP_URL ? new URL(process.env.APP_URL) : undefined;
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash &&
      url.hostname !== studio?.hostname
    )
      return url;
  } catch {
    return undefined;
  }
}

export async function pruneGames(cutoff = Date.now() - lifetime): Promise<number> {
  const directory = gameDirectory();
  const entries = await readdir(directory).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  let removed = 0;
  for (const id of entries) {
    if (!gameId.test(id)) continue;
    const file = resolve(directory, id);
    try {
      if ((await stat(file)).mtimeMs >= cutoff) continue;
      await unlink(file);
      removed++;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  return removed;
}

export async function publishGame(html: string, origin: string) {
  const base = gameOrigin(origin);
  if (!base || Buffer.byteLength(html) > limit) throw new Error('Invalid game publication');
  const id = randomUUID();
  await mkdir(gameDirectory(), { recursive: true });
  await writeFile(resolve(gameDirectory(), id), html, { flag: 'wx', mode: 0o600 });
  return new URL('/api/ai-games/' + id, base.href).href;
}

@Controller('ai-games')
export class AiGamesController {
  @Public()
  @Get(':id')
  async play(@Param('id') id: string, @Res() res: Response) {
    const origin = gameOrigin(process.env.AI_GAME_ORIGIN);
    if (!origin || res.req.hostname !== origin.hostname || !gameId.test(id)) {
      throw new NotFoundException();
    }
    const file = resolve(gameDirectory(), id);
    const metadata = await stat(file).catch((error) => {
      if (error.code === 'ENOENT') throw new NotFoundException();
      throw error;
    });
    if (!metadata.isFile() || metadata.size > limit || metadata.mtimeMs < Date.now() - lifetime) {
      throw new NotFoundException();
    }
    const html = await readFile(file, 'utf8').catch((error) => {
      if (error.code === 'ENOENT') throw new NotFoundException();
      throw error;
    });
    const escaped = html.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    res.set(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com/ajax/libs/; style-src 'unsafe-inline'; img-src data:; media-src data:; frame-src about:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
    );
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Cache-Control', 'no-store');
    return res
      .type('html')
      .send(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Generated game</title><style>body{margin:0}iframe{display:block;border:0;width:100vw;height:100dvh}</style><iframe title="Generated game" sandbox="allow-scripts" srcdoc="' +
          escaped +
          '"></iframe></html>',
      );
  }
}
