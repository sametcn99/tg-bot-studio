import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  Header,
  Res,
  NotFoundException,
  Query,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { AchievementService, collection } from './achievement.service';
import { PrismaService } from '../../database/prisma.service';
import { Public } from '../../common/decorators/public.decorator';
import { TmaInitDataGuard, type TmaUser } from '../../common/guards/tma-init-data.guard';

import { BotAvatarService } from '../../bots/bot-avatar.service';
import { createTelegramBot } from '../../common/utils/telegram-api.util';
import { safeJsonObjectParse } from '../../common/utils/json.util';
import { profileRanks } from './profile-ranks';
import { iconFile } from './achievement-icons';
import { socialScore } from '../social-rating/social-score';
import type { Response } from 'express';
@Controller('achievement-icons')
export class IconController {
  @Public() @Get(':key') read(@Param('key') key: string, @Res() res: Response) {
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(iconFile(key));
  }
}
@Controller('bots/:bot/chat-achievements/:chat')
export class AchievementController {
  constructor(private readonly service: AchievementService) {}
  @Get() list(@Param('bot') b: string, @Param('chat') c: string) {
    return this.service.list(b, c);
  }
  @Post() create(
    @Param('bot') b: string,
    @Param('chat') c: string,
    @Body() body: Parameters<AchievementService['save']>[3],
  ) {
    return this.service.save(b, c, null, body);
  }
  @Put(':id') edit(
    @Param('bot') b: string,
    @Param('chat') c: string,
    @Param('id') id: string,
    @Body() body: Parameters<AchievementService['save']>[3],
  ) {
    return this.service.save(b, c, id, body);
  }
  @Delete(':id') remove(
    @Param('bot') b: string,
    @Param('chat') c: string,
    @Param('id') id: string,
  ) {
    return this.service.remove(b, c, id);
  }
}
@Controller('tma')
export class AchievementCollectionController {
  constructor(
    private readonly db: PrismaService,
    private readonly avatars: BotAvatarService,
  ) {}

  private async profileChat(slug: string, userId: number) {
    const app = await this.db.miniApp.findFirst({
      where: { slug, templateType: { in: ['profile', 'achievements'] }, isActive: 1 },
    });
    const chat = safeJsonObjectParse(app?.configJson, {}, 'profile-chat').chatId;
    if (!app || typeof chat !== 'string') throw new NotFoundException();
    const [bot, connection] = await Promise.all([
      this.db.bot.findUnique({ where: { id: app.botId }, select: { token: true } }),
      this.db.chatConnection.findFirst({ where: { botId: app.botId, chatId: chat, isActive: 1 } }),
    ]);
    if (!bot || !connection) throw new NotFoundException();
    const member = await createTelegramBot(bot.token)
      .api.getChatMember(Number(chat), userId)
      .catch(() => null);
    if (
      !member ||
      member.status === 'left' ||
      member.status === 'kicked' ||
      (member.status === 'restricted' && !member.is_member)
    ) {
      throw new ForbiddenException('Profile access requires current group membership');
    }
    return { botId: app.botId, chat, connection };
  }

  @Public()
  @UseGuards(TmaInitDataGuard)
  @Header('Cache-Control', 'private, no-store')
  @Get(':slug/tops')
  async tops(
    @Param('slug') slug: string,
    @Req() req: { tmaUser: TmaUser },
    @Query('mode') mode = 'rating',
    @Query('days') days = '30',
  ) {
    if (!['rating', 'awards'].includes(mode) || !['7', '30', '365'].includes(days))
      throw new BadRequestException();
    const { botId, chat } = await this.profileChat(slug, req.tmaUser.id);
    return profileRanks(this.db, botId, chat, String(req.tmaUser.id), mode, Number(days));
  }

  @Public()
  @UseGuards(TmaInitDataGuard)
  @Header('Cache-Control', 'private, max-age=900')
  @Get(':slug/chat-avatar')
  async avatar(
    @Param('slug') slug: string,
    @Req() req: { tmaUser: TmaUser },
    @Res() res: Response,
  ) {
    const { botId, connection } = await this.profileChat(slug, req.tmaUser.id);
    const bytes = await this.avatars.get(botId, connection.id);
    if (!bytes) throw new NotFoundException();
    res.type('jpeg').send(bytes);
  }
  @Public()
  @UseGuards(TmaInitDataGuard)
  @Header('Cache-Control', 'private, no-store')
  @Get(':slug/summary')
  async summary(@Param('slug') slug: string, @Req() req: { tmaUser: TmaUser }) {
    const { botId, chat, connection } = await this.profileChat(slug, req.tmaUser.id);
    return {
      name: req.tmaUser.first_name ?? req.tmaUser.username ?? 'Участник',
      chatTitle: connection?.title,
      score: await socialScore(this.db, botId, chat, String(req.tmaUser.id)),
    };
  }
  @Public()
  @UseGuards(TmaInitDataGuard)
  @Header('Cache-Control', 'private, no-store')
  @Get(':slug/achievements')
  async mine(@Param('slug') slug: string, @Req() req: { tmaUser: TmaUser }) {
    const { botId, chat } = await this.profileChat(slug, req.tmaUser.id);
    return collection(this.db, botId, chat, String(req.tmaUser.id), true);
  }
}
