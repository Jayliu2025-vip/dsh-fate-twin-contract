import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';
import sharp from 'sharp';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(testDirectory, '..');
const fixturePath = path.join(testDirectory, 'fixture', 'index.html');
const bundlePath = path.join(root, 'lib', 'client.js');
const writePreviews = process.argv.includes('--write-previews');
const testResultsDirectory = path.join(root, 'test-results');
const outputDirectory = writePreviews
  ? path.join(root, 'assets', 'preview')
  : testResultsDirectory;

function fromRoot(filePath) {
  return path.relative(root, filePath).split(path.sep).join('/');
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function waitForStableRender(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  });
}

async function installPlugin(
  page,
  bundle,
  { dark = false, fallbackOnly = false, stableOnly = false } = {},
) {
  if (dark) {
    await page.locator('body').evaluate((body) => body.setAttribute('data-ds-dark-theme', ''));
  }

  if (fallbackOnly) {
    await page.evaluate(() => {
      for (const pane of document.querySelectorAll('[data-pane]')) pane.removeAttribute('data-pane');
      for (const row of document.querySelectorAll('[data-session-row]')) {
        row.removeAttribute('data-session-row');
        row.removeAttribute('aria-selected');
      }
    });
  }

  if (stableOnly) {
    await page.evaluate(() => {
      for (const element of document.querySelectorAll('[class*="smoke_"]')) {
        for (const className of [...element.classList]) {
          if (className.startsWith('smoke_')) element.classList.remove(className);
        }
      }
    });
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
      document.querySelector('.fixtureSidebar, ._sidebarCol'),
      document.querySelector('.fixtureDetails, .detailsCol'),
    ];
    const sidebar = getComputedStyle(document.querySelector('.fixtureSidebar, ._sidebarCol'));
    const center = getComputedStyle(document.querySelector('.fixtureCenter, .centerCol'));
    const details = getComputedStyle(document.querySelector('.fixtureDetails, .detailsCol'));
    const selectedSession = getComputedStyle(
      document.querySelector('.fixtureSessionRow.smoke_selected, .sessionList > :first-child'),
    );
    return {
      owner,
      brand: computed.getPropertyValue('--dsw-alias-brand-primary').trim().toLowerCase(),
      backgroundImage: computed.backgroundImage,
      noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
      styleOwned: Boolean(style && style.dataset.owner === owner),
      edgePaneLayerAlphas: edgePanes.map((pane) => alpha(getComputedStyle(pane).backgroundColor)),
      edgePaneBackdropFilters: edgePanes.map((pane) => getComputedStyle(pane).backdropFilter),
      stablePaneHookCount: document.querySelectorAll('[data-pane]').length,
      stableSessionHookCount: document.querySelectorAll(
        '.sessionList [data-session-row], .sessionList [aria-selected]',
      ).length,
      fallbackClassCount: document.querySelectorAll('[class*="smoke_"]').length,
      paneTreatment: {
        sidebarBackgroundImage: sidebar.backgroundImage,
        sidebarBorderWidth: sidebar.borderRightWidth,
        sidebarBorderStyle: sidebar.borderRightStyle,
        centerBackgroundColor: center.backgroundColor,
        centerBorderWidth: center.borderLeftWidth,
        detailsBackgroundImage: details.backgroundImage,
        detailsBorderWidth: details.borderLeftWidth,
        detailsBorderStyle: details.borderLeftStyle,
      },
      selectedSessionTreatment: {
        backgroundColor: selectedSession.backgroundColor,
        borderWidth: selectedSession.borderLeftWidth,
        borderStyle: selectedSession.borderLeftStyle,
        borderColor: selectedSession.borderLeftColor,
      },
    };
  });

  assert.ok(state.owner, `${mode} body must have an owner`);
  assert.equal(state.brand, mode === 'light' ? '#862b3c' : '#c64b52');
  assert.ok(state.backgroundImage.includes('data:image/webp;base64'), `${mode} must embed a WebP background`);
  assert.equal(state.noHorizontalOverflow, true, `${mode} must not overflow horizontally`);
  assert.equal(state.styleOwned, true, `${mode} injected style must be owned`);
  assert.ok(
    state.edgePaneLayerAlphas.every((alpha) => alpha >= 0.58 && alpha <= 0.68),
    `${mode} edge pane treatment must retain the intended translucent layer contract`,
  );
  assert.ok(
    state.edgePaneBackdropFilters.every((backdrop) => {
      const blur = backdrop.match(/blur\(([\d.]+)px\)/);
      return blur && Number.parseFloat(blur[1]) <= 6;
    }),
    `${mode} edge pane treatment must keep its restrained backdrop-filter contract`,
  );
  if (mode === 'dark') {
    assert.equal(state.stablePaneHookCount, 0, 'dark route must exercise hashed pane-class fallbacks');
    assert.equal(state.stableSessionHookCount, 0, 'dark route must exercise hashed session-class fallbacks');
    assert.ok(state.fallbackClassCount > 0, 'dark route must retain representative hashed fallback classes');
  } else {
    assert.equal(state.stablePaneHookCount, 3, 'light route must retain stable pane hooks');
    assert.ok(state.stableSessionHookCount > 0, 'light route must retain stable session hooks');
    assert.equal(state.fallbackClassCount, 0, 'light route must exercise stable hooks without class fallbacks');
  }

  assert.notEqual(state.paneTreatment.sidebarBackgroundImage, 'none', `${mode} sidebar must be themed`);
  assert.equal(state.paneTreatment.sidebarBorderWidth, '1px', `${mode} sidebar border must be themed`);
  assert.equal(state.paneTreatment.sidebarBorderStyle, 'solid', `${mode} sidebar border must be visible`);
  assert.notEqual(state.paneTreatment.centerBackgroundColor, 'rgba(0, 0, 0, 0)', `${mode} center must be themed`);
  assert.equal(state.paneTreatment.centerBorderWidth, '1px', `${mode} center border must be themed`);
  assert.notEqual(state.paneTreatment.detailsBackgroundImage, 'none', `${mode} details pane must be themed`);
  assert.equal(state.paneTreatment.detailsBorderWidth, '1px', `${mode} details border must be themed`);
  assert.equal(state.paneTreatment.detailsBorderStyle, 'solid', `${mode} details border must be visible`);
  assert.notEqual(state.selectedSessionTreatment.backgroundColor, 'rgba(0, 0, 0, 0)', `${mode} selected session must be themed`);
  assert.equal(state.selectedSessionTreatment.borderWidth, '2px', `${mode} selected session border must be themed`);
  assert.equal(state.selectedSessionTreatment.borderStyle, 'solid', `${mode} selected session border must be visible`);
  assert.notEqual(state.selectedSessionTreatment.borderColor, 'rgba(0, 0, 0, 0)', `${mode} selected session border needs color`);
}

