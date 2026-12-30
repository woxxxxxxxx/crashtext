import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser } from './browser.mjs';

let browser, server, url;
const offline = pathToFileURL(resolve('docs/index.html')).href;
before(async () => {
  const source = await readFile('docs/index.html');
  server = createServer((_,res) => {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(source);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await openBrowser();
});
after(async () => { await browser?.close(); server?.close(); });

async function visit(t,location=url,width=1280) {
  const page = await browser.newPage({locale:'en-US', viewport:{width,height:940}});
  const exceptions = [];
  page.on('pageerror', e => exceptions.push(e.message));
  page.setDefaultTimeout(15000);
  t.after(async () => { await page.close(); assert.deepEqual(exceptions,[]); });
  await page.goto(location);
  await page.locator('body[data-ready]').waitFor({state:'attached'});
  return page;
}

test('all four live examples find and clear an issue at the default width', async t => {
  const page = await visit(t);
  for (const [name, sel] of [['ticket','.passenger'],['checkout','.payment'],['file','.owner'],['payout','.balance']]) {
    await page.locator('[data-example=' + name + ']').click();
    assert.equal(await page.locator('#left.bad').count(),0);
    assert.equal(await page.locator('#right.bad').count(),1);
    const original = await page.frameLocator('#frame0').locator(sel).innerText();
    const stressed = await page.frameLocator('#frame1').locator(sel).innerText();
    assert.notEqual(original,stressed);
    await page.click('#repair');
    assert.equal(await page.locator('#right.ok').count(),1);
    assert.ok((await page.locator('#css').innerText()).includes(sel));
    assert.equal(await page.frameLocator('#frame1').locator(sel).innerText(),stressed);
    await page.click('#undo');
    assert.equal(await page.frameLocator('#frame0').locator(sel).innerText(),original);
  }
});

test('batch results replay before a fix and the JSON export omits the original strings', async t => {
  const page = await visit(t);
  await page.click('#repair');
  await page.click('#scan');
  assert.equal(await page.locator('#matrix button').count(),12);
  assert.equal(await page.locator('#right.ok').count(),1);
  const download = page.waitForEvent('download');
  await page.click('#export');
  const path = await (await download).path();
  const text = await readFile(path,'utf8');
  const { runs, trialCSS } = JSON.parse(text);
  assert.equal(runs.length,12);
  assert.match(trialCSS,/white-space/);
  assert.equal(runs.find(r => r.scenario === 'name').trial.stressed.findings.length,0);
  assert.ok(runs.find(r => r.scenario === 'id').trial.stressed.findings.length > 0);
  assert.equal(runs.filter(r => r.regression).length,0);
  assert.ok(runs.every(r => r.trial));
  assert.doesNotMatch(text,/Morgan|Villaseñor/);
  await page.click('[data-case=email]');
  assert.equal(await page.locator('#scenario').inputValue(),'email');
  assert.equal(await page.locator('#right.bad').count(),1);
  await page.locator('#width').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#pixels').textContent === '361 px');
  assert.equal(await page.locator('#matrix').isHidden(),true);
});

test('a shared built-in case restores selection, width and trial in Chinese', async t => {
  const page = await visit(t,url + '?lang=zh&case=email&example=file&w=330&fix=1');
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  assert.equal(await page.locator('#scenario').inputValue(),'email');
  assert.equal(await page.locator('#width').inputValue(),'330');
  assert.ok(await page.locator('#right.ok').isVisible());
  await page.click('#lang');
  assert.match(await page.locator('#headline').innerText(),/Find the text/);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.click('#share');
  const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(link.searchParams.get('example'),'file');
  assert.equal(link.searchParams.get('lang'),'en');
  assert.equal(link.searchParams.get('fix'),'1');
  await page.click('#copy-css');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()),/overflow-wrap/);
  await page.locator('#custom').fill('sensitive-example-only'.repeat(5));
  assert.equal(await page.locator('#share').isHidden(),true);
  await page.click('#prompt');
  assert.doesNotMatch(await page.evaluate(() => navigator.clipboard.readText()),/sensitive-example-only/);
});

test('import keeps failed input, supports a retry and excludes active content',async t => {
  const page = await visit(t);
  const requests = [];
  page.on('request',r => {if(/^https?:/.test(r.url())) requests.push(r.url());});
  await page.click('#import');
  const source = `<style>.test{width:80px;white-space:nowrap;overflow:hidden}</style>
    <script>document.title='unexpected'<\/script><img src="https://example.invalid/pixel">
    <div class="test" onclick="alert(1)">Example Person</div>
    <iframe src="https://example.invalid/"></iframe><form action="https://example.invalid/send"></form>`;
  await page.fill('#markup',source);
  await page.fill('#target','.missing');
  await page.click('#use');
  assert.ok(await page.locator('#html-error').innerText());
  assert.equal(await page.locator('#markup').inputValue(),source);
  await page.fill('#target','.test');
  await page.click('#use');
  assert.equal(await page.locator('#share').isHidden(),true);
  const preview = page.frameLocator('#frame1');
  assert.equal(await preview.locator('script,iframe,img,[onclick],form').count(),0);
  assert.equal(await page.locator('#right.bad').count(),1);
  await page.click('#repair');
  assert.equal(await page.locator('#right.ok').count(),1);
  assert.deepEqual(requests,[]);
  assert.equal(await page.locator('#frame1').getAttribute('sandbox'),'allow-same-origin');
});

