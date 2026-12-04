import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

const ruleMetadata = {
  omit: { mediaData: true },
  include: {
    albumFiles: { orderBy: { position: 'asc' }, select: { fileName: true, uploadId: true } },
  },
} satisfies Prisma.AutoresponderDefaultArgs;
type RuleWithAlbumNames = Prisma.AutoresponderGetPayload<typeof ruleMetadata>;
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
    return this.prisma.autoresponder.findMany({
      where: { botId },
      orderBy: { id: 'asc' },
      ...ruleMetadata,
    });
  }

  async getAlbumFiles(botId: string, id: string) {
    return this.prisma.autoresponderAlbumFile.findMany({
      where: { autoresponderId: id, autoresponder: { botId } },
      orderBy: { position: 'asc' },
      select: { fileName: true, data: true, uploadId: true },
    });
  }

  async getAlbumFile(botId: string, id: string, position: number) {
    return this.prisma.autoresponderAlbumFile.findFirst({
      where: { autoresponderId: id, position, autoresponder: { botId } },
      select: { fileName: true, data: true, uploadId: true },
    });
  }

  /**
   * Fetches binary media data for an autoresponder on demand.
   */
  async findMediaById(botId: string, id: string) {
    return this.prisma.autoresponder.findFirst({
      where: { botId, id },
      select: { mediaData: true, mediaMime: true, mediaUrl: true },
    });
  }

  /**
   * Finds a rule by botId and id.
   */
  async findById(botId: string, id: string): Promise<RuleWithAlbumNames | null> {
    return this.prisma.autoresponder.findFirst({
      where: { botId, id },
      ...ruleMetadata,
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
      ...ruleMetadata,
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
      ...ruleMetadata,
    });
  }

  /**
   * Deletes an autoresponder rule.
   */
  async delete(id: string): Promise<void> {
    await this.prisma.autoresponder.delete({
      where: { id },
      select: { id: true },
    });
  }
}
