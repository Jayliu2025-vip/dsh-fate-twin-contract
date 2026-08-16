import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

import * as integrity from '../scripts/check.mjs';

const {
  assertCordisInsertion,
  decodeEmbeddedWebps,
  detectSensitiveLeak,
  parseNpmPackArchive,
} = integrity;

const root = fileURLToPath(new URL('../', import.meta.url));

function writeOctal(header, offset, length, value) {
  const text = value.toString(8).padStart(length - 1, '0');
  header.write(`${text}\0`, offset, length, 'ascii');
}

function createTar(entries) {
  const chunks = [];
  for (const [name, value] of Object.entries(entries)) {
    const body = Buffer.from(value);
    const header = Buffer.alloc(512);
    header.write(name, 0, 100, 'utf8');
    writeOctal(header, 100, 8, 0o644);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, body.length);
    writeOctal(header, 136, 12, 0);
    header.fill(0x20, 148, 156);
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    const checksum = header.reduce((sum, byte) => sum + byte, 0);
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');

    const padding = Buffer.alloc((512 - (body.length % 512)) % 512);
    chunks.push(header, body, padding);
  }
  chunks.push(Buffer.alloc(1024));
  return Buffer.concat(chunks);
}

function fakeWebp(marker) {
  const buffer = Buffer.alloc(16);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.writeUInt32LE(marker, 12);
  return buffer;
}

function webpCss(...payloads) {
  return payloads
    .map((payload) => `url("data:image/webp;base64,${payload}")`)
    .join('\n');
}

function runIntegrityCheck() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/check.mjs'], {
      cwd: root,
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code, signal) => {
      resolve({ code, signal, stdout, stderr });
    });
  });
}

test('sensitive leakage detector recognizes local paths and supported token families', () => {
  const positives = [
    'C:\\private\\secret.txt',
    'C:/private/secret.txt',
    '\\\\server\\share\\secret.txt',
    JSON.stringify(String.raw`\\server\share\secret.txt`),
    'file:///C:/private/secret.txt',
    '/Users/alice/private/secret.txt',
    '/home/alice/private/secret.txt',
    `gho_${'a'.repeat(16)}`,
    `ghp_${'b'.repeat(16)}`,
    `ghs_${'c'.repeat(16)}`,
    `ghu_${'d'.repeat(16)}`,
    `ghr_${'e'.repeat(16)}`,
    `github_pat_${'f'.repeat(16)}`,
    `npm_${'g'.repeat(16)}`,
    `sk-${'h'.repeat(16)}`,
  ];

  for (const value of positives) {
    assert.ok(detectSensitiveLeak(`value=${value}`), `expected leak for ${value}`);
  }
});

test('sensitive leakage detector ignores CSS, URLs, relative drives, and short token lookalikes', () => {
  const negatives = [
    'background:\\n linear-gradient(red, blue)',
    'https://example.com/home/docs',
    'C:relative-file.txt',
    'release-ghp_short',
    'npm_too-short',
    'sk-antique',
  ];

  for (const value of negatives) {
    assert.equal(detectSensitiveLeak(value), null, `unexpected leak for ${value}`);
  }
});

test('embedded WebP decoder accepts two distinct canonical RIFF payloads', () => {
  const first = fakeWebp(1).toString('base64');
  const second = fakeWebp(2).toString('base64');

  const decoded = decodeEmbeddedWebps(webpCss(first, second));

  assert.equal(decoded.length, 2);
  assert.deepEqual(decoded[0], fakeWebp(1));
  assert.deepEqual(decoded[1], fakeWebp(2));
});

test('embedded WebP decoder rejects empty, malformed, and duplicate payloads', () => {
  const first = fakeWebp(1).toString('base64');
  const second = fakeWebp(2).toString('base64');

  assert.throws(() => decodeEmbeddedWebps(webpCss('', second)), /non-empty/i);
  assert.throws(() => decodeEmbeddedWebps(webpCss('%%%', second)), /canonical base64/i);
  assert.throws(() => decodeEmbeddedWebps(webpCss(first, first)), /duplicate/i);
});

