import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  TelegramProfileCache,
  telegramProfilePhoto,
  type TelegramProfile,
} from '../../common/utils/telegram-profile.util';
import { loadGramjs, type GramjsClient, type GramjsKit } from './gramjs-loader';
import { MtprotoAuthService } from './mtproto-auth.service';
import { ScanAccountModel } from './scan-account.model';

type ScanChat = TelegramProfile & { id: string; type: 'group' | 'supergroup' | 'channel' };
interface ScanChatsPage {
  page: number;
  chats: ScanChat[];
  hasMore: boolean;
}
const pageSize = 8;

@Injectable()
export class ScanAccountProfilesService {
  private readonly profiles = new TelegramProfileCache<TelegramProfile>();
  private readonly pages = new TelegramProfileCache<ScanChatsPage>(24);

  constructor(
    private readonly accounts: ScanAccountModel,
    private readonly mtproto: MtprotoAuthService,
  ) {}

  async profile(botId: string, id: string): Promise<TelegramProfile | null> {
    const account = await this.requireAccount(botId, id);
    if (account.status !== 'active') return null;
    return this.profiles.get(`${botId}:${id}:${account.updatedAt}`, () =>
      this.withClient(account.sessionEnc, async (client, { Api }) => {
        const full = await client.invoke(
          new Api.users.GetFullUser({ id: new Api.InputUserSelf() }),
        );
        const user = full.users.find((item) => item instanceof Api.User && item.self);
        if (!(user instanceof Api.User)) return null;
        return {
          title: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || '',
          username: user.username ?? null,
          description: full.fullUser.about?.trim() || null,
          photo: user.photo ? await this.photo(client, user) : null,
        };
      }),
    );
  }

  async chats(botId: string, id: string, page: number): Promise<ScanChatsPage> {
    if (!Number.isSafeInteger(page * pageSize) || page < 0) {
      throw new BadRequestException('Invalid page');
    }
    const account = await this.requireAccount(botId, id);
    if (account.status !== 'active')
      throw new ServiceUnavailableException('Scan account session is inactive');

    const result = await this.pages.get(`${botId}:${id}:${account.updatedAt}:${page}`, () =>
      this.withClient(account.sessionEnc, async (client, { Api }) => {
        const entries = [];
        let index = 0;
        for await (const dialog of client.iterDialogs({ ignoreMigrated: true })) {
          const entity = dialog.entity;
          if (!(entity instanceof Api.Channel || entity instanceof Api.Chat) || !dialog.id)
            continue;
          if (entity instanceof Api.Channel && entity.left) continue;
          if (entity instanceof Api.Chat && (entity.left || entity.deactivated)) continue;
          if (index++ < page * pageSize) continue;
          entries.push({ id: dialog.id.toString(), entity });
          if (entries.length > pageSize) break;
        }

        const chats = await Promise.all(
          entries.slice(0, pageSize).map(async ({ id: chatId, entity }): Promise<ScanChat> => {
            const isChannel = entity instanceof Api.Channel;
            const fullChat = isChannel
              ? new Api.channels.GetFullChannel({ channel: entity })
              : new Api.messages.GetFullChat({ chatId: entity.id });
            const [details, photo] = await Promise.all([
              client
                .invoke(fullChat)
                .then((response) => response.fullChat.about?.trim() || null)
                .catch(() => null),
              entity.photo ? this.photo(client, entity) : null,
            ]);
            return {
              id: chatId,
              title: entity.title,
              type: isChannel ? (entity.broadcast ? 'channel' : 'supergroup') : 'group',
              username: isChannel ? (entity.username ?? null) : null,
              description: details,
              photo,
            };
          }),
        );
        return { page, chats, hasMore: entries.length > pageSize };
      }),
    );
    if (!result)
      throw new ServiceUnavailableException('Telegram chat profiles are temporarily unavailable');
    return result;
  }

  private async requireAccount(botId: string, id: string) {
    const account = await this.accounts.findById(botId, id);
    if (!account) throw new NotFoundException('Scan account not found');
    return account;
  }

  private async photo(
    client: GramjsClient,
    entity: Parameters<GramjsClient['downloadProfilePhoto']>[0],
  ) {
    const bytes = await client.downloadProfilePhoto(entity, { isBig: false }).catch(() => null);
    return Buffer.isBuffer(bytes) ? telegramProfilePhoto(bytes) : null;
  }

  private async withClient<T>(
    session: string,
    operation: (client: GramjsClient, gram: GramjsKit) => Promise<T>,
  ): Promise<T> {
    const gram = await loadGramjs();
    const deadline = AbortSignal.timeout(18_000);
    const opened = this.mtproto.clientFromSession(session, {
      timeout: 8,
      requestRetries: 1,
      floodSleepThreshold: 0,
    });
    const abort = Promise.withResolvers<never>();
    const onTimeout = () => abort.reject(deadline.reason);
    deadline.addEventListener('abort', onTimeout, { once: true });
    try {
      return await Promise.race([
        opened.then((client) => {
          deadline.throwIfAborted();
          return operation(client, gram);
        }),
        abort.promise,
      ]);
    } finally {
      deadline.removeEventListener('abort', onTimeout);
      void opened.then((client) => client.destroy()).catch(() => undefined);
    }
  }
}
