# CrashText

**Find the text that breaks your UI.** Swap in long names, unbroken IDs, Arabic or 200% type. See which element overflows, try a CSS patch and measure the same layout again.

[**Open the playground ↗**](https://woxxxxxxxx.github.io/crashtext/?lang=en) · [Chrome extension](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext-extension.zip) · [Offline HTML](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext.html) · [简体中文](README.zh-CN.md)

[![CrashText replaces a name on a boarding pass, highlights clipping and tests a two-rule CSS patch. The file card and checkout use the same workflow.](media/demo.gif)](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=en)

**Try it in 20 seconds.** [Open the boarding pass](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=name&w=360&lang=en), click **Try CSS fix**, then **Test this CSS on all 12**. A name can wrap at a space. An email address might still get cut off.

![A real comparison at 360 CSS pixels. The same CSS reduced failing cases from nine to four. Email, ID, URL and enlarged text still need attention.](media/matrix.png)

In this Chromium run, two declarations fixed five of nine failing cases. Your font metrics may differ. Select any result to reproduce it, or [start with the long email](https://woxxxxxxxx.github.io/crashtext/?example=ticket&case=email&w=360&lang=en) and compare the CSS.

## Test your UI

| What you have | Start here |
| --- | --- |
| A snippet or static HTML file | [Paste HTML and CSS](https://woxxxxxxxx.github.io/crashtext/?lang=en) with **Test your HTML**. No account, API key or server. |
| An app already open in Chrome | [Download the extension](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext-extension.zip), unzip, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Click the toolbar icon → **Pick text** → click a label. **Esc** restores it. |
| Localhost, a fixture or CI | Run the [CLI](#command-line) against a trusted page. Get JSON, a standalone report and optional screenshots. |
| A Playwright test | [Use the existing page](#playwright) after your test signs in or opens a dialog. |
| A coding agent | [Install the skill](#coding-agents), or use **Copy for AI agent** in the playground. |

The playground runs in your browser, including [as a single offline file](https://github.com/woxxxxxxxx/crashtext/releases/latest/download/crashtext.html). Imported snippets use a restricted set of HTML and CSS. Scripts, navigation, images and remote dependencies are disabled. Use the extension or CLI for a running application.

## Command line

Use **Node.js 20+** with Chrome or Edge installed. No running app? Try the included ticket first.

```sh
npx -y github:woxxxxxxxx/crashtext#v1.0.0 --demo --widths 360 --scenarios name,email
```

Run a targeted check against your own component. Replace the URL and selector with yours.

```sh
npx -y github:woxxxxxxxx/crashtext#v1.0.0 http://localhost:3000 \
  --selector '.profile-name' --widths 320,390,768 \
  --scenarios all --out layout-results --check
```

Open `layout-results/index.html` or read `report.json`. Use a new output directory each time. Screenshots are opt-in via `--screenshots`. If you prefer a local checkout or need Chromium, see [installation and CLI reference](GUIDE.md).

- **Target precisely.** Use `--selector`, or add `data-crashtext` to a section. Without either, the first 60 eligible text elements are tested. Exclude a subtree with `data-crashtext-ignore`.
- **Catch regressions.** With `--check`, exit `1` means newly measured overflow or clipping **before** any CSS trial. Exit `2` means the run could not complete. Intentional truncation candidates are flagged for review.
- **Check the baseline.** Add `original` to an explicit list of scenarios to surface pre-existing issues directly. The 12 fixtures compare against the original layout at each width.

## Playwright

```sh
npm install -D github:woxxxxxxxx/crashtext#v1.0.0
```

```js
import { test, expect } from '@playwright/test';
import { testPage, hasFailure } from 'crashtext/playwright';

test('a long address fits on the account page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('http://localhost:3000/account');
  await page.locator('.account-email').waitFor();

  const result = await testPage(page, {
    selector: '.account-email', scenario: 'email', repair: false
  });
  expect(hasFailure(result), JSON.stringify(result.stressed)).toBe(false);
});
```

`testPage` restores the text and trial stylesheet on return. The [browser engine](src/engine.mjs) also works on its own without Playwright.

## Coding agents

```sh
npx skills add woxxxxxxxx/crashtext --skill crashtext
```

> Use CrashText to test the checkout label at 320, 390 and 768px with German, Arabic and 200% text. Reproduce any clipping, change the component CSS, then rerun with trials off. Show me the failures that remain.

The [skill](skills/crashtext/SKILL.md) teaches a coding agent how to reproduce the issue and check its fix. The measurement engine itself uses DOM geometry and CSS, with no model calls.

## What gets tested?

| Scenarios | Typical failure |
| --- | --- |
| `name` · `german` · `expand` | A single-line passenger name, a payment button or a label twice as long |
| `email` · `id` · `url` | An unbroken value pushes a flex sibling out of its row |
| `money` · `cjk` · `arabic` · `emoji` | Large prices, different line breaks, bidirectional text and emoji clusters |
| `large` · `spacing` | A fixed-height control loses a line at 200% font size or with added spacing |

You can also type a custom string. CrashText measures text ranges against their containers, checks page overflow, then tries reflow rules and removes unnecessary declarations. A trial must clear a finding without a new measured regression in the tested targets. It never proposes smaller type, hiding text or adding ellipses.

This is a focused layout check. It can miss occlusion, complex transforms, pseudo-elements, nested frames and shadow DOM. The RTL sample changes the target text and direction. Full localization, accessibility and visual design still need human review. [Read the measurement rules and limits](GUIDE.md#measurement).

## Privacy and contributions

Only test trusted pages. The CLI loads the page in a real browser. The extension temporarily changes the live DOM, which page scripts can observe. No telemetry is built in. Reports can contain selectors, and screenshots can include private data. Review them before sharing.

Have an example that fools the detector? [Send a small, anonymized fixture](CONTRIBUTING.md). A short HTML snippet with a browser, width and expected behavior is especially useful.

[MIT](LICENSE) · DM Sans and Space Grotesk are bundled under their [SIL Open Font Licenses](web/fonts).
