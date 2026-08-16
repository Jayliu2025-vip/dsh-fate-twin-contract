# Fate / Twin Contract DSH Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, verify, and publicly release an unofficial Archer × Rin light/dark skin for the DeepSeek Harness Web GUI.

**Architecture:** Ship a prebuilt, presentation-only DSH Web client bundle that injects one ownership-scoped stylesheet and retracts every mutation through `ctx.effect`. Keep editable CSS and the module-loader template in `src/`, generate `lib/client.js` deterministically with two locally embedded WebP backgrounds, and validate behavior against a synthetic DSH three-pane fixture rather than touching a real user profile.

**Tech Stack:** Node.js 22+, ESM, DSH browser module loader, CSS custom properties, Sharp 0.35.3, Playwright 1.62.1, Node's built-in test runner, GitHub Actions, GitHub CLI.

---

## File responsibility map

- `package.json` — installable package contract, DSH manifest, scripts, development dependencies.
- `package-lock.json` — reproducible dependency resolution.
- `skin.json` — skin-gallery discovery metadata and preview wiring.
- `cordis.patch.yml` — inserts the package into the DSH Web plugin roster.
- `src/client.js` — readable DSH module-loader template and reversible lifecycle.
- `src/theme.css` — all scoped theme tokens, component styling, responsive and accessibility fallbacks.
- `lib/index.js` — no-op server-side ESM entry required by the package contract.
- `lib/client.js` — committed, generated browser bundle used by GitHub installation.
- `assets/source/` — original generated source images retained as provenance evidence.
- `assets/runtime/` — optimized light/dark WebP files consumed by the build.
- `assets/preview/` — browser-rendered light/dark plugin screenshots used by metadata and README.
- `scripts/optimize-assets.mjs` — deterministic crop, resize, WebP conversion, and size enforcement.
- `scripts/build-client.mjs` — embeds runtime art into CSS and produces `lib/client.js`.
- `scripts/check.mjs` — validates manifest consistency, runtime isolation, package contents, and size budgets.
- `tests/*.test.mjs` — manifest, assets, CSS, lifecycle, documentation, and packaging tests.
- `tests/fixture/index.html` — synthetic DSH-like UI; contains no real user data.
- `tests/visual.mjs` — Playwright light/dark/responsive/accessibility smoke checks and preview capture.
- `README.md` / `README.en.md` — Chinese/English installation, behavior, privacy, recovery, and development guide.
- `LICENSE` / `NOTICE.md` — MIT code grant and separate fan-art/rights boundary.
- `SECURITY.md` — vulnerability reporting and local-only security model.
- `CHANGELOG.md` — versioned release notes.
- `docs/release-notes/v0.1.0.md` — GitHub Release body.
- `.github/workflows/ci.yml` — clean checkout build, checks, tests, and pack verification.

### Task 1: Lock the installable DSH package contract

**Files:**
- Create: `tests/manifest.test.mjs`
- Create: `package.json`
- Create: `skin.json`
- Create: `cordis.patch.yml`
- Create: `lib/index.js`
- Create: `package-lock.json`

- [ ] **Step 1: Write the failing manifest test**

Create `tests/manifest.test.mjs`:

```js
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const read = (path) => readFile(new URL(path, root), 'utf8')

test('package exposes a prebuilt DSH Web client', async () => {
  const pkg = JSON.parse(await read('package.json'))
  assert.equal(pkg.name, 'dsh-fate-twin-contract')
  assert.equal(pkg.version, '0.1.0')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.main, 'lib/index.js')
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./client'], './lib/client.js')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(pkg.dsh.client.inject, [])
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  assert.equal(pkg.engines.node, '>=22')
})

test('skin metadata and patch use the same package identity', async () => {
  const skin = JSON.parse(await read('skin.json'))
  const patch = await read('cordis.patch.yml')
  assert.equal(skin.id, 'fate-twin-contract')
  assert.equal(skin.bodyAttr, 'data-dsh-fate-twin-contract')
  assert.equal(skin.package, 'dsh-fate-twin-contract')
  assert.equal(skin.wiring.id, 'ui-skin-fate-twin-contract')
  assert.equal(skin.preview.light, 'assets/preview/light.webp')
  assert.equal(skin.preview.dark, 'assets/preview/dark.webp')
  assert.match(patch, /id: ui-skin-fate-twin-contract/)
  assert.match(patch, /name: 'dsh-fate-twin-contract'/)
})
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/manifest.test.mjs`

Expected: FAIL with `ENOENT` for `package.json`.

- [ ] **Step 3: Create the package manifests and host stub**

Create `package.json`:

```json
{
  "name": "dsh-fate-twin-contract",
  "version": "0.1.0",
  "description": "Unofficial Fate-inspired Archer × Rin skin for the DeepSeek Harness Web GUI",
  "license": "MIT",
  "type": "module",
  "main": "lib/index.js",
  "exports": {
    ".": "./lib/index.js",
    "./client": "./lib/client.js",
    "./package.json": "./package.json"
  },
  "files": [
    "lib",
    "assets/preview",
    "skin.json",
    "cordis.patch.yml",
    "README.md",
    "README.en.md",
    "CHANGELOG.md",
    "SECURITY.md",
    "LICENSE",
    "NOTICE.md"
  ],
  "scripts": {
    "assets": "node scripts/optimize-assets.mjs",
    "build": "node scripts/build-client.mjs",
    "check": "node scripts/check.mjs",
    "test:unit": "node --test tests/*.test.mjs",
    "test:visual": "node tests/visual.mjs",
    "preview": "node tests/visual.mjs --write-previews",
    "test": "npm run build && npm run test:unit && npm run test:visual",
    "pack:check": "npm pack --dry-run"
  },
  "dsh": {
    "bundle": {
      "patch": "./cordis.patch.yml"
    },
    "client": {
      "inject": [],
      "platform": "web",
      "immediately": true
    }
  },
  "keywords": [
    "deepseek-harness",
    "dsh",
    "dsh-plugin",
    "theme",
    "skin",
    "fate-stay-night",
    "archer",
    "tohsaka-rin"
  ],
  "repository": {
    "type": "git",
    "url": "git+https://github.com/Jayliu2025-vip/dsh-fate-twin-contract.git"
  },
  "bugs": {
    "url": "https://github.com/Jayliu2025-vip/dsh-fate-twin-contract/issues"
  },
  "homepage": "https://github.com/Jayliu2025-vip/dsh-fate-twin-contract#readme",
  "engines": {
    "node": ">=22"
  },
  "devDependencies": {
    "playwright": "1.62.1",
    "sharp": "0.35.3"
  }
}
```

Create `skin.json`:

```json
{
  "id": "fate-twin-contract",
  "name": "赤钢契约 · 红 A × 凛",
  "nameEn": "Twin Contract · Archer × Rin",
  "author": "Jayliu2025-vip",
  "tagline": "赤钢与宝石的双生契约 · 原创同人主视觉 · 昼夜双模式",
  "description": "以红 A 与远坂凛为双主角的非官方 DeepSeek Harness Web 皮肤，使用原创同人插画、离线资源、亮暗双模式和克制动效。",
  "tags": ["fate", "archer", "rin", "anime", "light", "dark", "offline"],
  "accent": "#9f303b",
  "bodyAttr": "data-dsh-fate-twin-contract",
  "package": "dsh-fate-twin-contract",
  "wiring": {
    "id": "ui-skin-fate-twin-contract",
    "bundleWired": false
  },
  "preview": {
    "light": "assets/preview/light.webp",
    "dark": "assets/preview/dark.webp"
  },
  "order": 50
}
```

