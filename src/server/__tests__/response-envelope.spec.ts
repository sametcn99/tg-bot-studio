import { expect, test } from 'bun:test';
import { StreamableFile, type ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';

test('keeps downloads as streams and wraps normal API values', async () => {
  const interceptor = new TransformInterceptor();
  const transform = (value: unknown) =>
    firstValueFrom(interceptor.intercept({} as ExecutionContext, { handle: () => of(value) }));
  const snapshot = new StreamableFile(Buffer.from('SQLite format 3\0'));

  expect(await transform(snapshot)).toBe(snapshot);
  expect(await transform({ filename: 'backup.db' })).toEqual({
    success: true,
    data: { filename: 'backup.db' },
  });
});
