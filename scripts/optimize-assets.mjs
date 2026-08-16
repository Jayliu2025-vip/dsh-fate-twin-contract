import { mkdir, stat } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const maxAssetBytes = 700 * 1024;
const variants = ['light', 'dark'];

for (const variant of variants) {
  const source = fileURLToPath(new URL(`../assets/source/twin-contract-${variant}.png`, import.meta.url));
  const output = fileURLToPath(new URL(`../assets/runtime/twin-contract-${variant}.webp`, import.meta.url));

  await mkdir(dirname(output), { recursive: true });
  await sharp(source)
    .resize(1920, 1080, { fit: 'cover', position: 'centre' })
    .webp({ quality: 82, effort: 6, smartSubsample: true })
    .toFile(output);

  const { size } = await stat(output);
  if (size > maxAssetBytes) {
    throw new Error(`${relative(process.cwd(), output)} is ${size} bytes; maximum is ${maxAssetBytes}`);
  }

  console.log(`${relative(process.cwd(), output)} ${size} bytes`);
}
