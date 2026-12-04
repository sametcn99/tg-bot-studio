import { returnBigInt } from 'telegram/Helpers';
import { expect, mock, test } from 'bun:test';
import { ConnectionProfileService } from '../modules/connections/connection-profile.service';
import { ScanAccountProfilesService } from '../modules/scan-accounts/scan-account-profiles.service';
import { loadGramjs } from '../modules/scan-accounts/gramjs-loader';
import { telegramProfilePhoto } from '../common/utils/telegram-profile.util';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

test('a Telegram profile thumbnail is bounded and only accepted as JPEG', () => {
  expect(telegramProfilePhoto(jpeg)).toBe(`data:image/jpeg;base64,${jpeg.toString('base64')}`);
  expect(telegramProfilePhoto(Buffer.from('<svg/>'))).toBeNull();
  expect(telegramProfilePhoto(Buffer.concat([jpeg, Buffer.alloc(64 * 1024)]))).toBeNull();
});

test('connection profiles preserve descriptions when the photo fails and are scoped by bot', async () => {
  const getChat = mock(async () => ({
    type: 'supergroup',
    title: 'Study group',
    username: 'study',
    description: 'Live description',
    photo: { small_file_id: 'small' },
  }));
  const getFile = mock(async () => {
    throw new Error('photo unavailable');
  });
  const service = new ConnectionProfileService(
    {
      findConnectionById: async (bot: string) => (bot === 'owner' ? { chatId: '-100123' } : null),
    } as never,
    { findById: async () => ({ token: 'fake-bot', updatedAt: 'now' }) } as never,
    { getBot: () => ({ api: { getChat, getFile } }) } as never,
  );
  const info = await service.get('owner', 'connection');
  expect(info).toEqual({
    title: 'Study group',
    username: 'study',
    description: 'Live description',
    photo: null,
  });
  expect(await service.get('owner', 'connection')).toEqual(info);
  expect(getChat).toHaveBeenCalledTimes(1);
  expect(getFile).toHaveBeenCalledWith('small', expect.anything());
  await expect(service.get('other', 'connection')).rejects.toThrow('Connection not found');
});

test('scan accounts show their own bio and only joined group and channel dialogs', async () => {
  const { Api } = await loadGramjs();
  const self = new Api.User({
    id: returnBigInt(1),
    self: true,
    firstName: 'Scan',
    lastName: 'Operator',
    username: 'scanner',
    photo: new Api.UserProfilePhotoEmpty(),
  });
  const basic = new Api.Chat({
    id: returnBigInt(2),
    title: 'Group',
    photo: new Api.ChatPhotoEmpty(),
    participantsCount: 3,
    date: 0,
    version: 1,
  });
  const supergroup = new Api.Channel({
    id: returnBigInt(3),
    title: 'Supergroup',
    photo: new Api.ChatPhotoEmpty(),
    date: 0,
    megagroup: true,
  });
  const channel = new Api.Channel({
    id: returnBigInt(4),
    title: 'Channel',
    photo: new Api.ChatPhotoEmpty(),
    date: 0,
    broadcast: true,
    username: 'example',
  });
  const left = new Api.Channel({
    id: returnBigInt(5),
    title: 'Left',
    photo: new Api.ChatPhotoEmpty(),
    date: 0,
    left: true,
  });
  const destroy = mock(async () => undefined);
  const client = {
    invoke: async (request: unknown) =>
      request instanceof Api.users.GetFullUser
        ? { fullUser: { about: 'Account bio' }, users: [self] }
        : {
            fullChat: {
              about:
                request instanceof Api.messages.GetFullChat ? 'Group details' : 'Channel details',
            },
          },
    async *iterDialogs() {
      for (const [index, entity] of [self, basic, supergroup, left, channel].entries()) {
        yield { id: String(index), entity };
      }
    },
    downloadProfilePhoto: async () => jpeg,
    destroy,
  };
  const service = new ScanAccountProfilesService(
    {
      findById: async (bot: string) =>
        bot === 'owner' ? { sessionEnc: 'sealed', status: 'active', updatedAt: 'now' } : null,
    } as never,
    { clientFromSession: async () => client } as never,
  );
  expect(await service.profile('owner', 'account')).toMatchObject({
    title: 'Scan Operator',
    description: 'Account bio',
  });
  const page = await service.chats('owner', 'account', 0);
  expect(page.chats.map(({ title, type, description }) => [title, type, description])).toEqual([
    ['Group', 'group', 'Group details'],
    ['Supergroup', 'supergroup', 'Channel details'],
    ['Channel', 'channel', 'Channel details'],
  ]);
  expect(page.chats[0].photo).toBe(telegramProfilePhoto(jpeg));
  expect(destroy).toHaveBeenCalledTimes(2);
  await expect(service.chats('other', 'account', 0)).rejects.toThrow('Scan account not found');
});
