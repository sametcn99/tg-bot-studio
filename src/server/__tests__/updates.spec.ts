import { afterEach, expect, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { UpdatesService } from '../updates/updates.service';

const { version } = JSON.parse(
  readFileSync(resolve(__dirname, '../../../package.json'), 'utf8'),
) as { version: string };
type FetchRequest = (...args: Parameters<typeof fetch>) => ReturnType<typeof fetch>;
const fetchTarget: { fetch: FetchRequest } = globalThis;

afterEach(() => {
  (fetchTarget.fetch as FetchRequest & { mockRestore?: () => void }).mockRestore?.();
});

test('reports a newer GitHub release and shares the result across concurrent checks', async () => {
  const [major, minor] = version.split('.').map(BigInt);
  const latest = `${major}.${minor + 10n}.0`;
  const fetchMock = spyOn(fetchTarget, 'fetch').mockImplementation(async () =>
    Response.json({ tag_name: `v${latest}` }),
  );
  const service = new UpdatesService();

  const [first, second] = await Promise.all([service.check(), service.check(true)]);
  expect(first).toMatchObject({
    currentVersion: version,
    latestVersion: latest,
    status: 'available',
    releaseUrl: `https://github.com/sametcn99/tg-bot-studio/releases/tag/v${latest}`,
  });
  expect(first.checkedAt).toBeTruthy();
  expect(second).toEqual(first);
  expect(await service.check(true)).toEqual(first);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe(
    'https://api.github.com/repos/sametcn99/tg-bot-studio/releases/latest',
  );
});

test('reports the installed release as current when the published version matches', async () => {
  spyOn(fetchTarget, 'fetch').mockImplementation(async () =>
    Response.json({ tag_name: `v${version}` }),
  );
  expect(await new UpdatesService().check()).toMatchObject({
    currentVersion: version,
    latestVersion: version,
    status: 'current',
  });
});

test('rejects prereleases and reports a network failure without losing the installed version', async () => {
  const fetchMock = spyOn(fetchTarget, 'fetch').mockImplementation(async () =>
    Response.json({ tag_name: 'v999.0.0', prerelease: true }),
  );
  const expected = { currentVersion: version, latestVersion: null, status: 'unavailable' };

  expect(await new UpdatesService().check()).toMatchObject(expected);
  fetchMock.mockImplementation(async () => {
    throw new Error('GitHub unavailable');
  });
  expect(await new UpdatesService().check()).toMatchObject(expected);
});