Create `cordis.patch.yml`:

```yaml
# Unofficial Fate / Twin Contract skin for the DSH Web GUI.
- insert:
    - id: ui-skin-fate-twin-contract
      name: 'dsh-fate-twin-contract'
```

Create `lib/index.js`:

```js
// Presentation-only DSH Web skin. No host-side services are required.
export {}
```

- [ ] **Step 4: Install and lock development dependencies**

Run: `npm install`

Expected: `package-lock.json` is created; `npm audit` reports no unresolved high/critical production vulnerability. Record any dev-only advisory before continuing.

- [ ] **Step 5: Run the manifest test**

Run: `node --test tests/manifest.test.mjs`

Expected: 2 tests PASS.

- [ ] **Step 6: Commit the package contract**

```bash
git add package.json package-lock.json skin.json cordis.patch.yml lib/index.js tests/manifest.test.mjs
git commit -m "build: define DSH skin package contract"
```

### Task 2: Generate and optimize the original day/night artwork

**Files:**
- Create: `tests/assets.test.mjs`
- Create: `scripts/optimize-assets.mjs`
- Create: `assets/source/twin-contract-dark.png`
- Create: `assets/source/twin-contract-light.png`
- Create: `assets/runtime/twin-contract-dark.webp`
- Create: `assets/runtime/twin-contract-light.webp`

- [ ] **Step 1: Write the failing asset-budget test**

Create `tests/assets.test.mjs`:

```js
import assert from 'node:assert/strict'
import { stat } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = new URL('../', import.meta.url)
const names = ['twin-contract-light.webp', 'twin-contract-dark.webp']

for (const name of names) {
  test(`${name} is a local 16:9 WebP within budget`, async () => {
    const url = new URL(`assets/runtime/${name}`, root)
    const info = await stat(url)
    const metadata = await sharp(fileURLToPath(url)).metadata()
    assert.equal(metadata.format, 'webp')
    assert.equal(metadata.width, 1920)
    assert.equal(metadata.height, 1080)
    assert.ok(info.size <= 700 * 1024, `${name} is ${info.size} bytes`)
  })
}
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/assets.test.mjs`

Expected: FAIL with `ENOENT` for the first runtime image.

- [ ] **Step 3: Generate the dark original fan-art source**

Use the image-generation tool with this exact art direction:

```text
Create a new original widescreen anime fan-art wallpaper inspired by Fate/stay night, centered on Archer EMIYA and Rin Tohsaka, not copied from any existing poster, screenshot, key art, or animation frame. 16:9 cinematic composition. Archer stands at the extreme left edge, white hair, tanned skin, red outer garment and dark armor, calm guarded posture. Rin stands at the extreme right edge, long black twin-tail hair, red and black modern mage clothing, small ruby-jewel motif, confident posture. Reserve the central 45 percent as clean low-detail negative space for a software chat interface: no faces, hands, weapons, text, symbols, or high-contrast objects in the center. Dark variant: charcoal night, gunmetal structures, muted crimson atmosphere, subtle crossed-blade silhouettes near the edges, fine ruby-and-antique-gold magic-circuit lines. Sophisticated, restrained, desktop-usable, high contrast only at the outer edges. No logo, no typography, no watermark, no signature.
```

Save the returned image as `assets/source/twin-contract-dark.png`. Inspect it with the local image viewer and reject it if either character enters the central safe area, if text/logo appears, or if it resembles a known promotional composition.

- [ ] **Step 4: Create the matching light source by editing the dark composition**

Use the accepted dark source as the referenced image and apply this exact edit:

```text
Keep the exact character poses, camera, left/right placement, and central 45 percent negative space. Transform only the lighting, surfaces, and atmosphere into a light Fate-inspired mage atelier at winter dusk: ivory parchment canvas, wine-red architectural accents, warm gray steel, restrained antique-gold magic-circuit lines, soft ruby highlights. Preserve Archer at the extreme left and Rin at the extreme right. Keep the center quiet and readable. No logo, no typography, no watermark, no signature, and do not imitate an existing poster.
```

Save the result as `assets/source/twin-contract-light.png` and inspect it with the same rejection criteria.

- [ ] **Step 5: Add the deterministic optimizer**

Create `scripts/optimize-assets.mjs`:

```js
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = path.join(root, 'assets', 'source')
const runtimeDir = path.join(root, 'assets', 'runtime')
const variants = ['light', 'dark']
const limit = 700 * 1024

await mkdir(runtimeDir, { recursive: true })

for (const variant of variants) {
  const input = path.join(sourceDir, `twin-contract-${variant}.png`)
  const output = path.join(runtimeDir, `twin-contract-${variant}.webp`)
  await sharp(input)
    .resize(1920, 1080, { fit: 'cover', position: 'centre' })
    .webp({ quality: 82, effort: 6, smartSubsample: true })
    .toFile(output)
  const { size } = await stat(output)
  if (size > limit) throw new Error(`${variant} runtime art exceeds ${limit} bytes: ${size}`)
  process.stdout.write(`${path.relative(root, output)} ${size} bytes\n`)
}
```

- [ ] **Step 6: Optimize and verify the artwork**

Run: `npm run assets && node --test tests/assets.test.mjs`

Expected: both output paths are printed and 2 tests PASS. Inspect both runtime WebP files with the local image viewer after compression.

- [ ] **Step 7: Commit the original and runtime art**

```bash
git add assets/source assets/runtime scripts/optimize-assets.mjs tests/assets.test.mjs
git commit -m "feat: add original Twin Contract artwork"
```

### Task 3: Implement the scoped light/dark visual system

**Files:**
- Create: `tests/theme-css.test.mjs`
- Create: `src/theme.css`

- [ ] **Step 1: Write the failing CSS contract test**

Create `tests/theme-css.test.mjs`:

```js
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const cssUrl = new URL('../src/theme.css', import.meta.url)

test('theme CSS is scoped and contains both appearance modes', async () => {
  const css = await readFile(cssUrl, 'utf8')
  assert.match(css, /body\[data-dsh-fate-twin-contract\]/)
  assert.match(css, /__LIGHT_BACKGROUND__/)
  assert.match(css, /__DARK_BACKGROUND__/)
  assert.match(css, /:not\(\[data-ds-dark-theme\]\)/)
  assert.match(css, /\[data-ds-dark-theme\]/)
  assert.match(css, /--dsw-alias-brand-primary/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.match(css, /forced-colors: active/)
  assert.match(css, /max-width: 800px/)
})

test('every non-at-rule selector is scoped to the skin or its keyframes', async () => {
  const css = await readFile(cssUrl, 'utf8')
  const unsafe = css
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.endsWith('{'))
    .filter((line) => !line.startsWith('@'))
    .filter((line) => !line.includes('body[data-dsh-fate-twin-contract]'))
    .filter((line) => !/^\d+%|^(from|to)\s*\{/.test(line))
  assert.deepEqual(unsafe, [])
})
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/theme-css.test.mjs`

Expected: FAIL with `ENOENT` for `src/theme.css`.

- [ ] **Step 3: Create the complete scoped theme stylesheet**

Create `src/theme.css`:

