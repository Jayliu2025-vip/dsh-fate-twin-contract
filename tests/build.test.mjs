import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import * as build from '../scripts/build-client.mjs';

test('build text normalization converts CRLF and lone CR to deterministic LF', () => {
  assert.equal(
    build.normalizeText?.('source\r\nrule\rlegacy\nend'),
    'source\nrule\nlegacy\nend',
  );
});

test('generated client bundle contains LF only and exactly one final newline', async () => {
  const bundle = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');

  assert.doesNotMatch(bundle, /\r/);
  assert.match(bundle, /[^\n]\n$/);
  assert.doesNotMatch(bundle, /\n\n$/);
});
