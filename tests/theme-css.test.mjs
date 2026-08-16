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

function collectCssRules(source) {
  const css = source.replace(/\/\*[\s\S]*?\*\//gu, (comment) => ' '.repeat(comment.length))
  const rules = []
  const stack = []
  let segmentStart = 0
  let quote = null
  let escaped = false

  for (let index = 0; index < css.length; index += 1) {
    const character = css[index]
    if (quote) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === quote) quote = null
      continue
    }
    if (character === '"' || character === "'") {
      quote = character
      continue
    }
    if (character === '{') {
      const prelude = css.slice(segmentStart, index).trim()
      const parent = stack.at(-1)
      const parentInKeyframes = parent?.inKeyframes ?? false
      stack.push({
        prelude,
        bodyStart: index + 1,
        isAtRule: prelude.startsWith('@'),
        parentInKeyframes,
        inKeyframes: parentInKeyframes || /^@(?:-\w+-)?keyframes\b/u.test(prelude),
      })
      segmentStart = index + 1
      continue
    }
    if (character === ';') {
      segmentStart = index + 1
      continue
    }
    if (character === '}') {
      const context = stack.pop()
      if (context && !context.isAtRule && !context.parentInKeyframes) {
        rules.push({
          prelude: context.prelude,
          declarations: css.slice(context.bodyStart, index),
        })
      }
      segmentStart = index + 1
    }
  }

  return rules
}

function splitSelectorBranches(prelude) {
  const branches = []
  let start = 0
  let parentheses = 0
  let brackets = 0
  let quote = null
  let escaped = false

  for (let index = 0; index < prelude.length; index += 1) {
    const character = prelude[index]
    if (quote) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === quote) quote = null
      continue
    }
    if (character === '"' || character === "'") quote = character
    else if (character === '(') parentheses += 1
    else if (character === ')') parentheses -= 1
    else if (character === '[') brackets += 1
    else if (character === ']') brackets -= 1
    else if (character === ',' && parentheses === 0 && brackets === 0) {
      branches.push(prelude.slice(start, index).trim())
      start = index + 1
    }
  }
  branches.push(prelude.slice(start).trim())
  return branches.filter(Boolean)
}

function findUnscopedSelectors(css) {
  return collectCssRules(css)
    .flatMap(({ prelude }) => splitSelectorBranches(prelude))
    .filter((selector) => !selector.includes('body[data-dsh-fate-twin-contract]'))
}

function exactDeclarationCount(block, token) {
  const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  return block.match(new RegExp(`${escapedToken}:`, 'gu'))?.length ?? 0
}

function readHexToken(block, token) {
  const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  const match = block.match(new RegExp(`${escapedToken}:\\s*(#[0-9a-fA-F]{6});`, 'u'))
  assert.ok(match, `missing six-digit hex token: ${token}`)
  return match[1]
}

