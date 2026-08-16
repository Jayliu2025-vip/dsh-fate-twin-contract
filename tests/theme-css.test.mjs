import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const themeUrl = new URL('../src/theme.css', import.meta.url)

test('theme stylesheet declares the scoped light, dark, and accessibility contracts', async () => {
  const css = await readFile(themeUrl, 'utf8')

  for (const contract of [
    'body[data-dsh-fate-twin-contract]',
    '__LIGHT_BACKGROUND__',
    '__DARK_BACKGROUND__',
    ':not([data-ds-dark-theme])',
    '[data-ds-dark-theme]',
    '--dsw-alias-brand-primary',
    'prefers-reduced-motion: reduce',
    'forced-colors: active',
    'max-width: 800px',
  ]) {
    assert.match(css, new RegExp(contract.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
})

test('every concrete selector is scoped to the Twin Contract body', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const selectorLines = css
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.endsWith('{'))
    .filter((line) => !line.startsWith('@'))
    .filter((line) => !/^(?:from|to|\d+(?:\.\d+)?%)\s*\{$/u.test(line))

  for (const selector of selectorLines) {
    assert.ok(
      selector.includes('body[data-dsh-fate-twin-contract]'),
      `unscoped selector: ${selector}`,
    )
  }
})

test('code surfaces use an opaque light and dark layer-one token', async () => {
  const css = await readFile(themeUrl, 'utf8')

  assert.match(css, /--fate-code-bg:\s*#f7f1e8;/u)
  assert.match(css, /--fate-code-bg:\s*#151a21;/u)
  assert.match(css, /background:\s*var\(--fate-code-bg\)\s*!important;/u)
})
