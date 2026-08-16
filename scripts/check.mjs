import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fromRoot = (...parts) => path.join(root, ...parts);

const [packageText, skinText, patch, bundle] = await Promise.all([
  readFile(fromRoot('package.json'), 'utf8'),
  readFile(fromRoot('skin.json'), 'utf8'),
  readFile(fromRoot('cordis.patch.yml'), 'utf8'),
  readFile(fromRoot('lib', 'client.js'), 'utf8'),
]);

const pkg = JSON.parse(packageText);
const skin = JSON.parse(skinText);

assert.equal(pkg.name, skin.package, 'package.json name must match skin.json package');
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml', 'DSH patch path must be stable');
assert.ok(patch.includes(`name: '${pkg.name}'`), 'patch must contain the exact package name');
assert.ok(patch.includes(`id: ${skin.wiring.id}`), 'patch must contain the exact wiring id');

for (const marker of [
  'data-dsh-fate-twin-contract',
  'prefers-reduced-motion: reduce',
  'forced-colors: active',
]) {
  assert.ok(bundle.includes(marker), `client bundle is missing ${marker}`);
}

const embeddedWebpCount = bundle.match(/data:image\/webp;base64,/g)?.length ?? 0;
assert.equal(embeddedWebpCount, 2, 'client bundle must contain exactly two embedded WebP images');
assert.doesNotMatch(bundle, /https?:\/\//i, 'client bundle must not contain network URLs');
assert.doesNotMatch(
  bundle,
  /(?:^|[^A-Za-z0-9])[A-Za-z]:\\/m,
  'client bundle must not contain absolute Windows paths',
);
assert.doesNotMatch(bundle, /\/(?:Users|home)\//i, 'client bundle must not contain user home paths');
assert.doesNotMatch(
  bundle,
  /(?:gho_|github_pat_|sk-)[A-Za-z0-9_-]{16,}/,
  'client bundle must not contain access tokens',
);

const requiredFiles = [
  'lib/index.js',
  'lib/client.js',
  'skin.json',
  'cordis.patch.yml',
];
await Promise.all(requiredFiles.map((file) => access(fromRoot(file))));

const maxRuntimeAssetBytes = 700 * 1024;
for (const file of [
  'assets/runtime/twin-contract-light.webp',
  'assets/runtime/twin-contract-dark.webp',
]) {
  const details = await stat(fromRoot(file));
  assert.ok(
    details.size <= maxRuntimeAssetBytes,
    `${file} exceeds 700 KiB (${details.size} bytes)`,
  );
}

function npmPackDryRun() {
  return new Promise((resolve, reject) => {
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const child = process.platform === 'win32'
      ? spawn(`${npmCommand} pack --dry-run --json`, {
          cwd: root,
          shell: true,
          windowsHide: true,
        })
      : spawn(npmCommand, ['pack', '--dry-run', '--json'], {
          cwd: root,
          windowsHide: true,
        });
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

const packOutput = await npmPackDryRun();
let packJson;
try {
  packJson = JSON.parse(packOutput.stdout);
} catch (error) {
  throw new Error(`npm pack returned invalid JSON\n${packOutput.stdout}${packOutput.stderr}`, {
    cause: error,
  });
}

const pack = Array.isArray(packJson) ? packJson[0] : packJson;
assert.ok(pack && typeof pack === 'object', 'npm pack must return a package object');
assert.ok(Number.isFinite(pack.unpackedSize), 'npm pack must report unpackedSize');
assert.ok(pack.unpackedSize <= 3 * 1024 * 1024, `package exceeds 3 MiB (${pack.unpackedSize} bytes)`);

const entryCount = pack.entryCount ?? pack.files?.length;
assert.ok(Number.isInteger(entryCount), 'npm pack must report entryCount');
console.log(`package integrity checks passed (entryCount=${entryCount}, unpackedSize=${pack.unpackedSize})`);