async function assertVisibleKeyboardFocus(page, label) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => {
    const element = document.activeElement;
    const computed = getComputedStyle(element);
    return {
      tagName: element?.tagName,
      outlineStyle: computed.outlineStyle,
      outlineWidth: computed.outlineWidth,
    };
  });
  assert.ok(['BUTTON', 'TEXTAREA'].includes(focus.tagName), `${label} keyboard focus must land on a control`);
  assert.notEqual(focus.outlineStyle, 'none', `${label} focus outline must be visible`);
  assert.ok(Number.parseFloat(focus.outlineWidth) >= 2, `${label} focus outline must be at least 2px`);
  await page.evaluate(() => document.activeElement?.blur());
}

async function assertDisposed(page, label) {
  const state = await page.evaluate(() => ({
    bodyOwner: document.body.hasAttribute('data-dsh-fate-twin-contract'),
    styleExists: Boolean(document.querySelector('#dsh-fate-twin-contract-style')),
  }));
  assert.equal(state.bodyOwner, false, `${label} cleanup must remove the body owner`);
  assert.equal(state.styleExists, false, `${label} cleanup must remove the style element`);
}

async function saveBodyScreenshot(page, destination, options) {
  await waitForStableRender(page);
  const firstPng = await page.locator('body').screenshot({
    animations: 'disabled',
    caret: 'hide',
    type: 'png',
  });
  await waitForStableRender(page);
  const secondPng = await page.locator('body').screenshot({
    animations: 'disabled',
    caret: 'hide',
    type: 'png',
  });
  assert.equal(sha256(firstPng), sha256(secondPng), 'two captures of the stable page state must match');

  const firstWebp = await sharp(firstPng).webp(options).toBuffer();
  const secondWebp = await sharp(secondPng).webp(options).toBuffer();
  assert.equal(sha256(firstWebp), sha256(secondWebp), 'sharp WebP encoding must be deterministic');
  await writeFile(destination, firstWebp);
}

async function runDesktop(browser, fixture, bundle, mode) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(fixture, { waitUntil: 'load' });
    await installPlugin(page, bundle, {
      dark: mode === 'dark',
      fallbackOnly: mode === 'dark',
      stableOnly: mode === 'light',
    });
    await assertDesktop(page, mode);
    await assertVisibleKeyboardFocus(page, mode);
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
    await saveBodyScreenshot(page, path.join(testResultsDirectory, 'mobile.webp'), {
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
    await assertVisibleKeyboardFocus(page, 'forced colors');
    const state = await page.evaluate(() => {
      const composer = document.querySelector('[data-composer-card]');
      const panes = [...document.querySelectorAll('.fixturePane')];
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

async function assertReleasePreviewSet() {
  const previewDirectory = path.join(root, 'assets', 'preview');
  const webps = (await readdir(previewDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && path.extname(entry.name).toLowerCase() === '.webp')
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(
    webps,
    ['dark.webp', 'light.webp'],
    'release preview directory must contain exactly the light and dark WebPs',
  );
}

const [fixture, bundle] = await Promise.all([
  readFile(fixturePath, 'utf8'),
  readFile(bundlePath, 'utf8'),
]);
await mkdir(outputDirectory, { recursive: true });
if (writePreviews) await mkdir(testResultsDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  await runDesktop(browser, fixture, bundle, 'light');
  await runDesktop(browser, fixture, bundle, 'dark');
  await runMobile(browser, fixture, bundle);
  await runForcedColors(browser, fixture, bundle);
  if (writePreviews) await assertReleasePreviewSet();
  const mobileSuffix = writePreviews ? `; mobile: ${fromRoot(path.join(testResultsDirectory, 'mobile.webp'))}` : '';
  console.log(`visual checks passed; screenshots: ${fromRoot(outputDirectory)}${mobileSuffix}`);
  console.log(`chromium ${browser.version()}`);
} finally {
  await browser.close();
}