```css
body[data-dsh-fate-twin-contract] {
  --fate-wallpaper: url("__LIGHT_BACKGROUND__");
  --fate-canvas: #eee5d8;
  --fate-layer-1: rgba(247, 241, 232, 0.93);
  --fate-layer-2: rgba(255, 250, 243, 0.96);
  --fate-border: #d2c0aa;
  --fate-crimson: #862b3c;
  --fate-ruby: #a83a49;
  --fate-gold: #a87935;
  --fate-text: #2d2427;
  --fate-muted: #6f6263;
  --dsw-alias-bg-base: #eee5d8;
  --dsw-alias-bg-layer-1: #f7f1e8;
  --dsw-alias-bg-layer-2: #fffaf3;
  --dsw-alias-bg-layer-3: #eadfce;
  --dsw-alias-bg-overlay: #fffaf3;
  --dsw-alias-border-l1: #ded0bf;
  --dsw-alias-border-l2: #d2c0aa;
  --dsw-alias-border-l3: #b99d7d;
  --dsw-alias-brand-primary: #862b3c;
  --dsw-alias-brand-text: #862b3c;
  --dsw-alias-button-info-fill: #862b3c;
  --dsw-alias-button-info-hover: #a83a49;
  --dsw-alias-interactive-bg-active: rgba(134, 43, 60, 0.18);
  --dsw-alias-interactive-bg-hover: rgba(168, 121, 53, 0.10);
  --dsw-alias-interactive-bg-hover-solid: #eadfce;
  --dsw-alias-label-primary: #2d2427;
  --dsw-alias-label-secondary: #6f6263;
  --dsw-alias-label-tertiary: #8d7c79;
  --dsw-alias-label-caption: #9d8e88;
  --dsw-specific-input-major: #fffaf3;
  --dsw-specific-selector: #eadfce;
  --dsw-specific-sidebar-fill: #efe2d2;
  min-height: 100vh;
  color: var(--fate-text);
  background-color: var(--fate-canvas);
  background-image:
    linear-gradient(90deg, rgba(238, 229, 216, 0.50), rgba(238, 229, 216, 0.84) 32%, rgba(238, 229, 216, 0.84) 68%, rgba(238, 229, 216, 0.50)),
    var(--fate-wallpaper);
  background-position: center;
  background-size: cover;
  background-attachment: fixed;
}

body[data-dsh-fate-twin-contract]:not([data-ds-dark-theme]) {
  color-scheme: light;
}

body[data-dsh-fate-twin-contract][data-ds-dark-theme] {
  --fate-wallpaper: url("__DARK_BACKGROUND__");
  --fate-canvas: #0d1117;
  --fate-layer-1: rgba(21, 26, 33, 0.92);
  --fate-layer-2: rgba(32, 38, 46, 0.96);
  --fate-border: #3b414b;
  --fate-crimson: #9f303b;
  --fate-ruby: #c64b52;
  --fate-gold: #c39a52;
  --fate-text: #f3ece5;
  --fate-muted: #b9b0aa;
  --dsw-alias-bg-base: #0d1117;
  --dsw-alias-bg-layer-1: #151a21;
  --dsw-alias-bg-layer-2: #20262e;
  --dsw-alias-bg-layer-3: #2a3039;
  --dsw-alias-bg-overlay: #20262e;
  --dsw-alias-border-l1: #2a3039;
  --dsw-alias-border-l2-darkmode-thin: #343a44;
  --dsw-alias-border-l2: #3b414b;
  --dsw-alias-border-l3: #525966;
  --dsw-alias-brand-primary: #c64b52;
  --dsw-alias-brand-text: #f3ece5;
  --dsw-alias-button-info-fill: #9f303b;
  --dsw-alias-button-info-hover: #c64b52;
  --dsw-alias-interactive-bg-active: rgba(198, 75, 82, 0.22);
  --dsw-alias-interactive-bg-hover: rgba(195, 154, 82, 0.08);
  --dsw-alias-interactive-bg-hover-solid: #2a3039;
  --dsw-alias-label-primary: #f3ece5;
  --dsw-alias-label-secondary: #b9b0aa;
  --dsw-alias-label-tertiary: #948d88;
  --dsw-alias-label-caption: #7d7978;
  --dsw-specific-input-major: #151a21;
  --dsw-specific-selector: #2a3039;
  --dsw-specific-sidebar-fill: #151a21;
  background-image:
    linear-gradient(90deg, rgba(13, 17, 23, 0.42), rgba(13, 17, 23, 0.82) 32%, rgba(13, 17, 23, 0.82) 68%, rgba(13, 17, 23, 0.42)),
    var(--fate-wallpaper);
}

body[data-dsh-fate-twin-contract] ::selection {
  color: inherit;
  background: color-mix(in srgb, var(--fate-ruby) 28%, transparent);
}

body[data-dsh-fate-twin-contract] :is(button, input, textarea, select, [role="button"], [role="tab"], [role="treeitem"]):focus-visible {
  outline: 2px solid var(--fate-gold);
  outline-offset: 2px;
  box-shadow: 0 0 0 1px var(--fate-crimson);
}

body[data-dsh-fate-twin-contract] :is([data-pane="sidebar"], [class$="_sidebarCol"]) {
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--fate-crimson) 16%, transparent), transparent 42%),
    var(--fate-layer-1) !important;
  border-right: 1px solid color-mix(in srgb, var(--fate-crimson) 52%, var(--fate-border)) !important;
  backdrop-filter: blur(16px) saturate(0.9);
}

body[data-dsh-fate-twin-contract] :is([data-pane="conversation"], [class$="_centerCol"], [data-conversation-scroll]) {
  background: var(--fate-layer-2) !important;
  backdrop-filter: blur(18px) saturate(0.82);
}

body[data-dsh-fate-twin-contract] :is([data-pane="details"], [class$="_detailsCol"]) {
  background:
    linear-gradient(225deg, color-mix(in srgb, var(--fate-gold) 12%, transparent), transparent 38%),
    var(--fate-layer-1) !important;
  border-left: 1px solid color-mix(in srgb, var(--fate-gold) 48%, var(--fate-border)) !important;
  backdrop-filter: blur(16px) saturate(0.9);
}

body[data-dsh-fate-twin-contract] :is([class*="_sessionRow"], [role="treeitem"]) {
  border-left: 2px solid transparent;
  transition: background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}

body[data-dsh-fate-twin-contract] :is([class*="_sessionRow"], [role="treeitem"]):hover {
  background: color-mix(in srgb, var(--fate-ruby) 10%, transparent) !important;
  border-left-color: color-mix(in srgb, var(--fate-gold) 56%, transparent);
}

body[data-dsh-fate-twin-contract] :is([class*="_sessionRow"], [role="treeitem"])[aria-selected="true"],
body[data-dsh-fate-twin-contract] :is([class*="_sessionRow"], [role="treeitem"])[class*="_selected"] {
  background: color-mix(in srgb, var(--fate-ruby) 18%, transparent) !important;
  border-left-color: var(--fate-gold);
  box-shadow: inset 10px 0 24px color-mix(in srgb, var(--fate-crimson) 12%, transparent);
}

body[data-dsh-fate-twin-contract] [data-composer-card] {
  border: 1px solid color-mix(in srgb, var(--fate-gold) 45%, var(--fate-border)) !important;
  background: var(--fate-layer-2) !important;
  box-shadow: 0 14px 42px color-mix(in srgb, var(--fate-canvas) 40%, transparent) !important;
}

body[data-dsh-fate-twin-contract] [data-composer-card] button:is([aria-label="发送消息"], [aria-label="Send message"]) {
  position: relative;
  overflow: hidden;
  color: #fff !important;
  background: linear-gradient(135deg, var(--fate-crimson), var(--fate-ruby)) !important;
  border: 1px solid var(--fate-gold) !important;
  transition: filter 150ms ease, box-shadow 150ms ease, transform 150ms ease;
}

body[data-dsh-fate-twin-contract] [data-composer-card] button:is([aria-label="发送消息"], [aria-label="Send message"])::before {
  position: absolute;
  inset: 18% 24%;
  content: "";
  opacity: 0;
  background:
    linear-gradient(45deg, transparent 46%, #f6ead0 47% 53%, transparent 54%),
    linear-gradient(-45deg, transparent 46%, #f6ead0 47% 53%, transparent 54%);
  transition: opacity 150ms ease, transform 150ms ease;
  transform: scale(0.72);
  pointer-events: none;
}

body[data-dsh-fate-twin-contract] [data-composer-card] button:is([aria-label="发送消息"], [aria-label="Send message"]):hover:not(:disabled) {
  filter: brightness(1.08);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--fate-gold) 28%, transparent), 0 0 22px color-mix(in srgb, var(--fate-ruby) 24%, transparent);
}

body[data-dsh-fate-twin-contract] [data-composer-card] button:is([aria-label="发送消息"], [aria-label="Send message"]):hover:not(:disabled)::before {
  opacity: 0.82;
  transform: scale(1);
}

body[data-dsh-fate-twin-contract] :is(pre, [class*="_codeBlock"], [class*="CodeBlock"]) {
  background: var(--dsw-alias-bg-layer-1) !important;
  border: 1px solid var(--fate-border) !important;
  backdrop-filter: none !important;
}

body[data-dsh-fate-twin-contract] :is([aria-busy="true"], [class*="_spinner"], [class*="_loading"]) {
  border-color: color-mix(in srgb, var(--fate-gold) 58%, transparent);
  animation: fate-contract-pulse 2.4s ease-in-out infinite;
}

body[data-dsh-fate-twin-contract] * {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--fate-ruby) 58%, transparent) transparent;
}

body[data-dsh-fate-twin-contract] ::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

body[data-dsh-fate-twin-contract] ::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--fate-ruby) 52%, transparent);
  border-radius: 999px;
}

body[data-dsh-fate-twin-contract] ::-webkit-scrollbar-thumb:hover {
  background: color-mix(in srgb, var(--fate-ruby) 74%, transparent);
}

@keyframes fate-contract-pulse {
  0%, 100% { opacity: 0.64; transform: scale(0.98); }
  50% { opacity: 1; transform: scale(1.02); }
}

@media (max-width: 1100px) {
  body[data-dsh-fate-twin-contract] {
    background-image:
      linear-gradient(90deg, color-mix(in srgb, var(--fate-canvas) 66%, transparent), color-mix(in srgb, var(--fate-canvas) 90%, transparent) 28% 72%, color-mix(in srgb, var(--fate-canvas) 66%, transparent)),
      var(--fate-wallpaper);
  }
}

@media (max-width: 800px) {
  body[data-dsh-fate-twin-contract] {
    background-image: none;
    background-color: var(--fate-canvas);
  }

  body[data-dsh-fate-twin-contract] :is([data-pane="sidebar"], [class$="_sidebarCol"], [data-pane="details"], [class$="_detailsCol"]) {
    backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  body[data-dsh-fate-twin-contract] *,
  body[data-dsh-fate-twin-contract] *::before,
  body[data-dsh-fate-twin-contract] *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}

@media (forced-colors: active) {
  body[data-dsh-fate-twin-contract],
  body[data-dsh-fate-twin-contract] :is([data-pane="sidebar"], [class$="_sidebarCol"], [data-pane="conversation"], [class$="_centerCol"], [data-pane="details"], [class$="_detailsCol"], [data-conversation-scroll], [data-composer-card]) {
    color: CanvasText !important;
    background: Canvas !important;
    background-image: none !important;
    border-color: CanvasText !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
  }
}
```

