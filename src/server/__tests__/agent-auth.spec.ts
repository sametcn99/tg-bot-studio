import { afterAll, beforeAll, expect, test } from 'bun:test';
import { type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { BotsController } from '../bots/bots.controller';
import { BotsService } from '../bots/bots.service';
import { BotAvatarService } from '../bots/bot-avatar.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

const read = 'read-key-'.repeat(6);
const write = 'write-key-'.repeat(6);
const previousRead = process.env.STUDIO_AGENT_READ_TOKEN;
const previousWrite = process.env.STUDIO_AGENT_WRITE_TOKEN;
let app: INestApplication;
let origin: string;

beforeAll(async () => {
  process.env.STUDIO_AGENT_READ_TOKEN = read;
  process.env.STUDIO_AGENT_WRITE_TOKEN = write;
  const module = await Test.createTestingModule({
    controllers: [BotsController],
    providers: [
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      {
        provide: BotsService,
        useValue: {
          findAll: () => [{ id: 'test' }],
          updateModule: () => ({ success: true }),
        },
      },
      { provide: BotAvatarService, useValue: {} },
    ],
  }).compile();
  app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  origin = await app.getUrl();
});

afterAll(async () => {
  await app?.close();
  if (previousRead === undefined) delete process.env.STUDIO_AGENT_READ_TOKEN;
  else process.env.STUDIO_AGENT_READ_TOKEN = previousRead;
  if (previousWrite === undefined) delete process.env.STUDIO_AGENT_WRITE_TOKEN;
  else process.env.STUDIO_AGENT_WRITE_TOKEN = previousWrite;
});

async function request(path: string, key: string, method = 'GET') {
  const res = await fetch(origin + path, {
    method,
    headers: { 'X-Studio-Agent-Token': key, 'Content-Type': 'application/json' },
    ...(method === 'PUT' ? { body: JSON.stringify({ isEnabled: true }) } : {}),
  });
  await res.arrayBuffer();
  return res.status;
}

test('agent auth stays constrained to explicitly marked controller operations', async () => {
  expect(await request('/api/bots', read)).toBe(200);
  expect(await request('/api/bots', read, 'HEAD')).toBe(200);
  expect(await request('/api/bots/test/modules/welcome', read, 'PUT')).toBe(403);
  expect(await request('/api/bots/test/modules/welcome', write, 'PUT')).toBe(200);
  expect(await request('/api/bots/test/export', write)).toBe(403);
  expect(await request('/api/bots/test/settings', write)).toBe(403);
  expect(await request('/api/bots', 'invalid')).toBe(401);
});
