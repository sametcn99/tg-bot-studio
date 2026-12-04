import { dirname, resolve } from 'node:path';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7: the datasource url lives here instead of schema.prisma.
// Mirrors PrismaService: DB_PATH (or ./data/studio.sqlite) resolved from cwd.
const dbPath = process.env.DB_PATH || './data/studio.sqlite';

// On a new volume the SQLite schema engine expects the database file to exist.
if (process.argv.includes('migrate') && process.argv.includes('deploy')) {
  mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  closeSync(openSync(dbPath, 'a', 0o600));
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: `file:${resolve(process.cwd(), dbPath).replace(/\\/g, '/')}`,
  },
});
