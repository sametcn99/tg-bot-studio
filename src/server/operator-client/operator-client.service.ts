import { AuditService } from '../database/audit.service';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Bot, Context, InlineKeyboard } from 'grammy';
import { BotsService } from '../bots/bots.service';
import { PrismaService } from '../database/prisma.service';
import { allowedOperatorIds, operatorWebAppUrl } from './operator-access';
import { buttonLabel, categoryCounts, getPage } from './operator-view';
import { OperatorPreferencesService, validFavoriteModuleKey } from './operator-preferences';

type ActionType =
  | 'home'
  | 'bots'
  | 'status'
  | 'bot'
  | 'categories'
  | 'modules'
  | 'module'
  | 'preview-toggle'
  | 'confirm-toggle'
  | 'favorites'
  | 'favorite-toggle';

interface OperatorAction {
  type: ActionType;
  ownerId: number;
  expires: number;
  botId?: string;
  moduleKey?: string;
  category?: string;
  expected?: boolean;
  page?: number;
}

/**
 * Private native Telegram interface for the existing Studio server.
 * Every screen is rebuilt from the live BotsService; the chat is for safe
 * quick actions, while the Mini App hosts the entire existing dashboard.
 */
@Injectable()
export class OperatorClientService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OperatorClientService.name);
  private bot?: Bot;
  private readonly callbacks = new Map<string, OperatorAction>();

  constructor(
    private readonly bots: BotsService,
    private readonly prisma: PrismaService,
    private readonly preferences: OperatorPreferencesService,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit(): Promise<void> {
    const token = process.env.ADMIN_CLIENT_BOT_TOKEN?.trim();
    const allowed = allowedOperatorIds(process.env.ADMIN_CLIENT_USER_IDS);
    if (!token && allowed.size === 0) return;
    if (!token || allowed.size === 0) {
      this.logger.warn(
        'Operator bot disabled: both ADMIN_CLIENT_BOT_TOKEN and ADMIN_CLIENT_USER_IDS are required',
      );
      return;
    }

    const existing = await this.prisma.bot.findFirst({ where: { token }, select: { id: true } });
    if (existing) {
      this.logger.error(
        'Operator bot token belongs to a managed bot: use a separate BotFather token',
      );
      return;
    }

    const bot = new Bot(token);
    this.bot = bot;
    bot.catch((error) => this.logger.error('Operator update failed: ' + error.message));
    bot.use(async (ctx, next) => {
      // Private, allowlisted operators only. No data is sent to public chats.
      if (ctx.chat?.type !== 'private' || !ctx.from || !allowed.has(ctx.from.id)) return;
      await next();
    });

    bot.command('start', (ctx) => this.home(ctx));
    bot.command('help', (ctx) => this.home(ctx));
    bot.command('panel', (ctx) => this.home(ctx));
    bot.command('bots', (ctx) => this.showBots(ctx, 0));
    bot.command('status', (ctx) => this.showStatus(ctx));
    bot.command('favorites', (ctx) => this.showFavorites(ctx));
    bot.callbackQuery(/^op:[A-Za-z0-9_-]+$/, (ctx) => this.handleCallback(ctx));

    try {
      await bot.init();
      await bot.api.setMyCommands([
        { command: 'start', description: 'Management menu' },
        { command: 'bots', description: 'Live bot list' },
        { command: 'status', description: 'Live status and statistics' },
        { command: 'favorites', description: 'Favorite modules' },
        { command: 'panel', description: 'Full dashboard' },
        { command: 'help', description: 'Help' },
      ]);
      const url = operatorWebAppUrl();
      if (url) {
        // Bot API private-chat menu button is scoped per authorized user;
        // unapproved visitors never receive a dashboard launch shortcut.
        await Promise.all(
          [...allowed].map((id) =>
            bot.api
              .setChatMenuButton({
                chat_id: id,
                menu_button: { type: 'web_app', text: 'Dashboard', web_app: { url } },
              })
              .catch((error: unknown) => {
                this.logger.warn(
                  'Could not set operator menu button: ' +
                    (error instanceof Error ? error.message : String(error)),
                );
              }),
          ),
        );
      } else {
        this.logger.warn('Operator Mini App requires public HTTPS APP_URL');
      }
      void bot
        .start({ onStart: () => this.logger.log('Telegram operator interface is running') })
        .catch((error: unknown) =>
          this.logger.error(
            'Operator polling stopped: ' + (error instanceof Error ? error.message : String(error)),
          ),
        );
    } catch (error) {
      this.bot = undefined;
      this.logger.error(
        'Cannot start Telegram operator: ' +
          (error instanceof Error ? error.message : String(error)),
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.bot) return;
    try {
      if (this.bot.isRunning()) await this.bot.stop();
    } catch (error) {
      this.logger.warn(
        'Operator shutdown error: ' + (error instanceof Error ? error.message : String(error)),
      );
    }
    this.bot = undefined;
  }

  private callback(ownerId: number, action: Omit<OperatorAction, 'ownerId' | 'expires'>): string {
    const now = Date.now();
    if (this.callbacks.size > 1500) {
      for (const [key, entry] of this.callbacks) {
        if (entry.expires < now) this.callbacks.delete(key);
      }
      if (this.callbacks.size > 1500) this.callbacks.clear();
    }
    const nonce = randomBytes(9).toString('base64url');
    this.callbacks.set(nonce, { ...action, ownerId, expires: now + 15 * 60_000 });
    return 'op:' + nonce;
  }

  private mainKeyboard(ownerId: number): InlineKeyboard {
    const keyboard = new InlineKeyboard()
      .text('Bots', this.callback(ownerId, { type: 'bots', page: 0 }))
      .text('Status', this.callback(ownerId, { type: 'status' }))
      .row()
      .text('Favorites', this.callback(ownerId, { type: 'favorites' }));
    const app = operatorWebAppUrl();
    if (app) keyboard.row().webApp('Open full dashboard', app);
    return keyboard;
  }

  /** Edit menus in place, never send a new chat message for an unchanged state. */
  private async respond(ctx: Context, text: string, keyboard: InlineKeyboard): Promise<void> {
    if (ctx.callbackQuery?.message) {
      try {
        await ctx.editMessageText(text, { reply_markup: keyboard });
        return;
      } catch (error) {
        if (error instanceof Error && /message is not modified/i.test(error.message)) return;
        // Old/inaccessible messages can be replaced with one fresh reply.
      }
    }
    await ctx.reply(text, { reply_markup: keyboard });
  }

  private async home(ctx: Context): Promise<void> {
    // Telegram creates a private chat only after /start. Configure the native
    // menu button again at that moment if registration before /start failed.
    const webAppUrl = operatorWebAppUrl();
    if (webAppUrl && ctx.chat?.type === 'private') {
      await ctx.api
        .setChatMenuButton({
          chat_id: ctx.chat.id,
          menu_button: { type: 'web_app', text: 'Dashboard', web_app: { url: webAppUrl } },
        })
        .catch(() => undefined);
    }
    const all = await this.bots.findAll();
    const running = all.filter((bot) => bot.status === 'active').length;
    await this.respond(
      ctx,
      [
        'TG Bot Studio | Management',
        '',
        `Registered bots: ${all.length}`,
        `Running: ${running}`,
        '',
        'Use the buttons below. The full dashboard has all advanced settings.',
      ].join('\n'),
      this.mainKeyboard(ctx.from!.id),
    );
  }

  private async showBots(ctx: Context, page = 0): Promise<void> {
    const ownerId = ctx.from!.id;
    const all = await this.bots.findAll();
    const size = 7;
    const { current, pages } = getPage(all.length, page, size);
    const keyboard = new InlineKeyboard();
    for (const bot of all.slice(current * size, (current + 1) * size)) {
      keyboard
        .text(
          (bot.status === 'active' ? 'Active' : 'Off') + ' | ' + buttonLabel(bot.name, 30),
          this.callback(ownerId, { type: 'bot', botId: bot.id }),
        )
        .row();
    }
    if (current > 0) {
      keyboard.text('Previous page', this.callback(ownerId, { type: 'bots', page: current - 1 }));
    }
    if (current < pages - 1) {
      keyboard.text('Next page', this.callback(ownerId, { type: 'bots', page: current + 1 }));
    }
    keyboard
      .row()
      .text('Refresh', this.callback(ownerId, { type: 'bots', page: current }))
      .text('Home', this.callback(ownerId, { type: 'home' }));
    await this.respond(
      ctx,
      `TG Bot Studio bots: ${all.length}\nPage ${current + 1} of ${pages}\n\n` +
        (all.length
          ? 'Choose a bot to see details and modules.'
          : 'No bots yet. Add one from the full dashboard.'),
      keyboard,
    );
  }

  /** Favorites are an owner-specific view of the same live server catalog. */
  private async showFavorites(ctx: Context, botId?: string, page = 0): Promise<void> {
    const ownerId = ctx.from!.id;
    const settings = await this.preferences.get(ownerId);
    if (!botId) {
      const all = await this.bots.findAll();
      const { current, pages } = getPage(all.length, page, 7);
      const keyboard = new InlineKeyboard();
      for (const bot of all.slice(current * 7, (current + 1) * 7)) {
        keyboard
          .text(
            buttonLabel(bot.name, 35),
            this.callback(ownerId, {
              type: 'favorites',
              botId: bot.id,
              page: 0,
            }),
          )
          .row();
      }
      if (current > 0)
        keyboard.text('Previous', this.callback(ownerId, { type: 'favorites', page: current - 1 }));
      if (current < pages - 1)
        keyboard.text('Next', this.callback(ownerId, { type: 'favorites', page: current + 1 }));
      keyboard.row().text('Home', this.callback(ownerId, { type: 'home' }));
      await this.respond(
        ctx,
        settings.favoriteModules.length
          ? 'Your favorites\nChoose a bot to see its available modules.'
          : "No favorites yet. You can add them from a module's details.",
        keyboard,
      );
      return;
    }
    const bot = await this.bots.findOne(botId);
    const modules = (await this.bots.listModules(botId)).filter((item) =>
      settings.favoriteModules.includes(String(item.key)),
    );
    const { current, pages } = getPage(modules.length, page, 7);
    const keyboard = new InlineKeyboard();
    for (const module of modules.slice(current * 7, (current + 1) * 7)) {
      keyboard
        .text(
          buttonLabel(module.name, 35),
          this.callback(ownerId, {
            type: 'module',
            botId,
            moduleKey: String(module.key),
          }),
        )
        .row();
    }
    if (current > 0)
      keyboard.text(
        'Previous',
        this.callback(ownerId, { type: 'favorites', botId, page: current - 1 }),
      );
    if (current < pages - 1)
      keyboard.text(
        'Next',
        this.callback(ownerId, { type: 'favorites', botId, page: current + 1 }),
      );
    keyboard.row().text('Choose a bot', this.callback(ownerId, { type: 'favorites' }));
    await this.respond(
      ctx,
      'Favorites for «' +
        buttonLabel(bot.name, 50) +
        '»\n' +
        (modules.length ? 'Choose a module to manage it.' : 'This bot has no favorite modules.'),
      keyboard,
    );
  }

  private async showStatus(ctx: Context): Promise<void> {
    const all = await this.bots.findAll();
    const active = all.filter((bot) => bot.status === 'active').length;
    const subscribers = all.reduce((count, bot) => count + bot.subscribers, 0);
    const volume = all.reduce((count, bot) => count + bot.dailyVolume, 0);
    const lines = [
      'Live Studio status',
      '',
      `Bots: ${all.length}`,
      `Running bots: ${active}`,
      `Enabled modules: ${all.reduce((count, bot) => count + bot.activeModules, 0)}`,
      `Mini Apps: ${all.reduce((count, bot) => count + bot.miniApps, 0)}`,
      `Total users across bots: ${subscribers}`,
      `Messages recorded today: ${volume}`,
      '',
      'Open the dashboard for detailed reports.',
    ];
    await this.respond(ctx, lines.join('\n'), this.mainKeyboard(ctx.from!.id));
  }

  private async showBot(ctx: Context, botId: string): Promise<void> {
    const item = await this.bots.findOne(botId);
    const ownerId = ctx.from!.id;
    const keyboard = new InlineKeyboard()
      .text('Modules', this.callback(ownerId, { type: 'categories', botId, page: 0 }))
      .row()
      .text('Bot list', this.callback(ownerId, { type: 'bots', page: 0 }));
    const url = operatorWebAppUrl();
    if (url) {
      keyboard
        .row()
        .webApp(
          'Full settings and reports',
          new URL(`/bots/${encodeURIComponent(botId)}?tg_admin=1`, url).toString(),
        );
    }
    await this.respond(
      ctx,
      [
        'Bot details',
        '',
        buttonLabel(item.name, 80),
        item.username ? '@' + item.username : '',
        `Status: ${item.status}`,
        `Enabled modules: ${item.activeModules}`,
        `Mini Apps: ${item.miniApps}`,
        `Users: ${item.subscribers}`,
        `Messages today: ${item.dailyVolume}`,
      ]
        .filter(Boolean)
        .join('\n'),
      keyboard,
    );
  }

  private async showCategories(ctx: Context, botId: string, page = 0): Promise<void> {
    const modules = await this.bots.listModules(botId);
    const categories = categoryCounts(modules);
    const size = 8;
    const { current, pages } = getPage(categories.length, page, size);
    const ownerId = ctx.from!.id;
    const keyboard = new InlineKeyboard()
      .text(
        `All modules (${modules.length})`,
        this.callback(ownerId, { type: 'modules', botId, page: 0 }),
      )
      .row();
    for (const counts of categories.slice(current * size, (current + 1) * size)) {
      const category = counts.name;
      keyboard
        .text(
          `${buttonLabel(category, 22)} · ${counts.enabled}/${counts.count}`,
          this.callback(ownerId, { type: 'modules', botId, category, page: 0 }),
        )
        .row();
    }
    if (current > 0) {
      keyboard.text(
        'Previous',
        this.callback(ownerId, { type: 'categories', botId, page: current - 1 }),
      );
    }
    if (current < pages - 1) {
      keyboard.text(
        'Next',
        this.callback(ownerId, { type: 'categories', botId, page: current + 1 }),
      );
    }
    keyboard.row().text('Back to bot', this.callback(ownerId, { type: 'bot', botId }));
    await this.respond(
      ctx,
      `Module categories\n${modules.length} modules loaded\n\n` +
        'Choose a category. Counts show enabled modules out of the total.',
      keyboard,
    );
  }

  private async showModules(
    ctx: Context,
    botId: string,
    page = 0,
    category?: string,
  ): Promise<void> {
    const bot = await this.bots.findOne(botId);
    const all = await this.bots.listModules(botId);
    const modules = category
      ? all.filter((module) => String(module.category || 'Other') === category)
      : all;
    const size = 7;
    const { current, pages } = getPage(modules.length, page, size);
    const ownerId = ctx.from!.id;
    const keyboard = new InlineKeyboard();
    for (const module of modules.slice(current * size, (current + 1) * size)) {
      keyboard
        .text(
          (module.isEnabled ? 'Active' : 'Off') + ' | ' + buttonLabel(module.name),
          this.callback(ownerId, {
            type: 'module',
            botId,
            moduleKey: String(module.key),
            page: current,
            category,
          }),
        )
        .row();
    }
    if (current > 0) {
      keyboard.text(
        'Previous',
        this.callback(ownerId, { type: 'modules', botId, page: current - 1, category }),
      );
    }
    if (current < pages - 1) {
      keyboard.text(
        'Next',
        this.callback(ownerId, { type: 'modules', botId, page: current + 1, category }),
      );
    }
    keyboard
      .row()
      .text('Categories', this.callback(ownerId, { type: 'categories', botId, page: 0 }));
    await this.respond(
      ctx,
      `Modules for «${buttonLabel(bot.name, 45)}»\n${category ? category + '\n' : ''}Page ${current + 1} of ${pages}\n\n` +
        (modules.length ? 'Choose a module to see its details.' : 'This category has no modules.'),
      keyboard,
    );
  }

  private async showModule(ctx: Context, action: OperatorAction): Promise<void> {
    const { botId, moduleKey, page, category } = action;
    if (!botId || !moduleKey) return;
    const modules = await this.bots.listModules(botId);
    const module = modules.find((item) => item.key === moduleKey);
    if (!module) {
      await this.showModules(ctx, botId, page, category);
      return;
    }
    const ownerId = ctx.from!.id;
    const favorite = (await this.preferences.get(ownerId)).favoriteModules.includes(moduleKey);
    const keyboard = new InlineKeyboard()
      .text(
        module.isEnabled ? 'Disable' : 'Enable',
        this.callback(ownerId, {
          type: 'preview-toggle',
          botId,
          moduleKey,
          expected: Boolean(module.isEnabled),
          page,
          category,
        }),
      )
      .row();
    if (validFavoriteModuleKey(moduleKey)) {
      keyboard
        .text(
          favorite ? 'Remove from favorites' : 'Add to favorites',
          this.callback(ownerId, { type: 'favorite-toggle', botId, moduleKey, page, category }),
        )
        .row();
    }
    keyboard.text(
      'Back to list',
      this.callback(ownerId, { type: 'modules', botId, page, category }),
    );
    const url = operatorWebAppUrl();
    if (url) {
      keyboard
        .row()
        .webApp(
          'Advanced settings in the Mini App',
          new URL(
            `/bots/${encodeURIComponent(botId)}/m/${encodeURIComponent(moduleKey)}?tg_admin=1`,
            url,
          ).toString(),
        );
    }
    await this.respond(
      ctx,
      [
        buttonLabel(module.name, 80),
        '',
        `Status: ${module.isEnabled ? 'Active' : 'Disabled'}`,
        `Category: ${buttonLabel(module.category, 55)}`,
        '',
        buttonLabel(module.description, 380),
        '',
        'Open the dashboard for advanced configuration.',
      ].join('\n'),
      keyboard,
    );
  }

  private async previewToggle(ctx: Context, action: OperatorAction): Promise<void> {
    const { botId, moduleKey, expected } = action;
    if (!botId || !moduleKey || expected === undefined) return;
    const modules = await this.bots.listModules(botId);
    const module = modules.find((item) => item.key === moduleKey);
    if (!module || Boolean(module.isEnabled) !== expected) {
      await ctx.reply('The module state changed. Reopen the bot menu and try again.');
      return;
    }
    const ownerId = ctx.from!.id;
    const keyboard = new InlineKeyboard()
      .text('Confirm change', this.callback(ownerId, { ...action, type: 'confirm-toggle' }))
      .row()
      .text('Cancel', this.callback(ownerId, { ...action, type: 'module' }));
    await this.respond(
      ctx,
      `Confirm module change\n\n«${buttonLabel(module.name, 80)}» · ${expected ? 'Disable' : 'Enable'}?\n\n` +
        'This action reloads the bot engine.',
      keyboard,
    );
  }

  private async confirmToggle(ctx: Context, action: OperatorAction): Promise<void> {
    const { botId, moduleKey, expected } = action;
    if (!botId || !moduleKey || expected === undefined) return;
    const modules = await this.bots.listModules(botId);
    const module = modules.find((item) => item.key === moduleKey);
    if (!module || Boolean(module.isEnabled) !== expected) {
      await ctx.reply('The module state has changed. Check and try again.');
      return;
    }
    await this.bots.updateModule(botId, moduleKey, { isEnabled: !expected });
    this.audit.log('operator.module.update', {
      operatorId: ctx.from?.id,
      botId,
      moduleKey,
      isEnabled: !expected,
    });
    await this.showModule(ctx, action);
  }

  private async handleCallback(ctx: Context): Promise<void> {
    const data = ctx.callbackQuery?.data ?? '';
    const key = data.startsWith('op:') ? data.slice(3) : '';
    const action = this.callbacks.get(key);
    if (!action || action.ownerId !== ctx.from!.id || action.expires < Date.now()) {
      await ctx.answerCallbackQuery({
        text: 'This button has expired. Send /start again.',
        show_alert: true,
      });
      return;
    }
    if (action.type === 'confirm-toggle' || action.type === 'favorite-toggle')
      this.callbacks.delete(key);
    // Telegram requires a timely callback answer; the data fetch can then run.
    await ctx.answerCallbackQuery();
    try {
      switch (action.type) {
        case 'home':
          await this.home(ctx);
          break;
        case 'bots':
          await this.showBots(ctx, action.page);
          break;
        case 'status':
          await this.showStatus(ctx);
          break;
        case 'favorites':
          await this.showFavorites(ctx, action.botId, action.page);
          break;
        case 'favorite-toggle':
          if (action.botId && action.moduleKey) {
            const modules = await this.bots.listModules(action.botId);
            if (modules.some((module) => module.key === action.moduleKey)) {
              await this.preferences.toggleFavorite(ctx.from!.id, action.moduleKey);
            }
            await this.showModule(ctx, action);
          }
          break;
        case 'bot':
          if (action.botId) await this.showBot(ctx, action.botId);
          break;
        case 'categories':
          if (action.botId) await this.showCategories(ctx, action.botId, action.page);
          break;
        case 'modules':
          if (action.botId) await this.showModules(ctx, action.botId, action.page, action.category);
          break;
        case 'module':
          await this.showModule(ctx, action);
          break;
        case 'preview-toggle':
          await this.previewToggle(ctx, action);
          break;
        case 'confirm-toggle':
          await this.confirmToggle(ctx, action);
          break;
      }
    } catch (error) {
      this.logger.warn(
        'Operator action failed: ' + (error instanceof Error ? error.message : String(error)),
      );
      await ctx.reply('The action failed. Try again or open the full dashboard.');
    }
  }
}
