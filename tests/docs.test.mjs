import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const installCommand = 'dsh plugin --profile web add github:Jayliu2025-vip/dsh-fate-twin-contract';
const removeCommand = 'dsh plugin --profile web remove dsh-fate-twin-contract';

async function read(relativePath) {
  return readFile(new URL(relativePath, root), 'utf8');
}

test('Chinese README documents install, removal, patch wiring, previews, and safety boundaries', async () => {
  const text = await read('README.md');

  for (const required of [
    'Fate / Twin Contract · 赤钢契约',
    installCommand,
    removeCommand,
    'ui-skin-fate-twin-contract',
    'cordis.patch.yml',
    '非官方',
    '离线',
    'assets/preview/light.webp',
    'assets/preview/dark.webp',
    "name: 'dsh-fate-twin-contract'",
    'README.en.md',
    'NOTICE.md',
  ]) {
    assert.ok(text.includes(required), `README.md is missing ${required}`);
  }

  assert.match(text, /红\s*A\s*[×x]\s*远坂凛/i);
  assert.match(text, /不会发起任何网络请求|无(?:任何)?网络请求|不(?:会)?发起网络请求/);
  assert.match(text, /对话/);
  assert.match(text, /工作区/);
  assert.match(text, /模型配置/);
  assert.match(text, /本地存储|localStorage/i);
  assert.match(text, /prefers-reduced-motion|减少动画/i);
  assert.match(text, /forced-colors|强制颜色/i);
  assert.match(text, /npm ci/);
  assert.match(text, /npm run pack:check/);
});

test('English README mirrors install, removal, previews, wiring, and offline unofficial status', async () => {
  const text = await read('README.en.md');

  for (const required of [
    'Fate / Twin Contract',
    installCommand,
    removeCommand,
    'ui-skin-fate-twin-contract',
    'cordis.patch.yml',
    'unofficial',
    'offline',
    'assets/preview/light.webp',
    'assets/preview/dark.webp',
    "name: 'dsh-fate-twin-contract'",
    'README.md',
    'NOTICE.md',
  ]) {
    assert.ok(text.toLowerCase().includes(required.toLowerCase()), `README.en.md is missing ${required}`);
  }

  assert.match(text, /Archer\s*[×x]\s*Rin/i);
  assert.match(text, /no network requests?/i);
  assert.match(text, /conversations?/i);
  assert.match(text, /workspaces?/i);
  assert.match(text, /model configuration/i);
  assert.match(text, /localStorage|local storage/i);
  assert.match(text, /prefers-reduced-motion/i);
  assert.match(text, /forced-colors/i);
});

test('license and notice keep code rights separate from original generated fan artwork', async () => {
  const [license, notice] = await Promise.all([
    read('LICENSE'),
    read('NOTICE.md'),
  ]);

  assert.ok(license.startsWith('MIT License\n'));
  assert.match(license, /Copyright \(c\) 2026 Jayliu2025-vip/);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);

  for (const required of [
    'TYPE-MOON',
    'Aniplex',
    'ufotable',
    'assets/source',
    'assets/runtime',
    'assets/preview',
  ]) {
    assert.ok(notice.includes(required), `NOTICE.md is missing ${required}`);
  }
  assert.match(
    notice,
    /character artwork under `assets\/source` and `assets\/runtime` is original generated fan artwork created for this plugin/i,
  );
  assert.match(
    notice,
    /images under `assets\/preview` are project-generated composite screenshots of the synthetic UI containing that fan artwork/i,
  );
  assert.match(
    notice,
    /because they incorporate the excluded character artwork, the preview images are also not included in the MIT code and CSS grant/i,
  );
  assert.doesNotMatch(
    notice,
    /images under[^.]*assets\/source[^.]*assets\/runtime[^.]*assets\/preview[^.]*original generated fan artwork/i,
  );
  assert.match(notice, /only as part of (?:an )?(?:unchanged or modified )?plugin/i);
  assert.match(notice, /not (?:be )?extract(?:ed)? or sell|must not be extracted or sold/i);
  assert.match(notice, /no official screenshots/i);
  assert.match(notice, /key art/i);
  assert.match(notice, /logos/i);
  assert.match(notice, /animation frames/i);
  assert.match(notice, /dialogue/i);
  assert.match(notice, /music/i);
  assert.match(notice, /sound/i);
});

test('security policy limits reports to synthetic reproduction and presentation-only behavior', async () => {
  const text = await read('SECURITY.md');

  assert.match(text, /private GitHub security advisory/i);
  assert.match(text, /synthetic/i);
  for (const required of ['conversations', 'profiles', 'tokens', 'workspaces', 'network', 'model', 'localStorage']) {
    assert.match(text, new RegExp(required, 'i'));
  }
  assert.doesNotMatch(text, /(?:respond|response|acknowledge|resolve)[^\n]{0,30}(?:hour|day|business day)/i);
});

test('changelog and release notes describe the dated v0.1.0 public release', async () => {
  const [changelog, releaseNotes] = await Promise.all([
    read('CHANGELOG.md'),
    read('docs/release-notes/v0.1.0.md'),
  ]);

  assert.match(changelog, /0\.1\.0\s*-\s*2026-08-16/);
  for (const required of ['artwork', 'lifecycle', 'responsive', 'accessibility', 'synthetic']) {
    assert.match(changelog, new RegExp(required, 'i'));
  }

  assert.match(releaseNotes, /first public/i);
  assert.match(releaseNotes, /unofficial/i);
  assert.match(releaseNotes, /Archer\s*[×x]\s*Rin/i);
  assert.match(releaseNotes, /DSH Web GUI/i);
  assert.ok(releaseNotes.includes(installCommand));
});

test('CI uses read-only permissions and runs the complete verification pipeline', async () => {
  const text = await read('.github/workflows/ci.yml');

  assert.match(text, /^name:\s*ci\s*$/m);
  assert.match(text, /^\s*push:\s*$/m);
  assert.match(text, /^\s*pull_request:\s*$/m);
  assert.match(text, /^\s*contents:\s*read\s*$/m);
  assert.match(text, /runs-on:\s*ubuntu-latest/);
  assert.match(text, /actions\/checkout@v4/);
  assert.match(text, /actions\/setup-node@v4/);
  assert.match(text, /node-version:\s*22/);
  assert.match(text, /cache:\s*npm/);
  for (const command of [
    'npm ci',
    'npx playwright install --with-deps chromium',
    'npm run build',
    'npm run check',
    'npm test',
    'npm run pack:check',
    'git diff --exit-code',
  ]) {
    assert.ok(text.includes(command), `CI is missing ${command}`);
  }
  assert.match(text, /actions\/upload-artifact@v4/);
  assert.match(text, /if:\s*always\(\)/);
  assert.match(text, /if-no-files-found:\s*ignore/);
  assert.doesNotMatch(text, /^\s*contents:\s*write\s*$/m);
});
