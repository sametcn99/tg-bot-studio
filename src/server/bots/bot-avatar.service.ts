import { Injectable } from '@nestjs/common';
import { BotModel } from './bot.model';
import { BotPoolService } from '../bot-engine/bot-pool.service';
import { createTelegramBot, telegramFileBytes } from '../common/utils/telegram-api.util';

const maxAvatarBytes = 1024 * 1024;
const ttl = 5 * 60_000;

interface AvatarCacheEntry {
  token: string;
  expiresAt: number;
  image: Promise<Buffer | null>;
}

@Injectable()
export class BotAvatarService {
  private readonly cache = new Map<string, AvatarCacheEntry>();

  constructor(
    private readonly bots: BotModel,
    private readonly pool: BotPoolService,
  ) {}

  async get(id: string): Promise<Buffer | null> {
    const bot = await this.bots.findById(id);
    if (!bot) return null;
    const now = Date.now();
    const cached = this.cache.get(id);
    if (cached?.token === bot.token && cached.expiresAt > now) return cached.image;

    const image = this.fetchAvatar(id, bot.token).catch(() => null);
    this.cache.set(id, { token: bot.token, expiresAt: now + ttl, image });
    if (this.cache.size > 64) {
      for (const [key, entry] of this.cache) {
        if (entry.expiresAt <= now) this.cache.delete(key);
      }
      const first = this.cache.keys().next().value;
      if (this.cache.size > 64 && first) this.cache.delete(first);
    }
    return image;
  }

  private async fetchAvatar(id: string, token: string): Promise<Buffer | null> {
    const bot = this.pool.getBot(id) ?? createTelegramBot(token);
    const signal = AbortSignal.timeout(6000);
    // grammY types Node signals through its abort-controller shim.
    const grammySignal = signal as unknown as Parameters<typeof bot.api.getMe>[0];
    const user = bot.isInited() ? bot.botInfo : await bot.api.getMe(grammySignal);
    const result = await bot.api.getUserProfilePhotos(user.id, { limit: 1 }, grammySignal);
    const sizes = result.photos[0] ?? [];
    const photo = sizes
      .filter((size) => !size.file_size || size.file_size <= maxAvatarBytes)
      .sort((a, b) => Math.abs(a.width - 160) - Math.abs(b.width - 160))[0];
    if (!photo) return null;
    const file = await bot.api.getFile(photo.file_id, grammySignal);
    if (!file.file_path) return null;

    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for await (const chunk of telegramFileBytes(token, file.file_path, signal)) {
      bytes += chunk.byteLength;
      if (bytes > maxAvatarBytes) return null;
      chunks.push(chunk);
    }
    const image = Buffer.concat(chunks, bytes);
    return image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff ? image : null;
  }
}
