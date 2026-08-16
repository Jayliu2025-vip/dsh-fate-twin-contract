# Fate / Twin Contract DSH Theme Design

Date: 2026-08-16

Status: Approved design, pending written-spec review

Target: DeepSeek Harness Web GUI

Repository: `Jayliu2025-vip/dsh-fate-twin-contract`

## 1. Summary

Build a public, installable DeepSeek Harness Web GUI skin centered on Archer (EMIYA, commonly called Red A) and Rin Tohsaka. The theme is an unofficial fan work titled **Fate / Twin Contract · 赤钢契约**.

The skin uses original fan-art imagery created specifically for this repository. It does not bundle official screenshots, key art, logos, animation frames, dialogue, music, or sound effects. It supports the native DSH Light, Dark, and Follow System appearance behavior, uses restrained motion, and remains fully usable when decorative art is hidden.

## 2. Goals

- Deliver a standalone DSH Web skin installable from GitHub.
- Give Archer and Rin equal thematic weight without reducing chat readability.
- Provide distinct but related light and dark palettes that follow DSH appearance state.
- Keep all runtime behavior local, presentation-only, reversible, and failure-tolerant.
- Publish a documented, tested `v0.1.0` release under the `dsh-plugin` GitHub topic.
- Make installation, switching, recovery, and removal understandable to Chinese and English users.

## 3. Non-goals

- No model calls, prompt modification, conversation inspection, workspace access, telemetry, or network requests.
- No audio, startup cinematic, quote easter eggs, music player, wallpaper uploader, or settings control panel.
- No npm publication in `v0.1.0`.
- No automatic pull request to third-party plugin indexes.
- No modification of a real user DSH profile during automated tests.
- No exact recreation of an official Fate promotional image or animation scene.

## 4. Product identity

### 4.1 Naming

- Repository and package name: `dsh-fate-twin-contract`
- Patch entry id: `ui-skin-fate-twin-contract`
- Body scope attribute: `data-dsh-fate-twin-contract`
- Chinese display name: `赤钢契约 · 红 A × 凛`
- English display name: `Twin Contract · Archer × Rin`
- Document title while active: `Twin Contract · DeepSeek Harness`

### 4.2 Visual concept

The chosen direction is **Twin Contract / 双生契约**. Archer contributes dark steel, charcoal, crossed blades, and restrained crimson. Rin contributes ruby red, ivory, antique gold, gem facets, and fine magic-circuit lines.

The composition is **Edge Guardians / 两翼守望**:

- Archer occupies the left edge behind the navigation region.
- Rin occupies the right edge behind the details region.
- The center 45 percent of the artwork contains no faces, hands, text, or high-frequency detail.
- The conversation column receives an independent surface and contrast mask.
- At medium widths, character opacity and detail decrease.
- On narrow/mobile layouts, large character art is hidden and the palette, sigils, and component treatment carry the identity.

## 5. Artwork requirements

Create two original 16:9 fan-art backgrounds with the same composition:

1. Dark variant: charcoal sky, gunmetal structures, muted crimson atmosphere, ruby-gold magic lines, and subtle blade silhouettes.
2. Light variant: ivory dusk, wine-red architectural accents, antique gold magic lines, and restrained warm-gray steel.

Character anchors:

- Archer: white hair, tanned complexion, red outer garment, dark armor, calm guarded stance, located at the far left.
- Rin: long dark twin-tail hair, red-and-black modern mage styling, jewel motif, confident stance, located at the far right.

The art must contain no typography, franchise logo, watermark, UI screenshot, copied background, or signature. It must be generated as a new composition rather than tracing a known poster. Source PNG files may be retained for repository evidence; runtime versions are optimized WebP files.

Performance budgets:

- Each runtime background should be at most 700 KiB.
- Total installed package target is at most 3 MiB before dependency metadata.
- Runtime images are bundled locally and cause no remote requests.

## 6. Appearance system

### 6.1 Dark appearance

Primary palette:

- Canvas: `#0d1117`
- Layer 1: `#151a21`
- Layer 2: `#20262e`
- Steel border: `#3b414b`
- Contract crimson: `#9f303b`
- Ruby active: `#c64b52`
- Antique gold: `#c39a52`
- Primary text: `#f3ece5`
- Secondary text: `#b9b0aa`

The dark appearance is Archer-weighted. Large surfaces remain neutral; crimson and gold are used for active, focus, and progress states rather than as full-panel fills.

### 6.2 Light appearance

Primary palette:

- Canvas: `#eee5d8`
- Layer 1: `#f7f1e8`
- Layer 2: `#fffaf3`
- Warm border: `#d2c0aa`
- Atelier wine: `#862b3c`
- Ruby active: `#a83a49`
- Antique gold: `#a87935`
- Primary text: `#2d2427`
- Secondary text: `#6f6263`

