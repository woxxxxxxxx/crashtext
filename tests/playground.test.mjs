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
