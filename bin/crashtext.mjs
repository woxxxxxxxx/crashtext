#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { realpath, mkdir, writeFile, access } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createCrashText } from '../src/engine.mjs';
import { testPage, hasFailure } from '../src/playwright.mjs';
import { asHTML, asText, summary } from '../src/report.mjs';

const packs = createCrashText(null).cases.map(c => c.id);
const boolean = { type: 'boolean' };
const string = { type: 'string' };
const usage = `CrashText · stress-test a page with real-world text

  crashtext --demo
  crashtext ./card.html --selector .title --widths 320,414
  crashtext http://localhost:3000 --scenarios name,email --out results --check

  --selector CSS       Visible text within matching elements. Defaults to
                       [data-crashtext] elements if present, otherwise body.
  --scenarios LIST     Comma-separated IDs, or all (excludes custom and original)
                       Default: name,german,email,arabic,large
                       Available: ${packs.join(', ')}
  --text STRING        Local custom text. Selects custom if --scenarios is omitted.
  --widths LIST        CSS pixel widths, 240–3840 (default 360,768,1280)
  --height N           CSS pixel height, 240–3840 (default 850)
  --limit N            Max text targets per run, 1–300 (default 60)
  --wait N             Extra milliseconds after load, 0–30000
  --browser NAME       chrome, msedge or chromium (default auto)
  --no-repair          Skip temporary CSS trials
  --json               Print machine-readable results
  --out DIRECTORY      Write report.json and index.html to a new directory
  --screenshots        Include local viewport images (requires --out)
  --check              Exit 1 on new overflow or clipping before repairs
  --demo               Use the bundled boarding pass
  --help               Show this guide

Use trusted pages only. A real browser runs the page, including its scripts.
Reports contain CSS selectors. Screenshots may contain personal data.`;

function integer(raw, min, max, name) {
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
    throw new Error('Expected ' + name + ' between ' + min + ' and ' + max + '.');
  }
  return Number(raw);
}
function split(text) { return [...new Set(text.split(',').map(x => x.trim()))]; }

async function inputURL(input) {
  if (/^https?:\/\//i.test(input)) {
    const u = new URL(input);
    if (u.username || u.password) throw new Error('Use a URL without embedded credentials.');
    return u.href;
  }
  const path = input.startsWith('file:') ? fileURLToPath(input) : resolve(input);
  if (!['.html','.htm'].includes(extname(path).toLowerCase())) {
    throw new Error('Provide an HTML file or an http(s) URL.');
  }
  return pathToFileURL(await realpath(path)).href;
}

async function launch(preference) {
  const allowed = ['chrome', 'msedge', 'chromium'];
  if (preference && !allowed.includes(preference)) throw new Error('Invalid --browser.');
  for (const channel of preference ? [preference] : allowed) {
    try { return await chromium.launch({ channel, headless: true, timeout: 45000 }); }
    catch { /* Try the next installed channel. */ }
  }
  throw new Error('Cannot launch a browser. Install Chrome or Edge, or run npx playwright-core@1.66.1 install chromium.');
}

async function main() {
  const { values: v, positionals } = parseArgs({ allowPositionals: true, options: {
    demo: boolean, help: { ...boolean, short: 'h' }, selector: string, scenarios: string,
    widths: string, height: string, limit: string, wait: string, browser: string,
    'no-repair': boolean, text: string, json: boolean, out: string,
    screenshots: boolean, check: boolean,
  } });
  if (v.help || (!v.demo && !positionals.length)) { console.log(usage); return v.help ? 0 : 2; }
  if (positionals.length !== (v.demo ? 0 : 1)) throw new Error('Choose one URL, HTML file or --demo.');
  if (v.screenshots && !v.out) throw new Error('--screenshots requires --out.');
  if (v.selector !== undefined && !v.selector.trim()) throw new Error('Provide a non-empty --selector.');
  const input = v.demo ? new URL('../examples/ticket.html', import.meta.url).href : positionals[0];
  const url = await inputURL(input);
  const widths = [...new Set(split(v.widths ?? '360,768,1280').map(w => integer(w, 240, 3840, 'width')))];
  const height = integer(v.height ?? '850', 240, 3840, 'height');
  const limit = integer(v.limit ?? '60', 1, 300, 'limit');
  const wait = integer(v.wait ?? '0', 0, 30000, 'wait');
  const scenarios = v.scenarios === 'all' ? packs.filter(s => !['custom','original'].includes(s))
    : split(v.scenarios ?? (v.text !== undefined ? 'custom' : 'name,german,email,arabic,large'));
  if (scenarios.some(s => !packs.includes(s))) throw new Error('Unknown scenario. Try --help.');
  if (scenarios.includes('custom') && (!v.text?.trim() || v.text.length > 2000)) {
    throw new Error('Custom mode requires --text of 1–2000 characters.');
  }
  if (v.text !== undefined && !scenarios.includes('custom')) throw new Error('Include custom in --scenarios when using --text.');
  if (widths.length > 32) throw new Error('Provide at most 32 widths per run.');
  if (v.out !== undefined && !v.out.trim()) throw new Error('Provide a new output directory.');
  if (v.out) {
    const exists = await access(v.out).then(() => true, () => false);
    if (exists) throw new Error('Output directory exists. Choose a new --out path to preserve previous reports.');
  }

  const browser = await launch(v.browser);
  const runs = [];
  try {
    if (v.out) await mkdir(v.out, { recursive: true });
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height }, reducedMotion: 'reduce', acceptDownloads: false,
      });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
        if (response && !response.ok()) throw new Error('The page responded with HTTP ' + response.status() + '.');
        if (v.selector) {
          try { await page.waitForSelector('css=' + v.selector, { state: 'attached', timeout: 5000 }); }
          catch { throw new Error('No element matches this CSS selector.'); }
        }
        if (wait) await page.waitForTimeout(wait);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        for (const scenario of scenarios) {
          const images = {};
          const onStage = v.screenshots ? async stage => {
            const filename = `${width}-${scenario}-${stage}.png`;
            const bytes = await page.screenshot({ scale: 'css', timeout: 15000 });
            await writeFile(join(v.out, filename), bytes, { flag: 'wx' });
            images[stage] = filename;
          } : undefined;
          const report = await testPage(page, { scenario, text: v.text, selector: v.selector, limit,
            repair: !v['no-repair'], onStage });
          if (v.screenshots) report.images = images;
          runs.push(report);
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  const json = JSON.stringify({ schema: 1, height, summary: summary(runs), runs }, null, 2);
  if (v.out) {
    await writeFile(join(v.out, 'report.json'), json + '\n', { flag: 'wx' });
    await writeFile(join(v.out, 'index.html'), asHTML(runs), { flag: 'wx' });
    console.error('Saved ' + join(v.out, 'index.html'));
  }
  console.log(v.json ? json : asText(runs));
  return v.check && runs.some(hasFailure) ? 1 : 0;
}

try { process.exitCode = await main(); }
catch (error) {
  const message = String(error.message).split('\n')[0].replace(/https?:\/\/\S+/g, '[url]');
  console.error('CrashText · ' + message);
  process.exitCode = 2;
}