The light appearance is Rin-weighted. It must read as a mage's workbench, not as a washed-out version of the dark theme.

### 6.3 Native mode behavior

The plugin does not replace the DSH appearance selector. CSS reads the DSH dark-theme body marker and applies the appropriate token map. Therefore native Light, Dark, and Follow System remain the user's source of truth.

## 7. Component treatment

- Sidebar: a translucent dark-red/neutral surface with a restrained circuit-line edge.
- Conversation: the highest-readability region, with an opaque-enough neutral mask independent of the wallpaper.
- Details pane: a neutral-to-warm surface with small gem-facet and gold-line accents.
- Composer: subtle steel frame; the native send button gains a crossed-blade silhouette without changing its accessible name or behavior.
- Selected sessions: ruby tint plus a thin antique-gold leading edge.
- Focus: two-pixel red-gold visible ring with adequate offset.
- Loading: a small command-spell-like ring using opacity and transform only.
- Code blocks: neutral surfaces with no wallpaper transparency.
- Errors, warnings, and success states: preserve DSH semantic meaning; thematic colors may decorate but never replace the semantic color.
- Scrollbars: narrow neutral track and ruby hover; no custom scrolling behavior.

## 8. Motion and accessibility

Allowed motion:

- 120-180 ms hover/focus glow.
- Slow, low-amplitude loading-ring pulse while DSH is already in a loading state.
- One short send-button blade highlight on native hover or activation.

Disallowed motion:

- Continuous background particles.
- Full-screen transitions.
- Layout movement, camera movement, flashing, shake, or glitch effects.

Accessibility requirements:

- `prefers-reduced-motion: reduce` disables all nonessential animation and reduces transition duration to effectively zero.
- `forced-colors: active` removes wallpaper and ornamental backgrounds, retains native controls, and uses system colors for borders and focus.
- Decorative DOM, if any, is `aria-hidden` and pointer-events disabled.
- Native button labels and keyboard behavior remain unchanged.
- Text contrast is checked on both appearances using the actual screenshot fixture.

## 9. Technical architecture

### 9.1 Package shape

```text
dsh-fate-twin-contract/
├─ src/
│  ├─ client.js
│  └─ theme.css
├─ lib/
│  ├─ index.js
│  └─ client.js
├─ assets/
│  ├─ source/
│  ├─ runtime/
│  │  ├─ twin-contract-light.webp
│  │  └─ twin-contract-dark.webp
│  └─ preview/
├─ scripts/
│  ├─ build-client.mjs
│  └─ check.mjs
├─ tests/
│  ├─ fixture/
│  └─ theme.spec.mjs
├─ docs/
│  └─ superpowers/specs/
├─ package.json
├─ skin.json
├─ cordis.patch.yml
├─ README.md
├─ README.en.md
├─ CHANGELOG.md
├─ SECURITY.md
├─ LICENSE
└─ NOTICE.md
```

### 9.2 Manifest

`package.json` exports the host stub, client bundle, and manifest. Its `dsh.bundle.patch` points to `cordis.patch.yml`; `dsh.client.platform` is `web`. The package targets Node.js 22 or later for development and ships prebuilt `lib` output so GitHub installation does not require a local build.

`skin.json` records discovery metadata, both preview images, the package name, body attribute, accent color, and patch wiring id.

### 9.3 Runtime lifecycle

The generated client bundle uses the DSH browser module-loader shape and exports `apply(ctx)`.

Apply sequence:

1. Confirm that `window`, `document`, `document.head`, and `document.body` exist.
2. Increment a module-local apply generation and use it as the ownership token for this application.
3. Remove only a stale style element carrying this plugin's exact id.
4. Create the scoped stylesheet with embedded local WebP data URLs and mark it with the ownership token.
5. Set `data-dsh-fate-twin-contract` on `body` to the same ownership token.
6. Save the current document title, then set the theme title.
7. Register a single `ctx.effect` disposer. It removes the style and body attribute only when their ownership token still matches this application, and restores the title only if the plugin's title still owns it.

The theme needs no services, model hooks, data subscriptions, or remote resources. CSS automatically responds when DSH changes its dark-mode body marker.

### 9.4 Source and build separation

`src/theme.css` is the maintainable stylesheet. `scripts/build-client.mjs`:

- reads both optimized WebP assets;
- converts them to local data URLs;
- substitutes the data URLs into the CSS;
- escapes the stylesheet safely;
- writes a deterministic `lib/client.js` module-loader bundle.

Generated output is committed because `dsh plugin --profile web add github:...` must work without running repository build scripts.

## 10. Error handling and isolation

