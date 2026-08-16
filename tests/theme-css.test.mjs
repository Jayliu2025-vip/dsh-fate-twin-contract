import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const themeUrl = new URL('../src/theme.css', import.meta.url)

function extractBalancedBlock(source, marker) {
  const markerIndex = source.indexOf(marker)
  assert.notEqual(markerIndex, -1, `missing block marker: ${marker}`)

  const openingBrace = source.indexOf('{', markerIndex)
  assert.notEqual(openingBrace, -1, `missing opening brace after: ${marker}`)

  let depth = 0
  for (let index = openingBrace; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') depth -= 1
    if (depth === 0) return source.slice(openingBrace + 1, index)
  }

  assert.fail(`missing closing brace after: ${marker}`)
}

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

test('light and dark maps declare the DSH-consumed alias and specific tokens', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const requiredTokens = [
    '--dsw-alias-button-info-hover',
    '--dsw-alias-interactive-bg-active',
    '--dsw-alias-interactive-bg-hover',
    '--dsw-alias-interactive-bg-hover-solid',
    '--dsw-specific-input-major',
    '--dsw-specific-selector',
    '--dsw-specific-sidebar-fill',
  ]

  for (const token of requiredTokens) {
    const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    const declarationCount = css.match(new RegExp(`${escapedToken}:`, 'gu'))?.length ?? 0
    assert.equal(declarationCount, 2, `${token} must appear in both palette maps`)
  }

  for (const obsoleteToken of [
    '--dsw-alias-button-info-fill-hover',
    '--dsw-alias-interactive-active',
    '--dsw-alias-interactive-hover',
    '--dsw-alias-interactive-hover-solid',
    '--dsw-alias-input-major',
    '--dsw-alias-selector',
    '--dsw-alias-sidebar-fill',
  ]) {
    assert.ok(!css.includes(obsoleteToken), `obsolete near-name token remains: ${obsoleteToken}`)
  }
})

test('mobile fallback disables backdrop filters for every pane', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const mobileCss = extractBalancedBlock(css, '@media (max-width: 800px)')
  const paneRules = [...mobileCss.matchAll(/body\[data-dsh-fate-twin-contract\]\s+:is\(([^)]*)\)\s*\{([^}]*)\}/gu)]
  const noBackdropRule = paneRules.find(([, , declarations]) =>
    /backdrop-filter:\s*none;/u.test(declarations),
  )

  assert.ok(noBackdropRule, 'mobile pane rule must disable backdrop filtering')
  for (const selector of [
    '[data-pane="sidebar"]',
    '[data-pane="conversation"]',
    '[class$="_centerCol"]',
    '[data-conversation-scroll]',
    '[data-pane="details"]',
  ]) {
    assert.ok(noBackdropRule[1].includes(selector), `mobile fallback is missing ${selector}`)
  }
})
