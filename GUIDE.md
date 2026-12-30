# CrashText field guide

[Playground](https://woxxxxxxxx.github.io/crashtext/) · [Quick start](README.md) · [中文](README.zh-CN.md)

## Pick an entry point

**For a small component**, paste HTML and a `<style>` block into **Test your HTML**. Try `.label` as the selector in this sample.

```html
<style>
  .label {
    display: block;
    width: 10rem;
    height: 1.5rem;
    line-height: 1.5rem;
    overflow: hidden;
    white-space: nowrap;
  }
</style>
<strong class="label" data-crashtext>Alex Morgan</strong>
```

The playground accepts up to 300,000 characters and 3,500 elements. It copies an allowlisted subset of HTML into sandboxed frames, disables scripts and remote resources, and tests up to 30 visible text targets. Use an isolated sample you trust. Custom component code, web fonts from external sites, scripts, images and application state are outside this preview. Built-in share links include example, scenario, width, language and trial settings. They can also rerun the matrix and reopen a selected cell. Files, pasted markup and custom input remain in the tab unless you explicitly export data.

**For a running application**, use the [unpacked Chrome extension](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext-extension.zip). Extract the archive first. In `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the directory containing `manifest.json`. The source is in [extension](extension). A development build is available under `build/extension` after `npm run build`.

1. Open a page you control and click the toolbar icon. Switch panel sides with ⇄ if needed.
2. Select **Pick text**, then click on a label. You can also paste a CSS selector and choose **Run test**. A blank scope can change up to 30 text elements.
3. Choose a scenario. Click **Try CSS fix** if the measurement yields an actionable finding. **Copy report** copies the measurement data. After an effective trial, **Copy CSS** copies just the rules.
4. **Restore** undoes the test. **Esc** cancels selection if picking, otherwise it closes the panel and restores the test. A second toolbar click closes it too.

The extension requests `activeTab` and `scripting`. It runs after a click in the top document and has no background crawler, account or analytics. Browser settings, extension stores and other restricted pages are unavailable. A page can observe DOM changes. A framework may update the same text while a test is active. Restore before navigating or saving. Use a local fixture for sensitive workflows.

## One patch across widths

[Run a 60-case example](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=en&fix=1&scan=5&solve=1#results). The matrix includes the 12 presets. The custom text box is for individual trials only.

- **Run all** tests the width on the slider. **Test 5 widths** includes the selected width plus 320, 390, 430 and 600 CSS pixels. If the selected width is already in that list, 360 fills the fifth slot.
- With a CSS trial active, both buttons retest that same patch. A cell shows the largest measured new or worsened overflow in CSS pixels. The arrow compares measurements before and after the trial. An unchanged value appears once. Narrow screens show the final state with symbols and numbers.
- **Find a shared fix** tests up to six candidate changes. Each proposal builds on the existing trial unless it introduced a regression. A patch must reduce failing combinations without a new measured loss in any original or stressed case. Incomplete coverage or missing widths disable this search. It can return a partial fix. Check the remaining cells, inspect wrapping and check adjacent controls.
- A **regression** is a new or worsened measured problem after applying the patch. It may affect the original layout even if the stress test now fits. A **review** label can indicate intentional truncation. **No test** means the viewport could not be measured, for instance because responsive CSS hid the target. Skips are excluded from totals.
- **Copy Markdown** and **Save PNG** export only preset labels, layout measurements, status and project links. Built-in examples can include a public rerun link in Markdown. No source markup, selectors, custom strings or screenshots enter these two formats. **Save JSON** includes selectors, trial CSS, widths and skipped widths. Review it before sharing.

The search is bounded and checks geometry in the current browser. A different font or rendering engine can produce different counts or a different patch. A successful measurement does not certify legibility, semantics or all interaction states.

## Installation

A local checkout needs Node.js 20+ and a desktop browser.

```sh
git clone https://github.com/woxxxxxxxx/crashtext.git
cd crashtext
npm ci --ignore-scripts
node bin/crashtext.mjs --demo --scenarios email --widths 360
```

Chrome and Edge are detected automatically. For a separate Chromium installation run the following in the checkout.

```sh
npx --no-install playwright-core install chromium
node bin/crashtext.mjs --demo --browser chromium
```

On Linux CI, the Playwright installation command also accepts `--with-deps` for the system libraries. If git-based package installation is unavailable, download [the CLI tarball](https://github.com/woxxxxxxxx/crashtext/releases/download/v1.1.0/crashtext-1.1.0.tgz) and run `npx -y ./crashtext-1.1.0.tgz --demo`. The package still needs `playwright-core` from npm.

## CLI reference

```sh
node bin/crashtext.mjs ./examples/ticket.html --widths 320,360,480 \
  --scenarios name,german,email --out first-run --screenshots
```

| Option | Behavior |
| --- | --- |
| `--demo` or one positional input | Use the included ticket, a local `.html` or `.htm` file, or a trusted HTTP(S) page |
| `--selector` | CSS selector for a subtree. Use simple DOM selectors, not Playwright locators. |
| `--widths` | Comma-separated integers from 240 to 3840, up to 32 values. Defaults to `360,768,1280`. |
| `--height` | Viewport height in CSS pixels, 240–3840. Default 850. |
| `--scenarios` | Default `name,german,email,arabic,large`. Use `all` for all 12 presets. `original` and `custom` are separate. |
| `--text` | Custom fixture, 1–2,000 characters. Implies `custom` unless a scenario list is supplied. Use synthetic text only. |
| `--wait` | Additional milliseconds after load, 0–30,000. For stateful flows prefer `testPage`. |
| `--limit` | Up to 300 targets, default 60. Look for `limited` on a partial run. |
| `--browser` | `chrome`, `msedge` or `chromium`. By default tries them in this order. |
| `--no-repair` | Measure only. Use this to verify a source change. |
| `--json` | Emit machine-readable output to stdout. Status messages go to stderr. |
| `--out` | Write `index.html` and `report.json` to a **new** directory. Existing results are preserved. |
| `--screenshots` | With `--out`, save a viewport PNG per stress run and per accepted trial. Below-the-fold content may be outside the capture. |
| `--check` | Exit 1 on an actionable finding or page overflow increase above 2px. Otherwise a completed run exits 0. Invalid inputs or execution failures exit 2. |

The CLI uses a fresh context for each width and resets mutations between scenarios. It does not import your browser profile. Test a trusted local build or a development environment. Its application code and network requests still run. Avoid URLs with private query strings, secrets in command-line arguments and publishing unreviewed reports. Screenshots contain the visible page, and selectors can include IDs and class names.

### Read a run

For a 360px page with a clipped email, `runs[0].stressed.findings[0]` may look like this. Measurements depend on the browser and font.

```json
{
  "selector": ".passenger",
  "boundary": ".passenger",
  "kind": "clip-x",
  "axis": "x",
  "px": 116,
  "review": false
}
```

- `baseline` measures the original content. `stressed` lists new or worsened findings after the replacement. `pageOverflow` is absolute horizontal page overflow. `pageDelta` is the increase from baseline.
- `repair.css` is the trial stylesheet. An empty string indicates no accepted patch. `repair.after` measures the result with that patch. `repair.cleared` counts resolved target findings in this run.
- `limited` means target selection reached a limit. The CLI summary counts failed runs, review findings and successful individual trials separately.
- The playground rechecks a single unchanged stylesheet across the requested cases. Its exported JSON includes `trialCSS` and each run's `trial` and `regression` fields. The CLI evaluates independent patches per run.

## Measurement

The [shared engine](src/engine.mjs) works on the rendered light DOM. It uses a supplied selector, then explicit `data-crashtext` regions, then the body. It checks the longest non-empty direct text node per eligible element. Forms' input values, editable content, hidden elements, SVG, frames and `data-crashtext-ignore` subtrees are skipped. The scan is bounded at 25,000 visited elements.

1. Record text ranges, container edges and horizontal document overflow in CSS pixels.
2. Replace text or adjust type on the selected elements. Determine the largest measured spill per target with a 2px tolerance. When more than one kind of failure is present, `extents` preserves their pixel maxima so a remaining clip on the other axis is not mistaken for a new issue. Nested scroll regions are treated as intentional scrolling in that axis.
3. Compare against the baseline by selector and finding type. Existing issues are reported separately. `original` compares the existing layout to a clean reference.
4. For actionable findings, try wrapping, flex/grid shrinkage and block-size adjustments. Remove declarations and remeasure within a finite trial budget. A returned candidate has to clear at least one finding without worsening measured targets beyond tolerance. Inline constraints can require `!important` for a temporary trial.
5. Inspect the result, port the appropriate change to the component source and rerun the original plus stressed states. Treat generated selectors as local to this snapshot.

| Finding | Interpretation |
| --- | --- |
| `clip-x`, `clip-y` | A clipping container cuts off text horizontally or vertically. |
| `spill-x`, `spill-y` | The text extends outside a measured box. |
| `layout-x` | A flex or grid row is wider than its container. Inspect siblings. |
| `ellipsis`, `clamp`, `hidden` | Review whether the information loss is deliberate. These are not automatically repaired. |

The tool does not inspect pixel colors or decide if two arbitrary elements overlap. Animations, rotated text, vertical writing modes, portals, generated content, canvas, shadow DOM and changes during rendering can produce missed or false findings. A responsive breakpoint can change the mounted DOM. Verify real interaction states and nearby widths. A passed measurement does not establish accessibility compliance.

The `arabic` scenario changes text and direction locally. It does not translate the app or mirror the whole page. `large` doubles the selected computed font size, independently of browser zoom. `spacing` applies 1.5 line height, 0.12em letter spacing and 0.16em word spacing to selected elements. It omits paragraph margins. See [W3C text spacing guidance](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) for a complete accessibility review.

## Use the engine directly

In a browser module served from the repository root, no package build is needed.

```js
import { createCrashText } from './src/engine.mjs';

const session = createCrashText(document);
try {
  const result = session.run({ selector: '.title', scenario: 'email' });
  const trial = session.repair();
  console.log(result.stressed, trial.css, trial.after);
} finally {
  session.reset();
}
```

For a Playwright page, see the [test example](README.md#playwright). `testPage` also accepts an async `onStage(stage, result)` callback. It runs for `stressed` and, when a patch was accepted, `repaired`. Use it to capture the state. Avoid mutating the page from the callback. The wrapper checks the text and measurements again and restores the session even if a callback fails.
