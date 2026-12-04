import { Injectable, NotFoundException } from '@nestjs/common';
import { BotPoolService } from '../../bot-engine/bot-pool.service';
import { BotModel } from '../../bots/bot.model';
import { createTelegramBot } from '../../common/utils/telegram-api.util';
import {
  readTelegramProfilePhoto,
  TelegramProfileCache,
  type TelegramProfile,
} from '../../common/utils/telegram-profile.util';
import { ChatConnectionModel } from './chat-connection.model';

@Injectable()
export class ConnectionProfileService {
  private readonly profiles = new TelegramProfileCache<TelegramProfile>();

  constructor(
    private readonly connections: ChatConnectionModel,
    private readonly bots: BotModel,
    private readonly pool: BotPoolService,
  ) {}

  async get(botId: string, id: string): Promise<TelegramProfile | null> {
    const [connection, bot] = await Promise.all([
      this.connections.findConnectionById(botId, id),
      this.bots.findById(botId),
    ]);
    if (!connection || !bot) throw new NotFoundException('Connection not found');
    return this.profiles.get(`${botId}:${id}:${connection.chatId}:${bot.updatedAt}`, async () => {
      const { api } = this.pool.getBot(botId) ?? createTelegramBot(bot.token);
      const signal = AbortSignal.timeout(6000);
      // grammY uses the Node abort-controller shim for its signal type.
      const apiSignal = signal as unknown as Parameters<typeof api.getMe>[0];
      const chat = await api.getChat(connection.chatId, apiSignal);
      if (chat.type === 'private') return null;
      const photo = chat.photo
        ? await api
            .getFile(chat.photo.small_file_id, apiSignal)
            .then((file) =>
              file.file_path ? readTelegramProfilePhoto(bot.token, file.file_path, signal) : null,
            )
            .catch(() => null)
        : null;
      return {
        title: chat.title,
        username: 'username' in chat ? (chat.username ?? null) : null,
        description: chat.description?.trim() || null,
        photo,
      };
    });
  }
}
