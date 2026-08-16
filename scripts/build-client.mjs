import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const scriptDirectory = path.dirname(scriptPath);
const projectRoot = path.resolve(scriptDirectory, '..');
const sourcePath = path.join(projectRoot, 'src', 'client.js');
const themePath = path.join(projectRoot, 'src', 'theme.css');
const outputDirectory = path.join(projectRoot, 'lib');
const outputPath = path.join(outputDirectory, 'client.js');

export function normalizeText(text) {
  return text.replace(/\r\n?/g, '\n');
}

export async function main() {
  const source = normalizeText(await readFile(sourcePath, 'utf8'));
  let css = normalizeText(await readFile(themePath, 'utf8'));

  if (!source.includes('__THEME_CSS__')) {
    throw new Error('Missing __THEME_CSS__ marker in src/client.js');
  }

  for (const variant of ['light', 'dark']) {
    const marker = `__${variant.toUpperCase()}_BACKGROUND__`;
    if (!css.includes(marker)) {
      throw new Error(`Missing ${marker} marker in src/theme.css`);
    }

    const assetPath = path.join(
      projectRoot,
      'assets',
      'runtime',
      `twin-contract-${variant}.webp`,
    );
    const asset = await readFile(assetPath);
    const dataUrl = `data:image/webp;base64,${asset.toString('base64')}`;
    css = css.split(marker).join(dataUrl);
  }

  const generated = source.replace('__THEME_CSS__', JSON.stringify(css));
  if (/__(?:THEME_CSS|LIGHT_BACKGROUND|DARK_BACKGROUND)__/.test(generated)) {
    throw new Error('Generated client bundle retains an unresolved template marker');
  }

  const output = `${normalizeText(generated).trimEnd()}\n`;
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(outputPath, output, 'utf8');

  console.log(`${outputPath} ${Buffer.byteLength(output, 'utf8')} bytes`);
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
