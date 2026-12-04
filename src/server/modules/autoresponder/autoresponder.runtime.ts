import { Injectable, Logger } from '@nestjs/common';
import { InlineKeyboard, InputFile, type Context } from 'grammy';
import { BotModuleHandler, type ModuleRuntimeContext } from '../../bot-engine/bot-module-handler';
import { ModuleHandlerRegistry } from '../../bot-engine/module-handler-registry';
import {
  AutoresponderService,
  splitTriggers,
  type AutoresponderRow,
} from './autoresponder.service';
import { BotModel } from '../../bots/bot.model';
import { AdminGateService } from '../../bot-engine/admin-gate.service';
import { BotI18nService } from '../../bot-engine/bot-i18n.service';
import { renderTemplate, type TemplateContext } from '../../common/utils/template.util';
import { normalizeText } from '../../common/utils/telegram-text.util';
import { getUploadId } from '../../uploads/uploads.service';
import { attachmentPreviewMime } from '../../common/utils/attachment-preview.util';
import { safeJsonParse } from '../../common/utils/json.util';

/**
 * Button descriptor for autoresponder replies.
 * @interface ReplyButton
 * @property {string} text - Inline button label.
 * @property {string} url - Inline button target URL.
 */
interface ReplyButton {
  text: string;
  url: string;
}

type SentMessage = { message_id: number };

/**
 * Runtime for the Custom Commands & Auto-Responder module (v2, reference
 * filters/notes parity): rules now work in groups too, scoped globally
 * (chatId null) or per chat, with keyword/command/hashtag/prefix/exact
 * matching modes, admin-only visibility, #hashtag note triggers, and
 * comma-separated multi-trigger lists per rule.
 */
@Injectable()
export class AutoresponderRuntime extends BotModuleHandler {
  private readonly logger = new Logger(AutoresponderRuntime.name);
  /** Registry key of the module. */
  readonly moduleKey = 'autoresponder';

  /** Last sent bot response message id per (botId:ruleId:chatId) for deletePreviousResponse. */
  private readonly lastResponses = new Map<string, number[]>();

  /**
   * @param {AutoresponderService} service - Rule CRUD service.
   * @param {BotModel} botModel - Bot domain model.
   * @param {AdminGateService} adminGate - Telegram permission gate.
   * @param {BotI18nService} i18n - Bot-reply localization.
   * @param {ModuleHandlerRegistry} registry - Handler registry (self sign-up).
   */
  constructor(
    private readonly service: AutoresponderService,
    private readonly botModel: BotModel,
    private readonly adminGate: AdminGateService,
    private readonly i18n: BotI18nService,
    registry: ModuleHandlerRegistry,
  ) {
    super();
    registry.register(this);
  }

