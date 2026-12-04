import { Injectable } from '@nestjs/common';
import type { Autoresponder, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

const albumNames = {
  albumFiles: { orderBy: { position: 'asc' }, select: { fileName: true } },
} satisfies Prisma.AutoresponderInclude;
type RuleWithAlbumNames = Autoresponder & { albumFiles: { fileName: string }[] };
type AlbumFileInput = Prisma.AutoresponderAlbumFileCreateWithoutAutoresponderInput;

/**
 * Model managing Autoresponder entities via Prisma.
 */
@Injectable()
export class AutoresponderModel {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lists rules for a bot ordered by id, excluding mediaData BLOBs for performance.
   */
  async list(botId: string): Promise<RuleWithAlbumNames[]> {
    const rows = await this.prisma.autoresponder.findMany({
      where: { botId },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        botId: true,
        command: true,
        responseText: true,
        mediaUrl: true,
        buttonsJson: true,
        isActive: true,
        chatId: true,
        scope: true,
        matchMode: true,
        adminOnly: true,
        repeatSeconds: true,
        lastRepeatAt: true,
        deletePreviousResponse: true,
        replyToMessage: true,
        mediaMime: true,
        mediaFileName: true,
        ...albumNames,
      },
    });
    return rows.map((r) => ({
      ...r,
      mediaData: null,
    }));
  }

  async getAlbumFiles(botId: string, id: string) {
    return this.prisma.autoresponderAlbumFile.findMany({
      where: { autoresponderId: id, autoresponder: { botId } },
      orderBy: { position: 'asc' },
      select: { fileName: true, data: true },
    });
  }

  async getAlbumFile(botId: string, id: string, position: number) {
    return this.prisma.autoresponderAlbumFile.findFirst({
      where: { autoresponderId: id, position, autoresponder: { botId } },
      select: { fileName: true, data: true },
    });
  }

  /**
   * Fetches binary media data for an autoresponder on demand.
   */
  async getMediaData(id: string): Promise<Uint8Array | null> {
    const row = await this.prisma.autoresponder.findUnique({
      where: { id },
      select: { mediaData: true },
    });
    return (row?.mediaData as unknown as Uint8Array | null) ?? null;
  }

  /**
   * Finds a rule by botId and id.
   */
  async findById(botId: string, id: string): Promise<RuleWithAlbumNames | null> {
    return this.prisma.autoresponder.findFirst({
      where: { botId, id },
      include: albumNames,
    });
  }

  /**
   * Creates an autoresponder rule.
   */
  async create(data: {
    botId: string;
    command: string;
    responseText: string;
    mediaUrl?: string | null;
    buttonsJson?: string | null;
    isActive?: number;
    chatId?: string | null;
    scope?: string;
    matchMode?: string;
    adminOnly?: number;
    repeatSeconds?: number;
    deletePreviousResponse?: number;
    replyToMessage?: number;
    mediaData?: Buffer | Uint8Array | null;
    mediaMime?: string | null;
    mediaFileName?: string | null;
    albumFiles?: AlbumFileInput[];
  }): Promise<RuleWithAlbumNames> {
    return this.prisma.autoresponder.create({
      data: {
        botId: data.botId,
        command: data.command,
        responseText: data.responseText,
        mediaUrl: data.mediaUrl ?? null,
        buttonsJson: data.buttonsJson ?? null,
        isActive: data.isActive ?? 1,
        chatId: data.chatId ?? null,
        scope: data.scope ?? 'private',
        matchMode: data.matchMode ?? 'keyword',
        adminOnly: data.adminOnly ?? 0,
        repeatSeconds: data.repeatSeconds ?? 0,
        deletePreviousResponse: data.deletePreviousResponse ?? 0,
        replyToMessage: data.replyToMessage ?? 0,
        mediaData: (data.mediaData as unknown as Uint8Array<ArrayBuffer> | null) ?? null,
        mediaMime: data.mediaMime ?? null,
        mediaFileName: data.mediaFileName ?? null,
        albumFiles: data.albumFiles?.length ? { create: data.albumFiles } : undefined,
      },
      include: albumNames,
    });
  }

  /**
   * Updates an autoresponder rule.
   */
  async update(
    id: string,
    data: {
      command?: string;
      responseText?: string;
      mediaUrl?: string | null;
      buttonsJson?: string | null;
      isActive?: number;
      chatId?: string | null;
      scope?: string;
      matchMode?: string;
      adminOnly?: number;
      repeatSeconds?: number;
      deletePreviousResponse?: number;
      replyToMessage?: number;
      mediaData?: Buffer | Uint8Array | null;
      mediaMime?: string | null;
      mediaFileName?: string | null;
      albumFiles?: AlbumFileInput[];
    },
  ): Promise<RuleWithAlbumNames> {
    const { mediaData, albumFiles, ...rest } = data;
    return this.prisma.autoresponder.update({
      where: { id },
      data: {
        ...rest,
        ...(mediaData !== undefined
          ? { mediaData: mediaData as unknown as Uint8Array<ArrayBuffer> | null }
          : {}),
        albumFiles: albumFiles === undefined ? undefined : { deleteMany: {}, create: albumFiles },
      },
      include: albumNames,
    });
  }

  /**
   * Deletes an autoresponder rule.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.autoresponder.delete({
      where: { id },
    });
  }
}