- [ ] **Step 4: Run the CSS tests**

Run: `node --test tests/theme-css.test.mjs`

Expected: 2 tests PASS.

- [ ] **Step 5: Commit the visual system**

```bash
git add src/theme.css tests/theme-css.test.mjs
git commit -m "feat: add Twin Contract light and dark styles"
```

### Task 4: Build the reversible DSH client lifecycle

**Files:**
- Create: `src/client.js`
- Create: `scripts/build-client.mjs`
- Create: `tests/client.test.mjs`
- Generate: `lib/client.js`

- [ ] **Step 1: Write the failing lifecycle test**

Create `tests/client.test.mjs`:

```js
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import test from 'node:test'

function harness() {
  const attributes = new Map()
  const nodes = new Map()
  const body = {
    setAttribute: (name, value) => attributes.set(name, value),
    getAttribute: (name) => attributes.get(name) ?? null,
    removeAttribute: (name) => attributes.delete(name)
  }
  const document = {
    title: 'DeepSeek Harness',
    body,
    head: { appendChild: (node) => { node.isConnected = true; nodes.set(node.id, node) } },
    createElement: () => ({
      id: '', dataset: {}, textContent: '', isConnected: false,
      remove() { this.isConnected = false; if (nodes.get(this.id) === this) nodes.delete(this.id) }
    }),
    getElementById: (id) => nodes.get(id) ?? null
  }
  let definition
  const window = { __ModuleLoader__: { load: (value) => { definition = value } } }
  const context = vm.createContext({ window, document, console })
  return { attributes, context, document, getDefinition: () => definition, nodes, window }
}

async function loadPlugin(target) {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
  vm.runInContext(source, target.context)
  return target.getDefinition().factory(() => ({}))
}

test('apply injects one owned style and cleanup retracts it', async () => {
  const target = harness()
  const plugin = await loadPlugin(target)
  const disposers = []
  plugin.apply({ effect(register) { disposers.push(register()) } })
  assert.equal(target.nodes.size, 1)
  assert.match(target.nodes.get('dsh-fate-twin-contract-style').textContent, /data:image\/webp;base64,/)
  assert.ok(target.attributes.get('data-dsh-fate-twin-contract'))
  assert.equal(target.document.title, 'Twin Contract · DeepSeek Harness')
  disposers.reverse().forEach((dispose) => dispose())
  assert.equal(target.nodes.size, 0)
  assert.equal(target.attributes.has('data-dsh-fate-twin-contract'), false)
  assert.equal(target.document.title, 'DeepSeek Harness')
})

test('an older disposer cannot retract a newer apply', async () => {
  const target = harness()
  const plugin = await loadPlugin(target)
  const disposers = []
  const ctx = { effect(register) { disposers.push(register()) } }
  plugin.apply(ctx)
  const firstOwner = target.attributes.get('data-dsh-fate-twin-contract')
  plugin.apply(ctx)
  const secondOwner = target.attributes.get('data-dsh-fate-twin-contract')
  assert.notEqual(firstOwner, secondOwner)
  disposers[0]()
  assert.equal(target.attributes.get('data-dsh-fate-twin-contract'), secondOwner)
  assert.equal(target.nodes.size, 1)
  disposers[1]()
  assert.equal(target.nodes.size, 0)
})

test('cleanup preserves a later DSH session title', async () => {
  const target = harness()
  const plugin = await loadPlugin(target)
  const disposers = []
  plugin.apply({ effect(register) { disposers.push(register()) } })
  target.document.title = 'Current session · DeepSeek Harness'
  disposers[0]()
  assert.equal(target.document.title, 'Current session · DeepSeek Harness')
})
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/client.test.mjs`

Expected: FAIL because `lib/client.js` does not exist.