test('file URL works offline on mobile and narrow layouts stay inside the viewport',async t => {
  const page = await visit(t,offline,375);
  await page.context().setOffline(true);
  assert.equal(await page.locator('#share').isHidden(),true);
  await page.click('#show-left');
  assert.equal(await page.locator('#left').isVisible(),true);
  assert.equal(await page.locator('#right').isVisible(),false);
  await page.click('#show-right');
  await page.click('#repair');
  assert.equal(await page.locator('#right.ok').count(),1);
  await page.click('#scan');
  for (const width of [320,360,390,570,571,768,820,961,1024,1440]) {
    await page.setViewportSize({width,height:880});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow at ' + width);
  }
  await page.click('#lang');
  await page.selectOption('#scenario','arabic');
  assert.equal(await page.frameLocator('#frame1').locator('.passenger').getAttribute('dir'),'rtl');
});

test('blank custom input recovers and a pasted component can be tested without internet',async t => {
  const page = await visit(t,offline);
  await page.context().setOffline(true);
  await page.locator('#custom').fill('');
  assert.equal(await page.locator('#empty').isVisible(),true);
  await page.locator('#custom').fill('W'.repeat(30));
  assert.equal(await page.locator('#right.bad').count(),1);
  await page.click('#import');
  await page.click('#load-example');
  await page.click('#use');
  await page.click('#repair');
  assert.equal(await page.locator('#right.ok').count(),1);
  assert.match(await page.locator('#css').innerText(),/\.title/);
});

async function fileFrom(page, id) {
  const ready = page.waitForEvent('download');
  await page.click('#' + id);
  return readFile(await (await ready).path());
}

async function importSample(page, html) {
  await page.click('#import');
  await page.fill('#markup',html);
  await page.click('#use');
  await page.locator('#html-dialog').waitFor({state:'hidden'});
}

test('five widths use one patch, including the original width, and can be shared as a PNG or Markdown',async t => {
  const page = await visit(t,url + '?lang=en&w=377&private=secret');
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.click('#repair');
  await page.click('#scan-many');
  await page.waitForSelector('#matrix.multi table');
  assert.equal(await page.locator('#matrix button:enabled').count(),60);
  const exported = JSON.parse(await fileFrom(page,'export'));
  assert.deepEqual(exported.widths,[320,377,390,430,600]);
  assert.equal(exported.runs.length,60);
  assert.ok(exported.runs.every(run => run.trial));
  assert.equal(exported.trialCSS,await page.locator('#css').innerText());
  const png = await fileFrom(page,'save-card');
  assert.equal(png.subarray(1,4).toString('ascii'),'PNG');
  assert.equal(png.readUInt32BE(16),1920);
  assert.equal(png.readUInt32BE(20),1485);
  await page.click('#copy-md');
  const md = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(md,/320px \| 377px \| 390px \| 430px \| 600px/);
  assert.match(md,/case=name&w=377&lang=en&fix=1&scan=5/);
  assert.doesNotMatch(md,/secret|localhost|127\.0\.0\.1|\.passenger|Morgan|Fernanda/);
  await page.click('button[data-case="email"][data-width="430"]');
  assert.equal(await page.locator('#width').inputValue(),'430');
  assert.equal(await page.locator('#scenario').inputValue(),'email');
});

test('shared fix reruns all 60 cases and previews the same CSS on a different input',async t => {
  const page = await visit(t,url+'?example=ticket&case=name&fix=1&lang=en&scan=5');
  await page.waitForSelector('#find-css');
  const before = JSON.parse(await fileFrom(page,'export'));
  assert.ok(before.runs.some(run => run.trial.stressed.findings.length));
  await page.click('#find-css');
  await page.waitForSelector('#copy-shared');
  const solved = JSON.parse(await fileFrom(page,'export'));
  assert.equal(solved.shared,true);
  assert.equal(solved.runs.length,60);
  assert.equal(solved.runs.filter(run => run.regression).length,0);
  assert.ok(solved.runs.every(run => !run.trial.stressed.findings.some(f => !f.review) && run.trial.stressed.pageDelta <= 2));
  assert.match(solved.trialCSS,/white-space: normal/);
  assert.match(solved.trialCSS,/overflow-wrap: anywhere/);
  assert.doesNotMatch(solved.trialCSS,/font-size|hidden|ellipsis|text-wrap-mode/);
  await page.click('[data-case="large"][data-width="320"]');
  assert.equal(await page.locator('#css').innerText(),solved.trialCSS);
  assert.ok(await page.locator('#right.ok').isVisible());
  await page.click('#undo');
  assert.equal(await page.locator('#css').isVisible(),false);
  await page.click('[data-case="url"][data-width="600"]');
  assert.equal(await page.locator('#css').innerText(),solved.trialCSS);
  assert.equal(await page.locator('#width').inputValue(),'600');
  await page.click('[data-example="file"]');
  assert.equal(await page.locator('#matrix').isVisible(),false);
  assert.equal(await page.locator('#shared').isVisible(),false);
  assert.equal(await page.locator('#css').isVisible(),false);
  assert.equal(await page.locator('#width').inputValue(),'600');
  assert.equal(await page.locator('#scenario').inputValue(),'email');
  assert.equal(await page.frameLocator('#frame1').locator('.owner').isVisible(),true);
  assert.equal(await page.locator('#right.ok').isVisible(),true);
});

