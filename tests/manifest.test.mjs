import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

test('package manifest declares the installable DSH package contract', async () => {
  const pkg = require('../package.json');
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const expectedPackage = {
    name: 'dsh-fate-twin-contract',
    version: '0.1.0',
    description: 'Unofficial Fate-inspired Archer × Rin skin for the DeepSeek Harness Web GUI',
    license: 'SEE LICENSE IN NOTICE.md',
    type: 'module',
    main: 'lib/index.js',
    exports: { '.': './lib/index.js', './client': './lib/client.js', './package.json': './package.json' },
    files: ['lib', 'assets/preview', 'skin.json', 'cordis.patch.yml', 'README.md', 'README.en.md', 'CHANGELOG.md', 'SECURITY.md', 'LICENSE', 'NOTICE.md'],
    scripts: {
      assets: 'node scripts/optimize-assets.mjs',
      build: 'node scripts/build-client.mjs',
      check: 'node scripts/check.mjs',
      'test:unit': 'node --test tests/*.test.mjs',
      'test:visual': 'node tests/visual.mjs',
      preview: 'node tests/visual.mjs --write-previews',
      test: 'npm run build && npm run test:unit && npm run test:visual',
      'pack:check': 'npm pack --dry-run'
    },
    keywords: ['deepseek-harness', 'dsh', 'dsh-plugin', 'theme', 'skin', 'fate-stay-night', 'archer', 'tohsaka-rin'],
    repository: { type: 'git', url: 'git+https://github.com/Jayliu2025-vip/dsh-fate-twin-contract.git' },
    bugs: { url: 'https://github.com/Jayliu2025-vip/dsh-fate-twin-contract/issues' },
    homepage: 'https://github.com/Jayliu2025-vip/dsh-fate-twin-contract#readme',
    engines: { node: '>=22' },
    dsh: { bundle: { patch: './cordis.patch.yml' }, client: { inject: [], platform: 'web' } },
    devDependencies: { playwright: '1.62.1', sharp: '0.35.3' }
  };
  assert.deepEqual(pkg, expectedPackage);

  assert.equal(pkg.name, 'dsh-fate-twin-contract');
  assert.equal(pkg.version, '0.1.0');
  assert.equal(pkg.description, 'Unofficial Fate-inspired Archer × Rin skin for the DeepSeek Harness Web GUI');
  assert.equal(pkg.license, 'SEE LICENSE IN NOTICE.md');
  assert.equal(lock.packages[''].license, 'SEE LICENSE IN NOTICE.md');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.main, 'lib/index.js');
  assert.deepEqual(pkg.exports['.'], './lib/index.js');
  assert.deepEqual(pkg.exports['./client'], './lib/client.js');
  assert.deepEqual(pkg.exports['./package.json'], './package.json');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.deepEqual(pkg.dsh.client.inject, []);
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal('immediately' in pkg.dsh.client, false);
  assert.equal(pkg.engines.node, '>=22');
  assert.deepEqual(pkg.repository, {
    type: 'git',
    url: 'git+https://github.com/Jayliu2025-vip/dsh-fate-twin-contract.git'
  });
  assert.equal(pkg.homepage, 'https://github.com/Jayliu2025-vip/dsh-fate-twin-contract#readme');
  assert.deepEqual(pkg.files, ['lib', 'assets/preview', 'skin.json', 'cordis.patch.yml', 'README.md', 'README.en.md', 'CHANGELOG.md', 'SECURITY.md', 'LICENSE', 'NOTICE.md']);
  assert.deepEqual(pkg.scripts, {
    assets: 'node scripts/optimize-assets.mjs',
    build: 'node scripts/build-client.mjs',
    check: 'node scripts/check.mjs',
    'test:unit': 'node --test tests/*.test.mjs',
    'test:visual': 'node tests/visual.mjs',
    preview: 'node tests/visual.mjs --write-previews',
    test: 'npm run build && npm run test:unit && npm run test:visual',
    'pack:check': 'npm pack --dry-run'
  });
  assert.deepEqual(pkg.keywords, ['deepseek-harness', 'dsh', 'dsh-plugin', 'theme', 'skin', 'fate-stay-night', 'archer', 'tohsaka-rin']);
  for (const entry of Object.values(lock.packages)) {
    if (entry?.resolved) assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\//);
  }
});

test('skin and Cordis manifests declare identity, wiring, and previews', async () => {
  const skin = JSON.parse(await readFile(new URL('../skin.json', import.meta.url), 'utf8'));
  const expectedSkin = {
    id: 'fate-twin-contract',
    name: '赤钢契约 · 红 A × 凛',
    nameEn: 'Twin Contract · Archer × Rin',
    author: 'Jayliu2025-vip',
    tagline: '赤钢与宝石的双生契约 · 原创同人主视觉 · 昼夜双模式',
    description: '以红 A 与远坂凛为双主角的非官方 DeepSeek Harness Web 皮肤，使用原创同人插画、离线资源、亮暗双模式和克制动效。',
    tags: ['fate', 'archer', 'rin', 'anime', 'light', 'dark', 'offline'],
    accent: '#9f303b',
    bodyAttr: 'data-dsh-fate-twin-contract',
    package: 'dsh-fate-twin-contract',
    wiring: { id: 'ui-skin-fate-twin-contract', bundleWired: false },
    preview: { light: 'assets/preview/light.webp', dark: 'assets/preview/dark.webp' },
    order: 50
  };
  assert.deepEqual(skin, expectedSkin);

  assert.equal(skin.id, 'fate-twin-contract');
  assert.equal(skin.name, '赤钢契约 · 红 A × 凛');
  assert.equal(skin.nameEn, 'Twin Contract · Archer × Rin');
  assert.equal(skin.author, 'Jayliu2025-vip');
  assert.equal(skin.tagline, '赤钢与宝石的双生契约 · 原创同人主视觉 · 昼夜双模式');
  assert.equal(skin.bodyAttr, 'data-dsh-fate-twin-contract');
  assert.equal(skin.package, 'dsh-fate-twin-contract');
  assert.equal(skin.wiring.id, 'ui-skin-fate-twin-contract');
  assert.equal(skin.preview.light, 'assets/preview/light.webp');
  assert.equal(skin.preview.dark, 'assets/preview/dark.webp');
  assert.equal(skin.description, '以红 A 与远坂凛为双主角的非官方 DeepSeek Harness Web 皮肤，使用原创同人插画、离线资源、亮暗双模式和克制动效。');
  assert.deepEqual(skin.tags, ['fate', 'archer', 'rin', 'anime', 'light', 'dark', 'offline']);
  assert.equal(skin.accent, '#9f303b');
  assert.equal(skin.wiring.bundleWired, false);
  assert.equal(skin.order, 50);

  const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8');
  const patchContent = patch.replace(/\r\n?/g, '\n').split('\n').filter(line => !/^\s*(#|$)/.test(line)).join('\n');
  assert.equal(patchContent, '- insert:\n    - id: ui-skin-fate-twin-contract\n      name: \'dsh-fate-twin-contract\'');
});

test('host entry exposes a valid no-op Cordis plugin', async () => {
  const namespace = await import('../lib/index.js');
  const plugin = namespace.default ?? namespace;
  assert.ok(typeof plugin === 'function' || typeof plugin?.apply === 'function');
});