test('Cordis insertion validation requires id and name in the same real insert record', () => {
  const valid = [
    '- insert:',
    '    - id: ui-skin-fate-twin-contract',
    "      name: 'dsh-fate-twin-contract'",
  ].join('\n');
  const commentedAndUnrelated = [
    '# - insert:',
    '#     - id: ui-skin-fate-twin-contract',
    "#       name: 'dsh-fate-twin-contract'",
    '- metadata:',
    '    - id: ui-skin-fate-twin-contract',
    "      name: 'dsh-fate-twin-contract'",
  ].join('\n');
  const splitAcrossItems = [
    '- insert:',
    '    - id: ui-skin-fate-twin-contract',
    '    - label: decoy',
    "      name: 'dsh-fate-twin-contract'",
  ].join('\n');

  assert.doesNotThrow(() => {
    assertCordisInsertion(valid, 'dsh-fate-twin-contract', 'ui-skin-fate-twin-contract');
  });
  assert.throws(
    () => assertCordisInsertion(
      commentedAndUnrelated,
      'dsh-fate-twin-contract',
      'ui-skin-fate-twin-contract',
    ),
    /insertion record/i,
  );
  assert.throws(
    () => assertCordisInsertion(
      splitAcrossItems,
      'dsh-fate-twin-contract',
      'ui-skin-fate-twin-contract',
    ),
    /insertion record/i,
  );
});

test('npm pack archive parser reads package entries and rejects unsafe or truncated tar data', () => {
  const validTar = createTar({
    'package/package.json': '{}',
    'package/lib/client.js': 'client',
  });
  const parsed = parseNpmPackArchive(gzipSync(validTar));
  assert.equal(parsed.get('lib/client.js').toString('utf8'), 'client');

  const unsafeTar = createTar({ 'package/../secret.txt': 'secret' });
  assert.throws(() => parseNpmPackArchive(gzipSync(unsafeTar)), /unsafe archive path/i);

  const truncatedTar = validTar.subarray(0, 700);
  assert.throws(() => parseNpmPackArchive(gzipSync(truncatedTar)), /truncated tar archive/i);
});

test('package integrity checker accepts the built offline skin package', async () => {
  const result = await runIntegrityCheck();
  const output = `${result.stdout}${result.stderr}`;

  assert.equal(result.code, 0, `checker exited with ${result.code ?? result.signal}\n${output}`);
  assert.match(output, /package integrity checks passed/);
});

test('release integrity gate distinguishes repository-only files from packed files', () => {
  assert.deepEqual(integrity.requiredRepositoryPaths, [
    '.gitattributes',
    '.github/workflows/ci.yml',
    'docs/release-notes/v0.1.0.md',
  ]);
  assert.deepEqual(integrity.requiredPackedPaths, [
    'package.json',
    'lib/index.js',
    'lib/client.js',
    'skin.json',
    'cordis.patch.yml',
    'assets/preview/light.webp',
    'assets/preview/dark.webp',
    'README.md',
    'README.en.md',
    'CHANGELOG.md',
    'SECURITY.md',
    'LICENSE',
    'NOTICE.md',
  ]);
});

test('exact packed path validation rejects an unexpected, duplicate, or missing file', () => {
  const expected = ['package.json', 'lib/client.js'];

  assert.doesNotThrow(() => integrity.assertExactPackedPaths(
    ['lib/client.js', 'package.json'],
    expected,
    'fixture metadata',
  ));
  assert.throws(
    () => integrity.assertExactPackedPaths(
      ['package.json', 'lib/client.js', 'lib/extra.js'],
      expected,
      'fixture metadata',
    ),
    /unexpected.*lib\/extra\.js/i,
  );
  assert.throws(
    () => integrity.assertExactPackedPaths(
      ['package.json', 'package.json', 'lib/client.js'],
      expected,
      'fixture metadata',
    ),
    /duplicate.*package\.json/i,
  );
  assert.throws(
    () => integrity.assertExactPackedPaths(
      ['package.json'],
      expected,
      'fixture metadata',
    ),
    /missing.*lib\/client\.js/i,
  );
});

test('packed text detection covers future source maps, markup, styles, and legal files', () => {
  for (const file of [
    'lib/client.js.map',
    'assets/icon.svg',
    'theme.css',
    'index.html',
    'feed.xml',
    'LICENSE',
    'README',
    'CHANGELOG',
    'CHANGES',
    'HISTORY',
    'NOTICE',
    'COPYING',
  ]) {
    assert.equal(integrity.isPackedTextPath?.(file), true, `${file} should be scanned as text`);
  }
  for (const file of ['assets/preview.webp', 'image.png', 'font.woff2']) {
    assert.equal(integrity.isPackedTextPath?.(file), false, `${file} should remain binary`);
  }
});
