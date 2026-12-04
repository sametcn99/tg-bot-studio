import { Injectable } from '@nestjs/common';
import { GrammyError } from 'grammy';
import { createHash } from 'node:crypto';
import { StudioException } from '../common/errors/studio-error';
import { PrismaService } from './prisma.service';

@Injectable()
export class DeliveryReceiptsService {
  constructor(private readonly prisma: PrismaService) {}

  async status(botId: string, scope: string, requestId: string) {
    const receipt = await this.prisma.deliveryReceipt.findUnique({
      where: { botId_scope_requestId: { botId, scope, requestId } },
    });
    return { state: !receipt ? 'missing' : receipt.messageId === null ? 'pending' : 'sent' };
  }

  async send(
    botId: string,
    scope: string,
    requestId: unknown,
    payload: unknown,
    deliver: () => Promise<{ messageId: number }>,
  ) {
    if (requestId === undefined) return deliver();
    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(requestId))
      throw new StudioException('VALIDATION_ERROR', 'Invalid delivery identifier');
    const key = { botId, scope, requestId };
    const where = { botId_scope_requestId: key };
    const fingerprint = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const claimed = await this.prisma.$executeRaw`
      INSERT INTO delivery_receipts (bot_id,scope,request_id,fingerprint)
      VALUES (${botId},${scope},${requestId},${fingerprint})
      ON CONFLICT(bot_id,scope,request_id) DO NOTHING
    `;
    if (!claimed) {
      const receipt = await this.prisma.deliveryReceipt.findUniqueOrThrow({ where });
      if (receipt.fingerprint !== fingerprint)
        throw new StudioException(
          'VALIDATION_ERROR',
          'Delivery identifier belongs to a different message',
          409,
        );
      if (receipt.messageId === null)
        throw new StudioException(
          'DELIVERY_UNCONFIRMED',
          'Check delivery before sending another message',
          409,
        );
      return { messageId: receipt.messageId };
    }
    try {
      const result = await deliver();
      await this.prisma.deliveryReceipt.update({ where, data: { messageId: result.messageId } });
      return result;
    } catch (err) {
      // A Telegram rejection certifies that no message was accepted. Network
      // failures are ambiguous, so retain the reservation across restarts.
      if (err instanceof GrammyError) await this.prisma.deliveryReceipt.delete({ where });
      throw err;
    }
  }
}
