import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

import sharp from 'sharp';

const scriptPath = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(scriptPath), '..');
const maxRuntimeAssetBytes = 700 * 1024;
const maxUnpackedBytes = 3 * 1024 * 1024;
export const requiredRepositoryPaths = [
  '.gitattributes',
  '.github/workflows/ci.yml',
  'docs/release-notes/v0.1.0.md',
];
export const requiredPackedPaths = [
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
];

export function detectSensitiveLeak(text) {
  const checks = [
    ['local file URL', /\bfile:\/\/[^\s"'<>)]*/i],
    ['source-escaped UNC path', /(?:^|[^\\])\\\\\\\\[^\\/\s"]+\\\\[^\\/\s"]+/],
    ['UNC path', /(?:^|[^\\])\\\\[^\\/\s]+[\\/][^\\/\s]+/],
    ['absolute drive path', /(?:^|[^A-Za-z0-9])[A-Za-z]:[\\/][^\s"'<>)]*/],
    ['user home path', /(?:^|[^A-Za-z0-9])\/(?:Users|home)\/[^\s"'<>)]*/i],
    [
      'access token',
      /(?:^|[^A-Za-z0-9_-])(?:gho_|ghp_|ghs_|ghu_|ghr_|github_pat_|npm_|sk-)[A-Za-z0-9_-]{16,}(?![A-Za-z0-9_-])/,
    ],
  ];

  for (const [kind, pattern] of checks) {
    const match = pattern.exec(text);
    if (match) return { kind, index: match.index };
  }
  return null;
}

function parseYamlScalar(raw) {
  const singleQuoted = raw.match(/^'((?:[^']|'')*)'(?:\s+#.*)?$/);
  if (singleQuoted) return singleQuoted[1].replaceAll("''", "'");

  const doubleQuoted = raw.match(/^("(?:[^"\\]|\\.)*")(?:\s+#.*)?$/);
  if (doubleQuoted) return JSON.parse(doubleQuoted[1]);

  return raw.replace(/\s+#.*$/, '').trim();
}

export function assertCordisInsertion(patch, packageName, wiringId) {
  const records = [];
  let inInsert = false;
  let current = null;

  for (const line of patch.split(/\r?\n/)) {
    if (/^\s*#/.test(line) || /^\s*$/.test(line)) continue;

    if (/^-\s+insert:\s*(?:#.*)?$/.test(line)) {
      inInsert = true;
      current = null;
      continue;
    }
    if (/^-\s+\S/.test(line)) {
      inInsert = false;
      current = null;
      continue;
    }
    if (!inInsert) continue;

    const idMatch = line.match(/^ {4}-\s+id:\s*(.+?)\s*$/);
    if (idMatch) {
      current = { id: parseYamlScalar(idMatch[1]), name: null };
      records.push(current);
      continue;
    }
    if (/^ {4}-\s+/.test(line)) {
      current = null;
      continue;
    }

    const nameMatch = line.match(/^ {6}name:\s*(.+?)\s*$/);
    if (nameMatch && current) current.name = parseYamlScalar(nameMatch[1]);
  }

  assert.ok(
    records.some((record) => record.id === wiringId && record.name === packageName),
    `Cordis insertion record must pair id ${wiringId} with name ${packageName}`,
  );
}

export function decodeEmbeddedWebps(bundle) {
  const payloads = [...bundle.matchAll(/data:image\/webp;base64,([^"'\\\s);]*)/g)]
    .map((match) => match[1]);
  assert.equal(payloads.length, 2, 'client bundle must contain exactly two complete WebP data URLs');

  const decoded = payloads.map((payload, index) => {
    assert.ok(payload.length > 0, `embedded WebP ${index + 1} must be non-empty`);
    assert.match(
      payload,
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/,
      `embedded WebP ${index + 1} must use canonical Base64`,
    );

    const bytes = Buffer.from(payload, 'base64');
    assert.equal(bytes.toString('base64'), payload, `embedded WebP ${index + 1} must use canonical Base64`);
    assert.ok(bytes.length >= 12, `embedded WebP ${index + 1} is truncated`);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', `embedded WebP ${index + 1} lacks RIFF`);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', `embedded WebP ${index + 1} lacks WEBP`);
    assert.equal(
      bytes.readUInt32LE(4) + 8,
      bytes.length,
      `embedded WebP ${index + 1} has an invalid RIFF length`,
    );
    return bytes;
  });

  assert.ok(!decoded[0].equals(decoded[1]), 'embedded WebP payloads must not be duplicates');
  return decoded;
}

function readTarText(buffer, offset, length) {
  const field = buffer.subarray(offset, offset + length);
  const end = field.indexOf(0);
  return field.subarray(0, end === -1 ? field.length : end).toString('utf8');
}

function readTarOctal(buffer, offset, length, label) {
  const raw = readTarText(buffer, offset, length).trim();
  assert.match(raw, /^[0-7]+$/, `invalid tar ${label}`);
  const value = Number.parseInt(raw, 8);
  assert.ok(Number.isSafeInteger(value), `invalid tar ${label}`);
  return value;
}

function normalizeArchivePath(archivePath, typeFlag) {
  assert.ok(archivePath && !archivePath.includes('\0'), 'unsafe archive path');
  assert.ok(!archivePath.startsWith('/') && !/^[A-Za-z]:/.test(archivePath), 'unsafe archive path');
  assert.ok(!archivePath.includes('\\'), 'unsafe archive path');

  const segments = archivePath.split('/');
  assert.ok(!segments.some((segment) => segment === '.' || segment === '..'), 'unsafe archive path');
  assert.equal(segments[0], 'package', 'unsafe archive path outside package prefix');

  const relativeSegments = segments.slice(1).filter((segment) => segment !== '');
  if (relativeSegments.length === 0 && typeFlag === '5') return null;
  assert.ok(relativeSegments.length > 0, 'unsafe archive path');
  return relativeSegments.join('/');
}

export function parseNpmPackArchive(compressedArchive) {
  const tar = gunzipSync(compressedArchive);
  const entries = new Map();
  let offset = 0;
  let foundEndMarker = false;

  while (offset < tar.length) {
    assert.ok(offset + 512 <= tar.length, 'truncated tar archive header');
    const header = tar.subarray(offset, offset + 512);

    if (header.every((byte) => byte === 0)) {
      assert.ok(tar.length - offset >= 1024, 'truncated tar archive end marker');
      assert.ok(tar.subarray(offset).every((byte) => byte === 0), 'unsafe data after tar end marker');
      foundEndMarker = true;
      break;
    }

    const expectedChecksum = readTarOctal(header, 148, 8, 'checksum');
    const checksumHeader = Buffer.from(header);
    checksumHeader.fill(0x20, 148, 156);
    const actualChecksum = checksumHeader.reduce((sum, byte) => sum + byte, 0);
    assert.equal(actualChecksum, expectedChecksum, 'invalid tar header checksum');

    const name = readTarText(header, 0, 100);
    const prefix = readTarText(header, 345, 155);
    const archivePath = prefix ? `${prefix}/${name}` : name;
    const typeFlag = String.fromCharCode(header[156] || 0);
    const size = readTarOctal(header, 124, 12, 'entry size');
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const paddedEnd = dataStart + Math.ceil(size / 512) * 512;
    assert.ok(dataEnd <= tar.length && paddedEnd <= tar.length, 'truncated tar archive data');

    assert.ok(typeFlag === '0' || typeFlag === '\0' || typeFlag === '5', 'unsafe tar entry type');
    const relativePath = normalizeArchivePath(archivePath, typeFlag);
    if (typeFlag === '5') {
      assert.equal(size, 0, 'tar directory entry must be empty');
    } else {
      assert.ok(relativePath, 'unsafe archive path');
      assert.ok(!entries.has(relativePath), `duplicate tar entry ${relativePath}`);
      entries.set(relativePath, Buffer.from(tar.subarray(dataStart, dataEnd)));
    }

    offset = paddedEnd;
  }

  assert.ok(foundEndMarker, 'truncated tar archive end marker');
  return entries;
}

function runNpmPack(projectRoot, destination) {
  return new Promise((resolve, reject) => {
    const args = ['pack', '--json', '--ignore-scripts', '--pack-destination', destination];
    let child;
    if (process.platform === 'win32') {
      assert.doesNotMatch(destination, /[%!"\r\n]/, 'unsafe temporary pack destination');
      child = spawn(`npm.cmd pack --json --ignore-scripts --pack-destination "${destination}"`, {
        cwd: projectRoot,
        shell: true,
        windowsHide: true,
      });
    } else {
      child = spawn('npm', args, { cwd: projectRoot, windowsHide: true });
    }

    let stdout = '';
    let stderr = '';
    let settled = false;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    child.once('close', (code, signal) => {
      if (settled) return;
      settled = true;
      if (code !== 0) {
        reject(new Error(`npm pack exited with ${code ?? signal}\n${stdout}${stderr}`));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

function parsePackJson(output) {
  let parsed;
  try {
    parsed = JSON.parse(output.stdout);
  } catch (error) {
    throw new Error(`npm pack returned invalid JSON\n${output.stdout}${output.stderr}`, { cause: error });
  }
  const pack = Array.isArray(parsed) ? parsed[0] : parsed;
  assert.ok(pack && typeof pack === 'object', 'npm pack must return a package object');
  return pack;
}

function normalizePackJsonPath(filePath) {
  assert.ok(typeof filePath === 'string' && filePath.length > 0, 'npm pack reported an invalid path');
  assert.ok(!filePath.startsWith('/') && !/^[A-Za-z]:/.test(filePath), 'npm pack reported an unsafe path');
  assert.ok(!filePath.includes('\\'), 'npm pack reported an unsafe path');
  const segments = filePath.split('/');
  assert.ok(!segments.some((segment) => !segment || segment === '.' || segment === '..'), 'npm pack reported an unsafe path');
  return segments.join('/');
}

export function assertExactPackedPaths(actualPaths, expectedPaths, label = 'packed files') {
  const expected = new Set(expectedPaths);
  assert.equal(expected.size, expectedPaths.length, `${label} expected allowlist contains duplicates`);

  const actual = new Set();
  for (const filePath of actualPaths) {
    assert.ok(!actual.has(filePath), `${label} contains duplicate ${filePath}`);
    actual.add(filePath);
    assert.ok(expected.has(filePath), `${label} contains unexpected ${filePath}`);
  }

  for (const filePath of expectedPaths) {
    assert.ok(actual.has(filePath), `${label} is missing ${filePath}`);
  }
}

export function isPackedTextPath(filePath) {
  const extension = path.posix.extname(filePath).toLowerCase();
  const basename = path.posix.basename(filePath);
  return [
    '.js',
    '.mjs',
    '.json',
    '.yml',
    '.yaml',
    '.md',
    '.txt',
    '.map',
    '.svg',
    '.css',
    '.html',
    '.htm',
    '.xml',
  ].includes(extension)
    || /^(?:licen[cs]e|copying|notice|readme|changelog|changes|history)(?:[.-]|$)/i.test(basename);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function validateTemporaryDirectory(directory) {
  const resolved = path.resolve(directory);
  const expectedParent = path.resolve(tmpdir());
  const samePath = process.platform === 'win32'
    ? path.dirname(resolved).toLowerCase() === expectedParent.toLowerCase()
    : path.dirname(resolved) === expectedParent;
  assert.ok(samePath, 'temporary pack directory escaped the system temp directory');
  assert.match(path.basename(resolved), /^dsh-fate-integrity-[^\\/]+$/);
  return resolved;
}

export async function main() {
  const fromRoot = (...parts) => path.join(root, ...parts);
  const [packageText, skinText, patch, rootBundle, lightAsset, darkAsset] = await Promise.all([
    readFile(fromRoot('package.json'), 'utf8'),
    readFile(fromRoot('skin.json'), 'utf8'),
    readFile(fromRoot('cordis.patch.yml'), 'utf8'),
    readFile(fromRoot('lib', 'client.js')),
    readFile(fromRoot('assets', 'runtime', 'twin-contract-light.webp')),
    readFile(fromRoot('assets', 'runtime', 'twin-contract-dark.webp')),
  ]);
  const pkg = JSON.parse(packageText);
  const skin = JSON.parse(skinText);

  assert.equal(pkg.name, skin.package, 'package.json name must match skin.json package');
  assert.equal(pkg.license, 'SEE LICENSE IN NOTICE.md', 'package license must point to mixed terms');
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml', 'DSH patch path must be stable');
  assertCordisInsertion(patch, pkg.name, skin.wiring.id);
  await Promise.all(
    [...requiredRepositoryPaths, ...requiredPackedPaths]
      .map((file) => access(fromRoot(file))),
  );

  for (const file of [
    'assets/runtime/twin-contract-light.webp',
    'assets/runtime/twin-contract-dark.webp',
  ]) {
    const details = await stat(fromRoot(file));
    assert.ok(details.size <= maxRuntimeAssetBytes, `${file} exceeds 700 KiB (${details.size} bytes)`);
  }

  const createdDirectory = await mkdtemp(path.join(path.resolve(tmpdir()), 'dsh-fate-integrity-'));
  const packDirectory = validateTemporaryDirectory(createdDirectory);
  try {
    const packOutput = await runNpmPack(root, packDirectory);
    const pack = parsePackJson(packOutput);
    assert.ok(Number.isFinite(pack.unpackedSize), 'npm pack must report unpackedSize');
    assert.ok(pack.unpackedSize <= maxUnpackedBytes, `package exceeds 3 MiB (${pack.unpackedSize} bytes)`);

    assert.ok(Array.isArray(pack.files), 'npm pack must report files');
    const normalizedPackPaths = pack.files.map((file) => normalizePackJsonPath(file.path));
    assertExactPackedPaths(normalizedPackPaths, requiredPackedPaths, 'npm pack metadata');
    const packFilePaths = new Set(normalizedPackPaths);

    assert.ok(typeof pack.filename === 'string' && pack.filename.length > 0, 'npm pack must report filename');
    assert.equal(path.basename(pack.filename), pack.filename, 'npm pack returned an unsafe filename');
    const archivePath = path.resolve(packDirectory, pack.filename);
    assert.equal(path.dirname(archivePath), packDirectory, 'npm pack archive escaped its destination');
    const archiveEntries = parseNpmPackArchive(await readFile(archivePath));
    assertExactPackedPaths([...archiveEntries.keys()], requiredPackedPaths, 'packed archive');

    const packedBundle = archiveEntries.get('lib/client.js');
    assert.ok(packedBundle.equals(rootBundle), 'packed client bundle differs from the built root bundle');

    for (const [filePath, bytes] of archiveEntries) {
      if (!isPackedTextPath(filePath)) continue;
      const leak = detectSensitiveLeak(bytes.toString('utf8'));
      assert.ok(!leak, `${filePath} contains ${leak?.kind ?? 'sensitive data'}`);
    }

    const bundleText = packedBundle.toString('utf8');
    for (const marker of [
      'data-dsh-fate-twin-contract',
      'prefers-reduced-motion: reduce',
      'forced-colors: active',
    ]) {
      assert.ok(bundleText.includes(marker), `packed client bundle is missing ${marker}`);
    }
    assert.doesNotMatch(bundleText, /https?:\/\//i, 'packed client bundle must not contain network URLs');

    const embeddedWebps = decodeEmbeddedWebps(bundleText);
    for (const [index, bytes] of embeddedWebps.entries()) {
      assert.ok(bytes.length <= maxRuntimeAssetBytes, `embedded WebP ${index + 1} exceeds 700 KiB`);
      const metadata = await sharp(bytes).metadata();
      assert.equal(metadata.format, 'webp', `embedded WebP ${index + 1} has the wrong format`);
      assert.equal(metadata.width, 1920, `embedded WebP ${index + 1} has the wrong width`);
      assert.equal(metadata.height, 1080, `embedded WebP ${index + 1} has the wrong height`);
    }

    const embeddedHashes = embeddedWebps.map(sha256).sort();
    const runtimeHashes = [lightAsset, darkAsset].map(sha256).sort();
    assert.deepEqual(embeddedHashes, runtimeHashes, 'embedded WebPs do not match the runtime assets');

    const entryCount = pack.entryCount ?? pack.files.length;
    assert.ok(Number.isInteger(entryCount), 'npm pack must report entryCount');
    const packedPaths = [...packFilePaths].sort().join(',');
    const shortHashes = embeddedHashes.map((hash) => hash.slice(0, 12)).join(',');
    console.log(
      `package integrity checks passed (entryCount=${entryCount}, unpackedSize=${pack.unpackedSize}, packedPaths=${packedPaths}, webpSha256=${shortHashes})`,
    );
  } finally {
    await rm(packDirectory, { recursive: true, force: true });
  }
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  const invoked = path.resolve(process.argv[1]);
  if (process.platform === 'win32') return invoked.toLowerCase() === scriptPath.toLowerCase();
  return invoked === scriptPath;
}

if (isDirectExecution()) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack ?? error.message : error);
    process.exitCode = 1;
  });
}
