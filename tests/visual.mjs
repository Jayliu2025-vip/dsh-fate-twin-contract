import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';
import sharp from 'sharp';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(testDirectory, '..');
const fixturePath = path.join(testDirectory, 'fixture', 'index.html');
const bundlePath = path.join(root, 'lib', 'client.js');
const writePreviews = process.argv.includes('--write-previews');
const outputDirectory = writePreviews
  ? path.join(root, 'assets', 'preview')
  : path.join(root, 'test-results');

function fromRoot(filePath) {
  return path.relative(root, filePath).split(path.sep).join('/');
}

async function installPlugin(page, bundle, { dark = false } = {}) {
  if (dark) {
    await page.locator('body').evaluate((body) => body.setAttribute('data-ds-dark-theme', ''));
  }

  await page.evaluate(() => {
    window.__dshDisposers = [];
    window.__ModuleLoader__ = {
      load(definition) {
        window.__dshDefinition = definition;
      },
    };
  });
  await page.addScriptTag({ content: bundle });
  await page.evaluate(() => {
    const plugin = window.__dshDefinition.factory();
    plugin.apply({
      effect(register) {
        window.__dshDisposers.push(register());
      },
    });
  });
}

async function disposePlugin(page) {
  await page.evaluate(() => {
    for (const dispose of window.__dshDisposers.splice(0).reverse()) dispose();
  });
}

async function assertDesktop(page, mode) {
  const state = await page.evaluate(() => {
    function alpha(color) {
      const rgba = color.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/);
      return rgba ? Number.parseFloat(rgba[1]) : 1;
    }

    const body = document.body;
    const style = document.getElementById('dsh-fate-twin-contract-style');
    const owner = body.getAttribute('data-dsh-fate-twin-contract');
    const computed = getComputedStyle(body);
    const edgePanes = [
      document.querySelector('[data-pane="sidebar"]'),
      document.querySelector('[data-pane="details"]'),
    ];
    return {
      owner,
      brand: computed.getPropertyValue('--dsw-alias-brand-primary').trim().toLowerCase(),
      backgroundImage: computed.backgroundImage,
      noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
      styleOwned: Boolean(style && style.dataset.owner === owner),
      edgePaneAlphas: edgePanes.map((pane) => alpha(getComputedStyle(pane).backgroundColor)),
      edgePaneBackdrops: edgePanes.map((pane) => getComputedStyle(pane).backdropFilter),
    };
  });

  assert.ok(state.owner, `${mode} body must have an owner`);
  assert.equal(state.brand, mode === 'light' ? '#862b3c' : '#c64b52');
  assert.ok(state.backgroundImage.includes('data:image/webp;base64'), `${mode} must embed a WebP background`);
  assert.equal(state.noHorizontalOverflow, true, `${mode} must not overflow horizontally`);
  assert.equal(state.styleOwned, true, `${mode} injected style must be owned`);
  assert.ok(
    state.edgePaneAlphas.every((alpha) => alpha >= 0.58 && alpha <= 0.68),
    `${mode} edge panes must keep the character art visible without sacrificing readability`,
  );
  assert.ok(
    state.edgePaneBackdrops.every((backdrop) => {
      const blur = backdrop.match(/blur\(([\d.]+)px\)/);
      return blur && Number.parseFloat(blur[1]) <= 6;
    }),
    `${mode} edge panes must not blur the character silhouettes away`,
  );
}

async function assertDisposed(page, label) {
  const state = await page.evaluate(() => ({
    bodyOwner: document.body.hasAttribute('data-dsh-fate-twin-contract'),
    ownedStyle: Boolean(document.querySelector('#dsh-fate-twin-contract-style[data-owner]')),
  }));
  assert.equal(state.bodyOwner, false, `${label} cleanup must remove the body owner`);
  assert.equal(state.ownedStyle, false, `${label} cleanup must remove the owned style`);
}

async function saveBodyScreenshot(page, destination, options) {
  const png = await page.locator('body').screenshot({ type: 'png' });
  await sharp(png).webp(options).toFile(destination);
}

async function runDesktop(browser, fixture, bundle, mode) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(fixture, { waitUntil: 'load' });
    await installPlugin(page, bundle, { dark: mode === 'dark' });
    await assertDesktop(page, mode);
    await saveBodyScreenshot(page, path.join(outputDirectory, `${mode}.webp`), {
      quality: 86,
      effort: 5,
    });
    await disposePlugin(page);
    await assertDisposed(page, mode);
  } finally {
    await page.close();
  }
}

async function runMobile(browser, fixture, bundle) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    await page.setContent(fixture, { waitUntil: 'load' });
    await installPlugin(page, bundle);
    const state = await page.evaluate(() => {
      const indicator = document.querySelector('[aria-busy="true"] [role="progressbar"]');
      const durations = getComputedStyle(indicator).animationDuration
        .split(',')
        .map((duration) => {
          const value = Number.parseFloat(duration);
          return duration.trim().endsWith('ms') ? value / 1000 : value;
        });
      return {
        backgroundImage: getComputedStyle(document.body).backgroundImage,
        noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        maxAnimationSeconds: Math.max(...durations),
      };
    });
    assert.equal(state.backgroundImage, 'none', 'mobile background art must be disabled');
    assert.equal(state.noHorizontalOverflow, true, 'mobile fixture must not overflow horizontally');
    assert.ok(state.maxAnimationSeconds <= 0.01, 'reduced-motion indicator animation must be near zero');
    await saveBodyScreenshot(page, path.join(outputDirectory, 'mobile.webp'), {
      quality: 80,
      effort: 5,
    });
    await disposePlugin(page);
    await assertDisposed(page, 'mobile');
  } finally {
    await page.close();
  }
}

async function runForcedColors(browser, fixture, bundle) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    forcedColors: 'active',
  });
  try {
    await page.setContent(fixture, { waitUntil: 'load' });
    await installPlugin(page, bundle);
    const state = await page.evaluate(() => {
      const composer = document.querySelector('[data-composer-card]');
      const panes = [...document.querySelectorAll('[data-pane]')];
      return {
        bodyBackgroundImage: getComputedStyle(document.body).backgroundImage,
        bodyBackgroundColor: getComputedStyle(document.body).backgroundColor,
        composerBackgroundImage: getComputedStyle(composer).backgroundImage,
        paneBackgrounds: panes.map((pane) => getComputedStyle(pane).backgroundColor),
        paneBackdrops: panes.map((pane) => getComputedStyle(pane).backdropFilter),
      };
    });
    assert.equal(state.bodyBackgroundImage, 'none');
    assert.equal(state.composerBackgroundImage, 'none');
    assert.notEqual(state.bodyBackgroundColor, 'rgba(0, 0, 0, 0)');
    assert.ok(state.paneBackgrounds.every((color) => color !== 'rgba(0, 0, 0, 0)'));
    assert.ok(state.paneBackdrops.every((backdrop) => backdrop === 'none'));
    await disposePlugin(page);
    await assertDisposed(page, 'forced colors');
  } finally {
    await page.close();
  }
}

const [fixture, bundle] = await Promise.all([
  readFile(fixturePath, 'utf8'),
  readFile(bundlePath, 'utf8'),
]);
await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  await runDesktop(browser, fixture, bundle, 'light');
  await runDesktop(browser, fixture, bundle, 'dark');
  await runMobile(browser, fixture, bundle);
  await runForcedColors(browser, fixture, bundle);
  console.log(`visual checks passed; screenshots: ${fromRoot(outputDirectory)}`);
  console.log(`chromium ${browser.version()}`);
} finally {
  await browser.close();
}
