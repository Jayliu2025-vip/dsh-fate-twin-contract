import test from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const maxAssetBytes = 700 * 1024;

for (const variant of ['light', 'dark']) {
  test(`runtime ${variant} artwork is a budgeted 1920x1080 WebP`, async () => {
    const assetUrl = new URL(`../assets/runtime/twin-contract-${variant}.webp`, import.meta.url);
    const assetPath = fileURLToPath(assetUrl);
    const file = await stat(assetPath);
    const metadata = await sharp(assetPath).metadata();

    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.width, 1920);
    assert.equal(metadata.height, 1080);
    assert.ok(file.size <= maxAssetBytes, `${variant} artwork is ${file.size} bytes; expected <= ${maxAssetBytes}`);
  });
}
