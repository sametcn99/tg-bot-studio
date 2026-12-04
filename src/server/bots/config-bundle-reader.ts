import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { compose, Readable } from 'node:stream';
import parser, { type Token } from 'stream-json/parser.js';
import Assembler from 'stream-json/assembler.js';

const sections = ['modules', 'autoresponders', 'dripCampaigns', 'miniApps', 'chatModuleSettings'];
const maxRecordSize = 80 * 1024 ** 2; // Includes legacy base64 attachments.
const maxDepth = 64;

export interface BundleEntry {
  section: string;
  value: unknown;
}

export async function* readConfigBundle(
  chunks: AsyncIterable<Uint8Array>,
): AsyncGenerator<BundleEntry> {
  async function* parserInput() {
    for await (const chunk of chunks) {
      for (let offset = 0; offset < chunk.length; offset += 64 * 1024) {
        yield Buffer.from(chunk.subarray(offset, offset + 64 * 1024));
      }
    }
  }

  const stream = compose(
    Readable.from(parserInput()),
    parser.asStream({ maxPackedLength: maxRecordSize }),
  );
  let depth = 0;
  let rootStarted = false;
  let property = '';
  let inSection = false;
  let assembler: Assembler | undefined;
  let recordSize = 0;
  let literalSize = 0;
  try {
    for await (const token of stream as AsyncIterable<Token>) {
      const { name } = token;
      if (!rootStarted) {
        if (name !== 'startObject')
          throw new BadRequestException('Configuration must be a JSON object');
        rootStarted = true;
        depth = 1;
        continue;
      }
      const opening = name === 'startArray' || name === 'startObject';
      const closing = name === 'endArray' || name === 'endObject';
      if (name === 'startString' || name === 'startKey' || name === 'startNumber') literalSize = 0;
      const units = name === 'stringChunk' || name === 'numberChunk' ? token.value.length : 0;
      literalSize += units;
      if (literalSize > maxRecordSize)
        throw new PayloadTooLargeException('Config value is too large');
      if (depth === 1 && name === 'keyValue') property = token.value;
      if (
        depth === 1 &&
        property === 'version' &&
        (name === 'stringValue' || name === 'numberValue')
      ) {
        yield { section: 'version', value: token.value };
      }
      if (depth === 1 && name === 'startArray') inSection = sections.includes(property);
      if (depth === 2 && inSection && name === 'startObject' && !assembler) {
        assembler = new Assembler();
        recordSize = 0;
      }
      if (assembler) {
        recordSize += units + 32;
        if (recordSize > maxRecordSize)
          throw new PayloadTooLargeException('Config record is too large');
        assembler.consume(token);
        if (assembler.done) {
          yield { section: property, value: assembler.current };
          assembler = undefined;
        }
      }
      if (depth === 2 && name === 'endArray') inSection = false;
      if (opening) depth++;
      if (closing) depth--;
      if (depth > maxDepth) throw new BadRequestException('Configuration is nested too deeply');
    }
    if (!rootStarted) throw new BadRequestException('Configuration must be a JSON object');
  } catch (error) {
    if (error instanceof BadRequestException || error instanceof PayloadTooLargeException)
      throw error;
    if (
      error instanceof Error &&
      /^Parser (?:cannot parse input|has expected)/.test(error.message)
    ) {
      throw new BadRequestException('Malformed bot configuration JSON');
    }
    if (error instanceof RangeError && error.message.includes('maxPackedLength')) {
      throw new PayloadTooLargeException('Config value is too large');
    }
    throw error;
  } finally {
    stream.destroy();
  }
}

export function* configBundleEntries(bundle: Record<string, unknown>): Generator<BundleEntry> {
  yield { section: 'version', value: bundle.version };
  for (const section of sections) {
    const rows = bundle[section];
    if (Array.isArray(rows)) {
      for (const value of rows) yield { section, value };
    }
  }
}