- [ ] **Step 3: Create the module-loader template**

Create `src/client.js`:

```js
window.__ModuleLoader__.load({
  id: 'dsh-fate-twin-contract',
  factory: () => {
    'use strict'
    var module = { exports: {} }
    var exports = module.exports
    var BODY_ATTR = 'data-dsh-fate-twin-contract'
    var STYLE_ID = 'dsh-fate-twin-contract-style'
    var SKIN_TITLE = 'Twin Contract · DeepSeek Harness'
    var CSS = __THEME_CSS__
    var generation = 0

    function apply(ctx) {
      if (!ctx || typeof ctx.effect !== 'function') return
      if (typeof window === 'undefined' || typeof document === 'undefined') return
      if (!document.head || !document.body) return

      generation += 1
      var owner = String(generation)
      var originalTitle = document.title
      var style = null

      try {
        var stale = document.getElementById(STYLE_ID)
        if (stale) stale.remove()
        style = document.createElement('style')
        style.id = STYLE_ID
        style.dataset.plugin = 'dsh-fate-twin-contract'
        style.dataset.owner = owner
        style.textContent = CSS
        document.head.appendChild(style)
        document.body.setAttribute(BODY_ATTR, owner)
        document.title = SKIN_TITLE
      } catch (error) {
        if (style && style.isConnected) style.remove()
        if (document.body.getAttribute(BODY_ATTR) === owner) document.body.removeAttribute(BODY_ATTR)
        console.error('[dsh-fate-twin-contract] failed to apply skin', error)
        return
      }

      ctx.effect(function () {
        return function () {
          if (style && style.isConnected && style.dataset.owner === owner) style.remove()
          if (document.body.getAttribute(BODY_ATTR) === owner) document.body.removeAttribute(BODY_ATTR)
          if (document.title === SKIN_TITLE) document.title = originalTitle
        }
      }, 'dsh-fate-twin-contract: scoped visual layer')
    }

    exports.apply = apply
    exports.inject = []
    return module.exports
  }
})
```

- [ ] **Step 4: Create the deterministic build script**

Create `scripts/build-client.mjs`:

```js
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => readFile(path.join(root, relative))
const template = (await read('src/client.js')).toString('utf8')
let css = (await read('src/theme.css')).toString('utf8')

if (!template.includes('__THEME_CSS__')) throw new Error('client template marker is missing')
for (const variant of ['light', 'dark']) {
  const marker = `__${variant.toUpperCase()}_BACKGROUND__`
  const bytes = await read(`assets/runtime/twin-contract-${variant}.webp`)
  const dataUrl = `data:image/webp;base64,${bytes.toString('base64')}`
  if (!css.includes(marker)) throw new Error(`${marker} is missing from theme CSS`)
  css = css.replaceAll(marker, dataUrl)
}

const output = template.replace('__THEME_CSS__', JSON.stringify(css))
if (output.includes('__THEME_CSS__') || output.includes('__LIGHT_BACKGROUND__') || output.includes('__DARK_BACKGROUND__')) {
  throw new Error('generated client contains an unresolved build marker')
}

await mkdir(path.join(root, 'lib'), { recursive: true })
await writeFile(path.join(root, 'lib', 'client.js'), `${output.trim()}\n`, 'utf8')
process.stdout.write(`lib/client.js ${Buffer.byteLength(output)} bytes\n`)
```

- [ ] **Step 5: Build and run the lifecycle tests**

Run: `npm run build && node --test tests/client.test.mjs`

Expected: the bundle path/size is printed and 3 tests PASS.

- [ ] **Step 6: Commit the build and lifecycle**

```bash
git add src/client.js scripts/build-client.mjs lib/client.js tests/client.test.mjs
git commit -m "feat: add reversible DSH client lifecycle"
```

### Task 5: Enforce runtime isolation and package integrity

**Files:**
- Create: `tests/check.test.mjs`
- Create: `scripts/check.mjs`

- [ ] **Step 1: Write the failing checker integration test**

Create `tests/check.test.mjs`:

```js
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import test from 'node:test'

test('repository checker accepts the built package', async () => {
  const result = await new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/check.mjs'], { cwd: new URL('../', import.meta.url) })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.on('close', (code) => resolve({ code, output }))
  })
  assert.equal(result.code, 0, result.output)
  assert.match(result.output, /package integrity checks passed/)
})
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/check.test.mjs`

Expected: FAIL because `scripts/check.mjs` does not exist.

- [ ] **Step 3: Implement the integrity checker**

Create `scripts/check.mjs`:

```js
import assert from 'node:assert/strict'
import { access, readFile, stat } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => readFile(path.join(root, relative), 'utf8')
const exists = (relative) => access(path.join(root, relative))
const pkg = JSON.parse(await read('package.json'))
const skin = JSON.parse(await read('skin.json'))
const patch = await read('cordis.patch.yml')
const bundle = await read('lib/client.js')

assert.equal(pkg.name, skin.package)
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.match(patch, new RegExp(`name: '${pkg.name}'`))
assert.match(patch, new RegExp(`id: ${skin.wiring.id}`))
assert.match(bundle, /data-dsh-fate-twin-contract/)
assert.match(bundle, /prefers-reduced-motion: reduce/)
assert.match(bundle, /forced-colors: active/)
assert.equal((bundle.match(/data:image\/webp;base64,/g) ?? []).length, 2)
assert.doesNotMatch(bundle, /https?:\/\//)
assert.doesNotMatch(bundle, /[A-Za-z]:\\|\/Users\/|\/home\//)
assert.doesNotMatch(bundle, /(gho_|github_pat_|sk-[A-Za-z0-9_-]{16,})/)

for (const file of [
  'lib/index.js', 'lib/client.js', 'skin.json', 'cordis.patch.yml',
  'assets/preview/light.webp', 'assets/preview/dark.webp',
  'README.md', 'README.en.md', 'CHANGELOG.md', 'SECURITY.md', 'LICENSE', 'NOTICE.md'
]) await exists(file)

for (const variant of ['light', 'dark']) {
  const { size } = await stat(path.join(root, 'assets/runtime', `twin-contract-${variant}.webp`))
  assert.ok(size <= 700 * 1024, `${variant} runtime image exceeds budget`)
}

const pack = await new Promise((resolve, reject) => {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const child = spawn(command, ['pack', '--dry-run', '--json'], { cwd: root })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => { stdout += chunk })
  child.stderr.on('data', (chunk) => { stderr += chunk })
  child.on('error', reject)
  child.on('close', (code) => code === 0 ? resolve(JSON.parse(stdout)[0]) : reject(new Error(stderr)))
})
assert.ok(pack.unpackedSize <= 3 * 1024 * 1024, `unpacked package is ${pack.unpackedSize} bytes`)

process.stdout.write(`package integrity checks passed (${pack.entryCount} files, ${pack.unpackedSize} bytes)\n`)
```

- [ ] **Step 4: Scope the first integrity gate to release-independent files**

The previews and release documents are created and added to the gate in Tasks 6 and 7. For this task, use the files that already belong to the package contract:

```js
for (const file of ['lib/index.js', 'lib/client.js', 'skin.json', 'cordis.patch.yml']) await exists(file)
```

The full release-file list shown above replaces this reduced list in Task 7.

- [ ] **Step 5: Run the checker tests**

Run: `npm run build && node --test tests/check.test.mjs`

Expected: 1 test PASS and output contains `package integrity checks passed`.

- [ ] **Step 6: Commit the package integrity gate**

