# Contributing to CrashText

A good layout bug report is a small page someone else can open.

- Include a short HTML and CSS snippet with synthetic text, a selector, width, browser and scenario.
- Explain which text or action became inaccessible and which parts of the layout must stay put.
- Remove private URLs, customer records, cookies, secrets and identifying screenshots.
- For a new scenario, show what it catches that the existing fixtures miss. Native-language feedback on realistic strings and line breaking is welcome.

## Local development

```sh
npm ci --ignore-scripts
npx --no-install playwright-core install chromium
npm run check
```

Use Node.js 20+ and the Playwright Chromium build for the full suite. The extension test uses a temporary profile and a local fixture. It skips locally without Playwright Chromium, and requires it in CI. On Linux, Playwright's `--with-deps` flag can install required system packages.

- `src/engine.mjs` is the shared measurement and trial engine. Keep the factory self-contained, and test changes against both failing and resilient layouts.
- `web/` contains the playground source. Run `npm run build` to regenerate `docs/index.html`, the file served by GitHub Pages. Include this file with source changes.
- `extension/` contains the toolbar worker and panel source. Load the generated `build/extension/` directory in Chrome.
- `src/playwright.mjs`, `src/report.mjs` and `bin/crashtext.mjs` handle existing pages, reports and CLI usage.
- `skills/crashtext/` contains the agent instructions.

Check the actual layout in English and Chinese at narrow and wide sizes. If you change a fixture, verify both its stress behavior and its reset path. Add a regression test with the smallest page that demonstrates the bug. Avoid checking only the exact pixel count of a font on one machine.

The project uses the [MIT License](LICENSE). Bundled fonts retain their own licenses.