- If browser prerequisites are absent, `apply` returns without mutation.
- If stylesheet construction fails, the plugin removes its body attribute and style node before reporting one namespaced console error.
- Missing or changed optional DOM selectors only omit that decoration; they never throw or block page startup.
- Cleanup is idempotent, can run after partial application, and an older disposer cannot retract a newer application.
- Every CSS selector starts under the plugin body attribute or targets the plugin's exact decorative element id.
- The theme does not write DSH settings, profile files, conversation data, or local storage.
- Installation documentation explains how to remove a stale `cordis.patch.yml` insert if a manual uninstall leaves it behind.

## 11. Testing strategy

### 11.1 Static checks

`npm run check` verifies:

- required package exports and DSH manifest fields;
- patch id and package name consistency;
- `skin.json` wiring and preview paths;
- built bundle contains the exact body scope, cleanup logic, reduced-motion rule, forced-colors rule, and both embedded images;
- no `http://`, `https://`, filesystem absolute path, secret-like token, or official asset filename appears in runtime output;
- runtime assets and total package remain within size budgets.

### 11.2 Unit and lifecycle checks

The browser test harness supplies a synthetic DSH-like DOM and a mocked `ctx.effect` lifecycle. Tests confirm:

- apply injects exactly one style element and one body attribute;
- repeated apply does not accumulate stale styles;
- cleanup retracts every plugin-owned mutation;
- title restoration does not overwrite a later DSH session title;
- light and dark body markers select the expected token sets;
- unknown/missing optional UI elements do not throw.

### 11.3 Browser and visual checks

Playwright renders a synthetic three-pane DSH fixture at desktop, tablet, and mobile widths in light and dark modes. It records screenshots and asserts no horizontal overflow. Review checks conversation readability, artwork cropping, focus visibility, code-block opacity, mobile art removal, reduced motion, and forced-colors fallback.

### 11.4 Packaging checks

- `npm run build`
- `npm run check`
- `npm test`
- `npm pack --dry-run`

CI runs the same commands on a clean checkout. Automated tests never install into or edit a real DSH profile.

## 12. Documentation and user flow

README content:

- clear unofficial fan-work notice above the fold;
- light and dark screenshots;
- requirements and GitHub installation command;
- restart/refresh instructions;
- how Light, Dark, and Follow System behave;
- manual patch entry example;
- complete uninstall and stale-patch recovery;
- privacy statement: presentation-only, offline, no data collection;
- development, test, and contribution commands.

Primary installation command:

```bash
dsh plugin --profile web add github:Jayliu2025-vip/dsh-fate-twin-contract
```

## 13. Licensing and attribution

- `LICENSE` applies MIT terms to source code, build scripts, and authored CSS.
- `NOTICE.md` excludes character-related artwork from the MIT grant.
- The repository states that Fate-related characters and marks belong to their respective rights holders.
- The included imagery is described as original, generated fan art made for this plugin, not official or endorsed artwork.
- The artwork may be redistributed only as part of this plugin and may not be extracted for standalone commercial use.
- Repository copy does not claim official authorization or affiliation with TYPE-MOON, Aniplex, or ufotable.

This separation is a project policy and not a guarantee that a rights holder cannot request removal or changes.

## 14. GitHub release design

Create a public repository at `Jayliu2025-vip/dsh-fate-twin-contract` with:

- description: `Unofficial Fate-inspired Archer × Rin skin for the DeepSeek Harness Web GUI — original fan art, light/dark modes, offline and reversible.`
- topics: `dsh-plugin`, `deepseek-harness`, `dsh`, `theme`, `skin`, `fate-stay-night`, `archer`, `tohsaka-rin`;
- default branch: `main`;
- release tag: `v0.1.0`;
- release assets: source archive supplied by GitHub and the packed plugin tarball;
- required green GitHub Actions workflow before release publication.

The first release does not publish to npm and does not submit external index pull requests.

## 15. Acceptance criteria

The work is complete only when all of the following are true:

1. The approved visual direction is implemented in both light and dark screenshots.
2. The package installs from the documented GitHub coordinate without a repository build step.
3. The theme remains local-only and presentation-only at runtime.
4. Apply, mode changes, responsive layouts, reduced motion, forced colors, and cleanup are verified.
5. Build, check, test, and pack commands pass from a clean checkout.
6. Chinese and English documentation match the actual package and patch ids.
7. Code and artwork licensing boundaries are explicit.
8. The public GitHub repository, topics, Actions result, and `v0.1.0` release are visible and internally consistent.

## 16. Source references checked during design

- DeepSeek Harness: <https://github.com/deepseek-ai/deepseek-harness>
- DSH Web UI skin collection and installation conventions: <https://github.com/zhu1090093659/dsh-web-ui>
- Minimal standalone skin package example: <https://github.com/PAKIKNOWLEDGE/dsh-client-ui-skin-claude>
- Lifecycle, theme registration, accessibility, and reversible settings example: <https://github.com/LeemanCheung/dsh-qq2007-skin>
- DSH plugin topic: <https://github.com/topics/dsh-plugin>