```bash
git add scripts/check.mjs tests/check.test.mjs
git commit -m "test: enforce offline package integrity"
```

### Task 6: Add the synthetic DSH browser fixture and visual verification

**Files:**
- Create: `tests/fixture/index.html`
- Create: `tests/visual.mjs`
- Create: `assets/preview/light.webp`
- Create: `assets/preview/dark.webp`

- [ ] **Step 1: Create the synthetic three-pane fixture**

Create `tests/fixture/index.html`:

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>DeepSeek Harness</title>
  <style>
    *{box-sizing:border-box}html,body{margin:0;min-height:100%;font:14px/1.5 system-ui,sans-serif}
    button,textarea{font:inherit}.frame{height:100vh;display:grid;grid-template-columns:260px minmax(0,1fr) 260px}
    ._sidebarCol,.detailsCol,.centerCol{min-width:0;padding:18px}.sessionRow{padding:10px;border-radius:8px}
    .centerCol{display:flex;flex-direction:column}.header{height:42px;font-weight:700}.messages{flex:1;overflow:auto;padding:32px}
    .bubble{max-width:72%;margin:0 0 18px;padding:14px;border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
    .user{margin-left:auto}.composer{margin:18px;padding:12px;display:flex;gap:10px}.composer textarea{flex:1;min-height:70px}
    .composer button{width:48px;border-radius:10px}.detailsCol .card{margin-bottom:12px;padding:14px;border:1px solid var(--dsw-alias-border-l2)}
    pre{padding:14px;overflow:auto}@media(max-width:800px){.frame{grid-template-columns:1fr}.detailsCol{display:none}._sidebarCol{display:none}}
  </style>
</head>
<body>
  <main class="frame">
    <aside class="_sidebarCol" data-pane="sidebar">
      <h1>DeepSeek Harness</h1><button>新建会话</button>
      <p>项目</p><div class="sessionRow" role="treeitem" aria-selected="true">Fate theme</div>
      <div class="sessionRow" role="treeitem">Release check</div>
    </aside>
    <section class="centerCol" data-pane="conversation">
      <header class="header">赤钢契约</header>
      <div class="messages" data-conversation-scroll>
        <article class="bubble">主题资源已离线加载，亮暗模式跟随系统。</article>
        <article class="bubble user">运行发布前检查。</article>
        <pre><code>npm run build &amp;&amp; npm test</code></pre>
      </div>
      <div class="composer" data-composer-card><textarea aria-label="消息"></textarea><button aria-label="发送消息">➤</button></div>
    </section>
    <aside class="detailsCol" data-pane="details"><h2>任务状态</h2><div class="card">Build ✓</div><div class="card" aria-busy="true">Checking</div></aside>
  </main>
</body>
</html>
```

- [ ] **Step 2: Write the browser verifier**

Create `tests/visual.mjs`:

```js
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixture = await readFile(path.join(root, 'tests', 'fixture', 'index.html'), 'utf8')
const bundle = await readFile(path.join(root, 'lib', 'client.js'), 'utf8')
const writePreviews = process.argv.includes('--write-previews')
const outputDir = writePreviews ? path.join(root, 'assets', 'preview') : path.join(root, 'test-results')
await mkdir(outputDir, { recursive: true })

const browser = await chromium.launch({ headless: true })
try {
  for (const mode of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: mode })
    await page.setContent(fixture)
    if (mode === 'dark') await page.locator('body').evaluate((element) => element.setAttribute('data-ds-dark-theme', ''))
    await page.evaluate((source) => {
      window.__dshDefinition = null
      window.__ModuleLoader__ = { load(definition) { window.__dshDefinition = definition } }
      ;(0, eval)(source)
      const plugin = window.__dshDefinition.factory(() => ({}))
      const effects = []
      plugin.apply({ effect(register) { effects.push(register()) } })
      window.__disposeFateSkin = () => effects.reverse().forEach((dispose) => dispose())
    }, bundle)
    const body = page.locator('body')
    const screenshot = await body.screenshot({ type: 'png' })
    await sharp(screenshot).webp({ quality: 86, effort: 5 }).toFile(path.join(outputDir, `${mode}.webp`))
    const state = await body.evaluate((element) => ({
      owner: element.getAttribute('data-dsh-fate-twin-contract'),
      brand: getComputedStyle(element).getPropertyValue('--dsw-alias-brand-primary').trim(),
      background: getComputedStyle(element).backgroundImage,
      overflow: element.scrollWidth > element.clientWidth
    }))
    assert.ok(state.owner)
    assert.equal(state.brand, mode === 'dark' ? '#c64b52' : '#862b3c')
    assert.match(state.background, /data:image\/webp;base64/)
    assert.equal(state.overflow, false)
    await page.evaluate(() => window.__disposeFateSkin())
    assert.equal(await body.getAttribute('data-dsh-fate-twin-contract'), null)
    await page.close()
  }

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await mobile.setContent(fixture)
  await mobile.evaluate((source) => {
    window.__ModuleLoader__ = { load(definition) { window.__dshDefinition = definition } }
    ;(0, eval)(source)
    window.__dshDefinition.factory(() => ({})).apply({ effect(register) { window.__dispose = register() } })
  }, bundle)
  const mobileState = await mobile.locator('body').evaluate((element) => ({
    background: getComputedStyle(element).backgroundImage,
    overflow: element.scrollWidth > element.clientWidth,
    animation: getComputedStyle(document.querySelector('[aria-busy="true"]')).animationDuration
  }))
  assert.equal(mobileState.background, 'none')
  assert.equal(mobileState.overflow, false)
  assert.ok(Number.parseFloat(mobileState.animation) <= 0.01)
  const mobileScreenshot = await mobile.screenshot({ type: 'png' })
  await sharp(mobileScreenshot).webp({ quality: 80, effort: 5 }).toFile(path.join(outputDir, 'mobile.webp'))
  await mobile.close()

  const forced = await browser.newPage({ viewport: { width: 1280, height: 800 }, forcedColors: 'active' })
  await forced.setContent(fixture)
  await forced.evaluate((source) => {
    window.__ModuleLoader__ = { load(definition) { window.__dshDefinition = definition } }
    ;(0, eval)(source)
    window.__dshDefinition.factory(() => ({})).apply({ effect(register) { window.__dispose = register() } })
  }, bundle)
  const forcedState = await forced.locator('body').evaluate((element) => ({
    background: getComputedStyle(element).backgroundImage,
    composerBackground: getComputedStyle(document.querySelector('[data-composer-card]')).backgroundImage
  }))
  assert.equal(forcedState.background, 'none')
  assert.equal(forcedState.composerBackground, 'none')
  await forced.close()
} finally {
  await browser.close()
}