  /**
   * Attaches command and keyword matching middleware to the bot.
   * @param {ModuleRuntimeContext} ctx - Runtime context with bot and config.
   * @returns {void}
   */
  register(ctx: ModuleRuntimeContext): void {
    const { bot } = ctx;

    bot.on(['message:text', 'channel_post:text'], async (update, next) => {
      try {
        await this.handleTextMessage(ctx, update);
      } catch (err) {
        this.logger.warn(
          `Autoresponder message handling failed for bot ${ctx.botId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        await next();
      }
    });
  }

  /**
   * Runs keyword/command rule matching for one text message.
   * @param {ModuleRuntimeContext} ctx - Runtime context with bot and config.
   * @param {Context} update - grammY context.
   * @returns {Promise<void>} Resolves once handled.
   */
  private async handleTextMessage(ctx: ModuleRuntimeContext, update: Context): Promise<void> {
    const { bot } = ctx;
    const chatType = update.chat?.type;
    const isPrivate = chatType === 'private';
    const isGroup = chatType === 'supergroup' || chatType === 'group';
    const isChannel = chatType === 'channel';
    if (!isPrivate && !isGroup && !isChannel) return;
    const text = (update.msg?.text ?? '').trim();
    if (!text) return;
    const from = update.from;
    if (from && from.id === bot.botInfo?.id) return;

    const chatId = String(update.chat!.id);
    const senderChat = update.senderChat ?? update.msg?.sender_chat;
    const isAnonAdmin =
      Boolean(senderChat) ||
      (from ? this.adminGate.isAnonymousAdmin(from.id, Number(chatId)) : false);

    // Drop other 3rd-party bots in groups, but keep Telegram's anonymous admin and channel senders
    if (from && from.is_bot && isGroup && !isAnonAdmin) return;

    const senderTitle =
      senderChat?.title ||
      (!isAnonAdmin && from?.first_name ? from.first_name : '') ||
      update.chat?.title ||
      '';
    const senderUsername =
      senderChat?.username || (!isAnonAdmin && from?.username ? from.username : '') || '';

    const templateCtx: TemplateContext = {
      first_name: senderTitle,
      last_name: from?.last_name ?? '',
      username: senderUsername,
      user_id: from?.id ?? senderChat?.id ?? 0,
      mention: senderUsername
        ? `@${senderUsername}`
        : !isAnonAdmin && from
          ? `<a href="tg://user?id=${from.id}">${from.first_name}</a>`
          : senderTitle,
      group_name: update.chat?.title,
      bot_name: bot.botInfo?.first_name ?? '',
      date: new Date().toISOString().slice(0, 10),
      time: new Date().toISOString().slice(11, 16),
    };

    // Default /start message (skipped when the Start Menu module owns /start).
    if (isPrivate && text.startsWith('/start')) {
      if (await this.startMenuOwnsStart(ctx.botId)) return;
      const startMessage = String(ctx.config.startMessage ?? '');
      if (startMessage) {
        await update.reply(renderTemplate(startMessage, templateCtx), {
          parse_mode: 'HTML',
        });
        return;
      }
    }

    const rules = (await this.service.list(ctx.botId)).filter((rule) => rule.is_active);
    const matched = await this.findMatch(
      update,
      rules,
      text,
      chatId,
      isPrivate,
      isGroup,
      isChannel,
      ctx.botId,
    );
    if (!matched) return;

    // {admin} fillings: admin-only rules stay silent for regular users in groups.
    if (matched.admin_only === 1 && isGroup) {
      const senderId = from?.id ?? (senderChat ? Number(chatId) : 0);
      const isAdmin =
        isAnonAdmin ||
        (senderId ? await this.adminGate.isAdmin(update.api, Number(chatId), senderId) : false);
      if (!isAdmin) return;
    }

    // Clean previous response if enabled
    const shouldDeletePrevious =
      matched.delete_previous_response === 1 ||
      (matched as unknown as { deletePreviousResponse?: number | boolean })
        .deletePreviousResponse === 1 ||
      (matched as unknown as { deletePreviousResponse?: number | boolean })
        .deletePreviousResponse === true;

    const previousKey = `${ctx.botId}:${matched.id}:${chatId}`;
    if (shouldDeletePrevious) {
      const previousIds = this.lastResponses.get(previousKey) ?? [];
      await Promise.all(
        previousIds.map((messageId) =>
          update.api.deleteMessage(chatId, messageId).catch(() => undefined),
        ),
      );
    } else {
      this.lastResponses.delete(previousKey);
    }

    const sent = await this.sendRule(update, matched, templateCtx);
    if (shouldDeletePrevious && sent) {
      if (this.lastResponses.size > 10_000) {
        const firstKey = this.lastResponses.keys().next().value;
        if (firstKey) this.lastResponses.delete(firstKey);
      }
      const messages = Array.isArray(sent) ? sent : [sent];
      this.lastResponses.set(
        previousKey,
        messages.map((message) => message.message_id),
      );
    }
  }

  /**
   * Finds the first matching rule for a message across all match modes.
   *
   * @param {Context} update - grammY context.
   * @param {AutoresponderRow[]} rules - Active rule rows.
   * @param {string} text - Raw message text.
   * @param {string} chatId - Chat scope id.
   * @param {boolean} isPrivate - Whether the chat is private.
   * @param {boolean} isGroup - Whether the chat is a group/supergroup.
   * @param {boolean} isChannel - Whether the chat is a channel.
   * @param {number} botId - Studio bot id.
   * @returns {Promise<AutoresponderRow | undefined>} Matched rule.
   */
  private async findMatch(
    update: Context,
    rules: AutoresponderRow[],
    text: string,
    chatId: string,
    isPrivate: boolean,
    isGroup: boolean,
    isChannel: boolean,
    botId: string,
  ): Promise<AutoresponderRow | undefined> {
    void botId;
    const scoped = rules.filter((rule) =>
      this.inScope(rule, chatId, isPrivate, isGroup, isChannel),
    );
    const lower = text.toLowerCase();
    const normalized = normalizeText(text);

    const firstWord = lower.split(/\s+/)[0];
    const [rawCmd, targetBot] = firstWord.split('@');
    const botUsername = update.me?.username?.toLowerCase();
    const isTargetedAtUs = !targetBot || !botUsername || targetBot === botUsername;

    return (
      // 1. Exact /command rules (any trigger of the rule).
      (isTargetedAtUs
        ? scoped.find((rule) =>
            (rule.match_mode === 'literal' ? [rule.command] : splitTriggers(rule.command)).some(
              (trigger) =>
                trigger.startsWith('/') &&
                !trigger.includes(' ') &&
                trigger.toLowerCase() === rawCmd,
            ),
          )
        : undefined) ??
      // 2. Hashtag notes: "#trigger" anywhere in the text (leading # optional).
      scoped.find((rule) => {
        if ((rule.match_mode ?? 'keyword') !== 'hashtag') return false;
        const triggers = splitTriggers(rule.command);
        return (
          triggers.some((trigger) =>
            lower.split(/\s+/).includes(`#${trigger.replace(/^#/, '').toLowerCase()}`),
          ) || triggers.some((trigger) => trigger.startsWith('/'))
        );
      }) ??
      // 3. prefix: triggers.
      scoped.find((rule) => {
        if ((rule.match_mode ?? 'keyword') !== 'prefix') return false;
        return splitTriggers(rule.command).some((trigger) =>
          normalized.startsWith(normalizeText(trigger)),
        );
      }) ??
      // 4. exact: triggers.
      scoped.find((rule) => {
        if (rule.match_mode === 'literal') return normalized === normalizeText(rule.command);
        if ((rule.match_mode ?? 'keyword') !== 'exact') return false;
        return splitTriggers(rule.command).some((trigger) => normalized === normalizeText(trigger));
      }) ??
      // 5. Plain keyword substring rules (backwards compatible).
      scoped.find((rule) => {
        if ((rule.match_mode ?? 'keyword') !== 'keyword') return false;
        return splitTriggers(rule.command).some((trigger) =>
          !trigger.startsWith('/')
            ? normalized.includes(normalizeText(trigger))
            : trigger.includes(' ') && lower.startsWith(trigger.toLowerCase()),
        );
      })
    );
  }

  /**
   * Checks a rule's chat scope: all, private, group, or channel; global (chatId
   * null or empty) or pinned to a single chat.
   */
  private inScope(
    rule: AutoresponderRow,
    chatId: string,
    isPrivate: boolean,
    isGroup: boolean,
    isChannel: boolean,
  ): boolean {
    const ruleChatId = rule.chat_id ?? (rule as unknown as { chatId?: string }).chatId;
    if (ruleChatId && String(ruleChatId).trim() && String(ruleChatId).trim() !== 'all') {
      if (String(ruleChatId).trim() !== chatId) return false;
    }
    const scope = (rule.scope ?? 'all').toLowerCase();
    if (scope === 'all' || scope === 'both') return true;
    if (isPrivate && scope === 'private') return true;
    if (isGroup && (scope === 'group' || scope === 'groups')) return true;
    if (isChannel && (scope === 'channel' || scope === 'channels')) return true;
    return false;
  }

  /**
   * Sends a matched rule with media and inline buttons.
   * @param {Context} update - grammY context of the triggering message.
   * @param {AutoresponderRow} rule - Matched rule row.
   * @param {TemplateContext} templateCtx - Placeholder values.
   * @returns {Promise<void>} Resolves once delivered.
   */
  private async sendRule(
    update: Context,
    rule: AutoresponderRow,
    templateCtx: TemplateContext,
  ): Promise<SentMessage | SentMessage[] | undefined> {
    const body = renderTemplate(rule.response_text, templateCtx);
    const buttons: ReplyButton[] = safeJsonParse<ReplyButton[]>(
      rule.buttons_json,
      [],
      'autoresponder:buttons',
    );
    const keyboard = new InlineKeyboard();
    for (const button of buttons) {
      keyboard.url(button.text, button.url).row();
    }
    const shouldReply =
      (rule.reply_to_message === 1 ||
        rule.replyToMessage === 1 ||
        (rule as unknown as { replyToMessage?: boolean }).replyToMessage === true) &&
      Boolean(update.msg?.message_id);

    const replyParameters = shouldReply
      ? { message_id: update.msg!.message_id, allow_sending_without_reply: true }
      : undefined;
    const options = {
      parse_mode: 'HTML' as const,
      reply_markup: buttons.length ? keyboard : undefined,
      reply_parameters: replyParameters,
    };
    const replyWithText = () => (body.trim() ? update.reply(body, options) : undefined);

    if (rule.albumFileNames?.length) {
      const files = await this.service.getAlbumFiles(rule.bot_id, rule.id);
      if (files.length >= 2) {
        const messages = await Promise.all(
          files.map(async (file, index) => ({
            type: 'document' as const,
            media: file.uploadId
              ? this.service.uploadedInput(await this.service.getUpload(file.uploadId))
              : new InputFile(file.data, file.fileName),
            caption: index === 0 && !buttons.length ? body || undefined : undefined,
            parse_mode: 'HTML' as const,
          })),
        )
          .then((media) => update.replyWithMediaGroup(media, { reply_parameters: replyParameters }))
          .catch((err) => {
            this.logger.warn(`Failed to send autoresponder album: ${err}`);
            return undefined;
          });

        if (messages) {
          if (!buttons.length) return messages;
          // Telegram accepts inline keyboards on separate messages, not on an album request.
          const followUp = await update
            .reply(body.trim() ? body : buttons[0].text, {
              ...options,
              parse_mode: body.trim() ? 'HTML' : undefined,
            })
            .catch((err) => {
              this.logger.warn(`Failed to send autoresponder album buttons: ${err}`);
              return undefined;
            });
          return followUp ? [...messages, followUp] : messages;
        }
        return replyWithText();
      }
      return replyWithText();
    }

    const storedId = getUploadId(rule.media_url);
    if (storedId) {
      try {
        const file = await this.service.getUpload(storedId);
        const input = this.service.uploadedInput(file);
        const mime = attachmentPreviewMime(file.fileName, file.mime);
        const mediaOptions = { ...options, caption: body || undefined };
        if (mime === 'image/gif') return await update.replyWithAnimation(input, mediaOptions);
        if (mime?.startsWith('video/')) return await update.replyWithVideo(input, mediaOptions);
        if (mime?.startsWith('image/') && file.size <= 10_000_000) {
          return await update.replyWithPhoto(input, mediaOptions);
        }
        return await update.replyWithDocument(input, mediaOptions);
      } catch (error) {
        this.logger.warn(`Failed to send uploaded autoresponder media: ${error}`);
        return replyWithText();
      }
    }

    let rawData =
      rule.media_data ?? (rule as unknown as { mediaData?: Buffer | Uint8Array | null }).mediaData;
    if (!rawData && (rule.media_mime || rule.media_url?.startsWith('/api/bots/'))) {
      const botId = rule.bot_id ?? rule.botId;
      const media = await this.service.getMediaFile(botId, rule.id);
      if (media?.data) {
        rawData = media.data;
      }
    }
    const mime = (
      rule.media_mime ??
      (rule as unknown as { mediaMime?: string | null }).mediaMime ??
      ''
    ).toLowerCase();
    const fileName =
      rule.media_file_name ??
      (rule as unknown as { mediaFileName?: string | null }).mediaFileName ??
      '';

    const sendDocument = async (document: InputFile | string) =>
      update
        .replyWithDocument(document, { caption: body || undefined, ...options })
        .catch((err) => {
          this.logger.warn(`Failed to send document autoresponder reply: ${err}`);
          return replyWithText();
        });

    if (
      rawData &&
      (Buffer.isBuffer(rawData) ? rawData.length > 0 : (rawData as Uint8Array).length > 0)
    ) {
      const buffer = Buffer.isBuffer(rawData) ? rawData : Buffer.from(rawData);
      const isVideo = mime.startsWith('video/') || /\.(mp4|mov|webm)(\?|$)/i.test(fileName);
      const isAnimation = mime === 'image/gif' || /\.gif(\?|$)/i.test(fileName);
      const photoMime = mime.match(/^image\/(avif|bmp|heic|heif|jpe?g|png|webp)$/);
      const isPhoto =
        /\.(avif|bmp|heic|heif|jpe?g|png|webp)$/i.test(fileName) ||
        (!fileName.includes('.') && Boolean(photoMime)) ||
        (!fileName && !mime);

      if (isVideo) {
        return await update
          .replyWithVideo(new InputFile(buffer, fileName || 'video.mp4'), {
            caption: body,
            ...options,
          })
          .catch((err) => {
            this.logger.warn(`Failed to send video autoresponder reply: ${err}`);
            return replyWithText();
          });
      }
      if (isAnimation) {
        return await update
          .replyWithAnimation(new InputFile(buffer, fileName || 'image.gif'), {
            caption: body,
            ...options,
          })
          .catch((err) => {
            this.logger.warn(`Failed to send animation autoresponder reply: ${err}`);
            return replyWithText();
          });
      }
      if (!isPhoto) {
        return sendDocument(
          new InputFile(
            buffer,
            fileName || (mime === 'application/pdf' ? 'document.pdf' : 'document'),
          ),
        );
      }
      const inputFile = new InputFile(buffer, fileName || `image.${photoMime?.[1] ?? 'jpg'}`);
      return await update.replyWithPhoto(inputFile, { caption: body, ...options }).catch((err) => {
        this.logger.warn(`Failed to send photo autoresponder reply: ${err}`);
        return replyWithText();
      });
    }

    if (rule.media_url) {
      const url = rule.media_url.trim();
      if (/^https?:\/\//i.test(url)) {
        if (/\.(pdf|zip)$/i.test(URL.parse(url)?.pathname ?? '')) return sendDocument(url);

        const isVideo = /\.(mp4|mov|webm)(\?|$)/i.test(url);
        const isAnimation = /\.gif(\?|$)/i.test(url);

        if (isVideo) {
          return await update
            .replyWithVideo(url, { caption: body, ...options })
            .catch(replyWithText);
        }
        if (isAnimation) {
          return await update
            .replyWithAnimation(url, { caption: body, ...options })
            .catch(replyWithText);
        }
        return await update.replyWithPhoto(url, { caption: body, ...options }).catch(replyWithText);
      }
    }
    return replyWithText();
  }

  /**
   * Checks whether the Start Menu module is enabled (it owns the /start reply).
   * @param {number} botId - Owning bot id.
   * @returns {Promise<boolean>} True when the Start Menu module is active on the bot.
   */
  private async startMenuOwnsStart(botId: string): Promise<boolean> {
    const row = await this.botModel.getModule(botId, 'start-menu');
    return Boolean(row?.isEnabled);
  }
}