function relativeLuminance(hex) {
  const channels = hex.slice(1).match(/.{2}/gu).map((channel) => Number.parseInt(channel, 16) / 255)
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrastRatio(foreground, background) {
  const foregroundLuminance = relativeLuminance(foreground)
  const backgroundLuminance = relativeLuminance(background)
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
    / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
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

test('every comma-separated selector branch is scoped to the Twin Contract body', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const parserProbe = '.unscoped,\nbody[data-dsh-fate-twin-contract] .scoped { color: red; }'

  assert.deepEqual(findUnscopedSelectors(parserProbe), ['.unscoped'])
  assert.deepEqual(findUnscopedSelectors(css), [])
})

test('code surfaces use an opaque light and dark layer-one token', async () => {
  const css = await readFile(themeUrl, 'utf8')

  assert.match(css, /--fate-code-bg:\s*#f7f1e8;/u)
  assert.match(css, /--fate-code-bg:\s*#151a21;/u)
  assert.match(css, /background:\s*var\(--fate-code-bg\)\s*!important;/u)
})

test('light and dark maps declare the DSH-consumed alias and specific tokens', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const lightMap = extractBalancedBlock(css, 'body[data-dsh-fate-twin-contract] {')
  const darkMap = extractBalancedBlock(css, 'body[data-dsh-fate-twin-contract][data-ds-dark-theme] {')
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
    assert.equal(exactDeclarationCount(lightMap, token), 1, `${token} must appear once in light`)
    assert.equal(exactDeclarationCount(darkMap, token), 1, `${token} must appear once in dark`)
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

test('small label tokens meet WCAG AA contrast on their layer-two surfaces', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const palettes = [
    {
      name: 'light',
      block: extractBalancedBlock(css, 'body[data-dsh-fate-twin-contract] {'),
      surface: '#fffaf3',
    },
    {
      name: 'dark',
      block: extractBalancedBlock(css, 'body[data-dsh-fate-twin-contract][data-ds-dark-theme] {'),
      surface: '#20262e',
    },
  ]

  for (const { name, block, surface } of palettes) {
    for (const token of ['--dsw-alias-label-tertiary', '--dsw-alias-label-caption']) {
      const foreground = readHexToken(block, token)
      const ratio = contrastRatio(foreground, surface)
      assert.ok(ratio >= 4.5, `${name} ${token} contrast is ${ratio.toFixed(2)}:1`)
    }
  }
})

test('pulse animation targets indicators without animating busy containers', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const pulseRule = collectCssRules(css).find(({ declarations }) =>
    /animation:\s*fate-contract-pulse\s+2\.4s/u.test(declarations),
  )
  assert.ok(pulseRule, 'missing the 2.4s indicator pulse rule')

  for (const indicator of ['[role="progressbar"]', '[class*="_spinner"]', '[class*="_loadingIndicator"]']) {
    assert.ok(pulseRule.prelude.includes(indicator), `pulse selector is missing ${indicator}`)
  }
  assert.ok(!pulseRule.prelude.includes('[data-loading]'), 'presence-only loading selector is unsafe')
  for (const state of ['[aria-busy="true"]', '[data-loading="true"]']) {
    let stateIndex = pulseRule.prelude.indexOf(state)
    assert.notEqual(stateIndex, -1, `pulse selector is missing ${state}`)
    while (stateIndex !== -1) {
      const suffix = pulseRule.prelude.slice(stateIndex + state.length)
      assert.match(suffix, /^\s+:is\(/u, `${state} must only qualify indicator descendants`)
      stateIndex = pulseRule.prelude.indexOf(state, stateIndex + state.length)
    }
  }

  const keyframes = extractBalancedBlock(css, '@keyframes fate-contract-pulse')
  const animatedProperties = [...keyframes.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:/gu)]
    .map(([, property]) => property)
  assert.deepEqual([...new Set(animatedProperties)].sort(), ['opacity', 'transform'])
})

test('session rows avoid broad session-class matching', async () => {
  const css = await readFile(themeUrl, 'utf8')

  assert.ok(!css.includes('[class*="_session"]'))
  assert.equal(css.match(/\[class\*="_sessionRow"\]/gu)?.length, 3)
})

test('send blade decoration excludes disabled controls and disabled state is distinct', async () => {
  const css = await readFile(themeUrl, 'utf8')
  const sendRules = collectCssRules(css)
    .filter(({ prelude }) => prelude.includes('button:is([aria-label="发送消息"]'))
  const bladeRule = sendRules.find(({ prelude }) => prelude.endsWith(':not(:disabled)::before'))
  const hoverBladeRule = sendRules.find(({ prelude }) => prelude.endsWith(':not(:disabled):hover::before'))
  const disabledRule = sendRules.find(({ prelude }) => prelude.endsWith(':disabled'))

  assert.ok(bladeRule, 'blade decoration must exclude disabled buttons')
  assert.ok(hoverBladeRule, 'blade hover must exclude disabled buttons')
  assert.ok(disabledRule, 'disabled send button needs a distinct rule')
  assert.match(disabledRule.declarations, /opacity:\s*0\.\d+;/u)
  assert.match(disabledRule.declarations, /cursor:\s*not-allowed;/u)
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