process.stdout.write(`visual checks passed; screenshots: ${path.relative(root, outputDir)}\n`)
```

- [ ] **Step 3: Install the Chromium test browser**

Run: `npx playwright install chromium`

Expected: Chromium for Playwright 1.62.1 is available; no project source changes.

- [ ] **Step 4: Run visual checks and inspect artifacts**

Run: `npm run build && npm run test:visual`

Expected: `visual checks passed`; `test-results/light.webp`, `dark.webp`, and `mobile.webp` exist. Inspect all three with the local image viewer. Fix CSS if text, focus, code, or cropping is not acceptable.

- [ ] **Step 5: Generate release previews**

Run: `npm run preview`

Expected: `assets/preview/light.webp` and `assets/preview/dark.webp` are created from the verified fixture. Remove `assets/preview/mobile.webp`; mobile remains a test artifact, not release metadata.

- [ ] **Step 6: Commit the visual harness and previews**

```bash
git add tests/fixture/index.html tests/visual.mjs assets/preview/light.webp assets/preview/dark.webp
git commit -m "test: add DSH visual smoke coverage"
```

### Task 7: Write release documentation, legal boundaries, and CI

**Files:**
- Create: `tests/docs.test.mjs`
- Create: `README.md`
- Create: `README.en.md`
- Create: `LICENSE`
- Create: `NOTICE.md`
- Create: `SECURITY.md`
- Create: `CHANGELOG.md`
- Create: `docs/release-notes/v0.1.0.md`
- Create: `.github/workflows/ci.yml`
- Modify: `scripts/check.mjs`

- [ ] **Step 1: Write the failing documentation test**

Create `tests/docs.test.mjs`:

```js
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const read = (path) => readFile(new URL(path, root), 'utf8')

for (const file of ['README.md', 'README.en.md']) {
  test(`${file} documents the actual install and recovery flow`, async () => {
    const text = await read(file)
    assert.match(text, /dsh plugin --profile web add github:Jayliu2025-vip\/dsh-fate-twin-contract/)
    assert.match(text, /ui-skin-fate-twin-contract/)
    assert.match(text, /cordis\.patch\.yml/)
    assert.match(text, /dsh plugin --profile web remove dsh-fate-twin-contract/)
    assert.match(text, /unofficial|非官方/i)
    assert.match(text, /offline|离线/i)
  })
}

test('license and notice separate code from fan artwork', async () => {
  assert.match(await read('LICENSE'), /MIT License/)
  const notice = await read('NOTICE.md')
  assert.match(notice, /not included in the MIT license/i)
  assert.match(notice, /TYPE-MOON/)
  assert.match(notice, /Aniplex/)
  assert.match(notice, /ufotable/)
})
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run: `node --test tests/docs.test.mjs`

Expected: FAIL with `ENOENT` for `README.md`.

- [ ] **Step 3: Write the Chinese README**

Create `README.md` with this exact structure and commands:

````markdown
# Fate / Twin Contract · 赤钢契约

> 非官方 Fate 同人主题；与 TYPE-MOON、Aniplex、ufotable 无隶属或背书关系。

面向 DeepSeek Harness Web GUI 的红 A × 远坂凛皮肤：原创同人主视觉、亮暗双模式、离线资源和克制动效。插件只改变浏览器视觉，不读取对话、工作区或模型配置，也不发送网络请求。

![亮色预览](assets/preview/light.webp)
![暗色预览](assets/preview/dark.webp)

## 安装

要求：DeepSeek Harness Web GUI；开发环境需要 Node.js 22 或更高版本。

```bash
dsh plugin --profile web add github:Jayliu2025-vip/dsh-fate-twin-contract
```

然后重启 `dsh web` 并刷新页面。皮肤会跟随 DSH 的 Light、Dark 与 Follow System 设置。

若安装器没有自动写入补丁，在 Web profile 的 `cordis.patch.yml` 中加入：

```yaml
- insert:
    - id: ui-skin-fate-twin-contract
      name: 'dsh-fate-twin-contract'
```

## 卸载与恢复

1. 从 Web profile 的 `cordis.patch.yml` 删除 `ui-skin-fate-twin-contract` 整个 insert 项。
2. 执行：

```bash
dsh plugin --profile web remove dsh-fate-twin-contract
```

3. 重启 `dsh web` 并刷新页面。

如果卸载后提示找不到 `dsh-fate-twin-contract`，说明补丁项仍在；删除上述 insert 项后再次重启。

## 隐私与可访问性

- 运行时完全离线，不收集数据，不调用模型。
- 不修改 DSH 主题偏好或本地存储。
- 支持减少动态效果、高对比回退与窄屏无人物背景模式。

## 开发与验证

```bash
npm ci
npx playwright install chromium
npm run assets
npm run build
npm run check
npm test
npm run pack:check
```

## 许可

代码与 CSS 使用 MIT License。角色相关原创同人插画不包含在 MIT 授权中，具体见 [NOTICE.md](NOTICE.md)。
````

- [ ] **Step 4: Write the English README with matching facts**

Create `README.en.md`:

````markdown
# Fate / Twin Contract

> Unofficial Fate fan theme; not affiliated with or endorsed by TYPE-MOON, Aniplex, or ufotable.

An Archer × Rin skin for the DeepSeek Harness Web GUI with original fan artwork, native light/dark behavior, offline assets, and restrained motion. The plugin changes browser presentation only: it does not read conversations, workspaces, or model configuration, and it makes no network requests.

![Light preview](assets/preview/light.webp)
![Dark preview](assets/preview/dark.webp)

## Install

Requires the DeepSeek Harness Web GUI. Development requires Node.js 22 or later.

```bash
dsh plugin --profile web add github:Jayliu2025-vip/dsh-fate-twin-contract
```

Restart `dsh web` and refresh the page. The skin follows the native Light, Dark, and Follow System setting.

If the installer does not add the patch automatically, add this entry to the Web profile's `cordis.patch.yml`:

```yaml
- insert:
    - id: ui-skin-fate-twin-contract
      name: 'dsh-fate-twin-contract'
```

## Remove and recover

1. Delete the complete `ui-skin-fate-twin-contract` insert entry from the Web profile's `cordis.patch.yml`.
2. Run:

```bash
dsh plugin --profile web remove dsh-fate-twin-contract
```

3. Restart `dsh web` and refresh the page.

If DSH reports that it cannot find `dsh-fate-twin-contract` after removal, the patch entry is still present. Delete that insert entry and restart again.

## Privacy and accessibility

- Fully offline at runtime; no data collection and no model calls.
- Does not change DSH appearance preferences or local storage.
- Supports reduced motion, forced-colors fallback, and a no-character-art mobile layout.

## Develop and verify

```bash
npm ci
npx playwright install chromium
npm run assets
npm run build
npm run check
npm test
npm run pack:check
```

## License

Code and authored CSS use the MIT License. Character-related original fan artwork is excluded from the MIT grant; see [NOTICE.md](NOTICE.md).
````

- [ ] **Step 5: Add legal, security, changelog, and release files**

Create `LICENSE`:

```text
MIT License

Copyright (c) 2026 Jayliu2025-vip

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Create `NOTICE.md`:

````markdown
# Notices

Fate-related characters, names, and marks belong to their respective rights holders. This repository is an unofficial fan project and is not affiliated with or endorsed by TYPE-MOON, Aniplex, or ufotable.

The images under `assets/source`, `assets/runtime`, and `assets/preview` are original generated fan artwork created for this plugin. They are not included in the MIT license that applies to the code and authored CSS. They may be redistributed as part of an unchanged or modified copy of this plugin, but may not be extracted and sold as standalone artwork.

No official screenshots, key art, logos, animation frames, dialogue, music, or sound effects are bundled.
````

Create `SECURITY.md`:

````markdown
# Security

Report vulnerabilities privately through GitHub's security advisory form for this repository. Do not include private DSH conversations, profile files, tokens, or real workspace data in a report; use a synthetic reproduction.

The plugin is designed as a presentation-only browser layer. It does not make network requests, access model APIs, inspect conversations, read workspace files, or write local storage. A report should identify any behavior that violates those boundaries.
````

Create `CHANGELOG.md`:

```markdown
# Changelog

## 0.1.0 - 2026-08-16

