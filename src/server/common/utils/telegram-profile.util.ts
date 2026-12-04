import { telegramFileBytes } from './telegram-api.util';

const maxProfilePhotoBytes = 64 * 1024;
const profileTtlMs = 45_000;

export interface TelegramProfile {
  title: string;
  username: string | null;
  description: string | null;
  photo: string | null;
}

export function telegramProfilePhoto(bytes: Uint8Array): string | null {
  if (
    bytes.length < 4 ||
    bytes.length > maxProfilePhotoBytes ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[2] !== 0xff
  ) {
    return null;
  }
  return `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
}

export async function readTelegramProfilePhoto(token: string, path: string, signal: AbortSignal) {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of telegramFileBytes(token, path, signal)) {
    size += part.byteLength;
    if (size > maxProfilePhotoBytes) return null;
    parts.push(part);
  }
  return telegramProfilePhoto(Buffer.concat(parts, size));
}

export class TelegramProfileCache<T> {
  private readonly entries = new Map<string, { until: number; result: Promise<T | null> }>();

  constructor(private readonly capacity = 128) {}

  get(key: string, load: () => Promise<T | null>): Promise<T | null> {
    const now = Date.now();
    const cached = this.entries.get(key);
    if (cached && cached.until > now) return cached.result;

    this.entries.delete(key);
    const entry = {
      until: now + profileTtlMs,
      result: load()
        .catch(() => null)
        .then((result) => {
          if (!result) entry.until = Date.now() + 10_000;
          return result;
        }),
    };
    this.entries.set(key, entry);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
    return entry.result;
  }
}