test('responsive hiding skips an entire width and summary exports omit all project identifiers',async t => {
  const page = await visit(t);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await importSample(page, `<style>
    .privateName {width:100px;white-space:nowrap;overflow:hidden}
    @media(max-width:330px) {.privateName{display:none}}
    </style><div class="privateName">Demo#123</div>`);
  await page.fill('#custom','custom-test-value'.repeat(5));
  await page.click('#repair');
  await page.click('#scan-many');
  await page.waitForSelector('#matrix.multi table');
  assert.equal(await page.locator('#matrix button:disabled').count(),12);
  assert.equal(await page.locator('#find-css').isVisible(),false);
  const {runs,skipped} = JSON.parse(await fileFrom(page,'export'));
  assert.equal(runs.length,48);
  assert.deepEqual(skipped,[320]);
  await page.click('#copy-md');
  const md = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(md,/48 tests/);
  assert.match(md,/Not tested 320px/);
  assert.doesNotMatch(md,/privateName|Demo#123|custom-test-value|white-space|Rerun|example=/);
  await page.click('#lang');
  assert.match(await page.locator('#tally').innerText(),/未测 320px/);
});

test('locked layout keeps failures visible when no shared trial improves them',async t => {
  const page = await visit(t,offline);
  await page.context().setOffline(true);
  await importSample(page,'<div style="width:90px;white-space:nowrap!important;overflow:hidden">A</div>');
  await page.click('#scan');
  await page.click('#find-css');
  await page.waitForFunction(() => document.getElementById('progress').hidden);
  assert.match(await page.locator('#shared-title').innerText(),/No better/);
  assert.equal(await page.locator('#copy-shared').isVisible(),false);
  assert.ok(await page.locator('#matrix .bad').count() > 0);
  assert.equal(await page.locator('#save-card').isVisible(),true);
});

test('a partial shared fix leaves unresolved combinations red',async t => {
  const page = await visit(t,offline);
  await importSample(page,`<style>
    .title {display:block;width:150px;line-height:20px;height:20px;white-space:nowrap;overflow:hidden}
    @media(max-width:330px) {.title{white-space:nowrap!important}}
  </style><div class="title">A</div>`);
  await page.click('#scan-many');
  await page.click('#find-css');
  await page.waitForSelector('#copy-shared');
  assert.ok(await page.locator('#matrix .bad[data-width="320"]').count() > 0);
  assert.ok(await page.locator('#matrix .fixed[data-width="390"]').count() > 0);
  const result = JSON.parse(await fileFrom(page,'export'));
  assert.ok(result.runs.every(run => !run.regression));
});

test('switching inputs cancels an in-progress multi-width scan without leaving stale results',async t => {
  const page = await visit(t,url,360);
  await page.evaluate(() => {
    document.getElementById('scan-many').click();
    document.querySelector('[data-example=checkout]').click();
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('#progress').isVisible(),false);
  assert.equal(await page.locator('#matrix').isVisible(),false);
  assert.equal(await page.locator('#scan-many').isDisabled(),false);
  assert.equal(await page.locator('#scenario').inputValue(),'german');
  await page.click('#scan-many');
  await page.waitForSelector('#matrix.multi table');
  for (const width of [320,375,430,600,740,768,1024]) {
    await page.setViewportSize({width,height:820});
    assert.equal(await page.locator('#matrix').evaluate(el=>el.scrollWidth <= el.clientWidth+1),true,'table overflow at '+width);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
  }
});

test('a shared-fix link restores the selected cell and reruns its source matrix',async t => {
  const page = await visit(t,url+'?lang=zh&example=ticket&w=360&case=name&scan=5&solve=1');
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.waitForSelector('#copy-shared');
  await page.click('[data-case="email"][data-width="390"]');
  await page.click('#share');
  const link = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(link.origin,'https://woxxxxxxxx.github.io');
  assert.equal(link.searchParams.get('scan'),'5');
  assert.equal(link.searchParams.get('solve'),'1');
  assert.equal(link.searchParams.get('view'),'email');
  assert.equal(link.searchParams.get('vw'),'390');
  await page.goto(url + link.search);
  await page.waitForFunction(() => document.getElementById('scenario').value === 'email');
  assert.equal(await page.locator('#width').inputValue(),'390');
  assert.equal(await page.locator('#matrix button').count(),60);
  assert.equal(await page.locator('#css').innerText(),await page.locator('#shared-css').innerText());
  assert.equal(await page.locator('#right.ok').isVisible(),true);
});