- Add original Archer × Rin light and dark artwork.
- Add offline, reversible DSH Web skin lifecycle.
- Add responsive, reduced-motion, and forced-colors fallbacks.
- Add synthetic lifecycle, package, and visual verification.
```

Create `docs/release-notes/v0.1.0.md`:

````markdown
# Fate / Twin Contract v0.1.0

First public release of the unofficial Archer × Rin skin for the DeepSeek Harness Web GUI.

Highlights:

- original fan-art light and dark backgrounds;
- native Light, Dark, and Follow System behavior;
- offline presentation-only runtime;
- responsive and reduced-motion fallbacks;
- reversible lifecycle and documented recovery.

Install:

```bash
dsh plugin --profile web add github:Jayliu2025-vip/dsh-fate-twin-contract
```
````

- [ ] **Step 6: Add clean-checkout CI**

Create `.github/workflows/ci.yml`:

```yaml
name: ci

on:
  push:
  pull_request:

permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run build
      - run: npm run check
      - run: npm test
      - run: npm run pack:check
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: visual-smoke
          path: test-results/
          if-no-files-found: ignore
```

- [ ] **Step 7: Restore the full release-file gate in `scripts/check.mjs`**

Replace the reduced file array from Task 5 with:

```js
for (const file of [
  'lib/index.js', 'lib/client.js', 'skin.json', 'cordis.patch.yml',
  'assets/preview/light.webp', 'assets/preview/dark.webp',
  'README.md', 'README.en.md', 'CHANGELOG.md', 'SECURITY.md', 'LICENSE', 'NOTICE.md'
]) await exists(file)
```

- [ ] **Step 8: Run documentation and full repository checks**

Run: `node --test tests/docs.test.mjs && npm run build && npm run check && npm test && npm run pack:check`

Expected: documentation tests PASS; checker prints `package integrity checks passed`; all unit and visual tests PASS; dry-run package stays under 3 MiB.

- [ ] **Step 9: Commit documentation and CI**

```bash
git add README.md README.en.md LICENSE NOTICE.md SECURITY.md CHANGELOG.md docs/release-notes/v0.1.0.md .github/workflows/ci.yml scripts/check.mjs tests/docs.test.mjs
git commit -m "docs: prepare Twin Contract v0.1.0 release"
```

### Task 8: Perform final local verification and package audit

**Files:**
- Modify only if verification exposes a defect.
- Create ignored artifact: `dsh-fate-twin-contract-0.1.0.tgz`

- [ ] **Step 1: Verify a clean dependency install**

Run in PowerShell:

```powershell
npm ci
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx playwright install chromium
```

Expected: dependencies and Chromium install without changing tracked source files.

- [ ] **Step 2: Run the complete verification chain**

```powershell
npm run assets
npm run build
npm run check
npm test
npm run pack:check
git diff --check
```

Expected: every command exits 0; two lifecycle backgrounds and all screenshot modes pass; `git diff --check` is silent.

- [ ] **Step 3: Inspect visual outputs**

Open and inspect:

- `assets/runtime/twin-contract-light.webp`
- `assets/runtime/twin-contract-dark.webp`
- `test-results/light.webp`
- `test-results/dark.webp`
- `test-results/mobile.webp`

Acceptance: characters remain at the edges, center text remains readable, mobile has no large art, code blocks are opaque, and no text/logo/watermark appears in the generated art.

- [ ] **Step 4: Create and inspect the release tarball**

Run:

```powershell
$pack = npm pack --json | ConvertFrom-Json
$artifact = $pack[0].filename
$pack[0] | ConvertTo-Json -Depth 6
tar -tf $artifact
```

Expected: the tarball is `dsh-fate-twin-contract-0.1.0.tgz`; it contains prebuilt `lib/client.js`, both previews, metadata, patch, docs, license and notice; it excludes `node_modules`, source PNG files, tests, and local paths.

- [ ] **Step 5: Confirm the repository is ready to publish**

Run:

```powershell
git status --short --branch
git log --oneline --decorate -8
```

Expected: branch `main`; no tracked changes; coherent commits for contract, art, CSS, lifecycle, integrity, visual coverage, and release docs.

### Task 9: Publish the public GitHub repository and v0.1.0 release

**Files:**
- No source changes expected.
- External state: public GitHub repository, topics, Actions run, tag, and Release.

- [ ] **Step 1: Verify authenticated ownership and repository availability**

Run:

```powershell
gh auth status -h github.com
gh repo view Jayliu2025-vip/dsh-fate-twin-contract
```

Expected: authenticated as `Jayliu2025-vip`; the second command reports that the repository does not exist. If it already exists, stop and inspect it instead of overwriting or repointing it.

- [ ] **Step 2: Create and push the public repository**

Run:

```powershell
gh repo create Jayliu2025-vip/dsh-fate-twin-contract --public --source . --remote origin --push --description "Unofficial Fate-inspired Archer × Rin skin for the DeepSeek Harness Web GUI — original fan art, light/dark modes, offline and reversible."
```

Expected: public repository created; `origin` points to `https://github.com/Jayliu2025-vip/dsh-fate-twin-contract.git`; `main` is pushed.

- [ ] **Step 3: Apply discovery topics**

Run:

```powershell
gh repo edit Jayliu2025-vip/dsh-fate-twin-contract --add-topic dsh-plugin --add-topic deepseek-harness --add-topic dsh --add-topic theme --add-topic skin --add-topic fate-stay-night --add-topic archer --add-topic tohsaka-rin
```

Expected: all eight topics appear in repository metadata, including exact topic `dsh-plugin`.

- [ ] **Step 4: Wait for the pushed CI workflow**

Run:

```powershell
$runId = gh run list --repo Jayliu2025-vip/dsh-fate-twin-contract --workflow ci --limit 1 --json databaseId --jq '.[0].databaseId'
gh run watch $runId --repo Jayliu2025-vip/dsh-fate-twin-contract --exit-status
```

Expected: the `ci` workflow completes successfully. If it fails, inspect with `gh run view $runId --log-failed`, fix locally, rerun the full local chain, commit, and push before continuing.

- [ ] **Step 5: Tag and publish v0.1.0**

Run:

```powershell
git tag -a v0.1.0 -m "Fate / Twin Contract v0.1.0"
git push origin v0.1.0
$pack = npm pack --json | ConvertFrom-Json
$artifact = $pack[0].filename
gh release create v0.1.0 $artifact --repo Jayliu2025-vip/dsh-fate-twin-contract --title "Fate / Twin Contract v0.1.0" --notes-file docs/release-notes/v0.1.0.md
```

Expected: tag and public Release exist; the packed plugin tarball is attached.

- [ ] **Step 6: Verify published metadata and install coordinate**

Run:

```powershell
gh repo view Jayliu2025-vip/dsh-fate-twin-contract --json nameWithOwner,url,visibility,defaultBranchRef,repositoryTopics
gh release view v0.1.0 --repo Jayliu2025-vip/dsh-fate-twin-contract --json url,tagName,isDraft,isPrerelease,assets
git remote -v
git status --short --branch
```

Expected: repository is PUBLIC on `main`; `dsh-plugin` is present; Release is neither draft nor prerelease; tarball asset is listed; local branch tracks `origin/main` and is clean.

- [ ] **Step 7: Confirm topic indexing without making third-party changes**

Open `https://github.com/topics/dsh-plugin` and search for `Jayliu2025-vip/dsh-fate-twin-contract`. GitHub indexing may lag; if the exact `repositoryTopics` API output already contains `dsh-plugin`, report publication complete and note any indexing delay rather than repeatedly mutating topics.
