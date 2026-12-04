import { Body, Controller, Delete, Get, Header, Param, Patch, Post } from '@nestjs/common';
import { ConnectionProfileService } from './connection-profile.service';
import { ConnectionsService } from './connections.service';

/**
 * Chat connection management endpoints backing the Connections module UI
 * and every target-chat dropdown across the studio.
 */
@Controller('bots/:botId/connections')
export class ConnectionsController {
  /**
   * @param {ConnectionsService} service - Connections service.
   */
  constructor(
    private readonly service: ConnectionsService,
    private readonly profiles: ConnectionProfileService,
  ) {}

  @Get(':id/profile')
  @Header('Cache-Control', 'private, no-store')
  async profile(@Param('botId') botId: string, @Param('id') id: string) {
    return { profile: await this.profiles.get(botId, id) };
  }

  /**
   * Lists the bot's connected groups and channels.
   * @param {number} botId - Owning bot id.
   * @returns {object[]} Connection rows.
   */
  @Get()
  list(@Param('botId') botId: string) {
    return this.service.list(botId);
  }

  /**
   * Adds a connection.
   * @param {number} botId - Owning bot id.
   * @param {Record<string, unknown>} body - title, type, chatId, username?, isActive?.
   * @returns {object} Created connection.
   */
  @Post()
  create(@Param('botId') botId: string, @Body() body: Record<string, unknown>) {
    return this.service.create(botId, body);
  }

  /**
   * Imports chats the bot runtime already discovered.
   * @param {number} botId - Owning bot id.
   * @returns {Promise<{synced: number}>} Number of chats processed.
   */
  @Post('sync')
  sync(@Param('botId') botId: string) {
    return this.service.syncFromBot(botId, true);
  }

  /**
   * Updates a connection.
   * @param {number} botId - Owning bot id.
   * @param {number} id - Connection identifier.
   * @param {Record<string, unknown>} body - Patch fields.
   * @returns {object} Updated connection.
   */
  @Patch(':id')
  update(
    @Param('botId') botId: string,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.update(botId, id, body);
  }

  /**
   * Deletes a connection.
   * @param {number} botId - Owning bot id.
   * @param {number} id - Connection identifier.
   * @returns {{success: boolean}} Confirmation payload.
   */
  @Delete(':id')
  async remove(@Param('botId') botId: string, @Param('id') id: string) {
    await this.service.remove(botId, id);
    return { success: true };
  }
}
