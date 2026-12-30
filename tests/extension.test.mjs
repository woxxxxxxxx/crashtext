import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

test('Chrome toolbar → pick → stress → try CSS → restore → close', { timeout: 150000 }, async t => {
  try { await access(chromium.executablePath()); }
  catch {
    if (process.env.CI) throw new Error('Install Chromium to test the extension');
    return t.skip('Run npx playwright-core install chromium to test the unpacked extension.');
  }
  const sample = await readFile('examples/ticket.html');
  const server = createServer((_,res) => {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(sample);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => server.close());
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, args:['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions'], viewport:{ width:1080, height:670 },
  });
  t.after(() => context.close());
  const page = context.pages()[0];
  page.setDefaultTimeout(15000);
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked',{path:resolve('build/extension')});
  // A fresh Chromium profile can finish installing before the MV3 worker
  // registers its toolbar listener. Trigger a real click only when it is ready.
  const isOurWorker = worker => worker.url() === 'chrome-extension://' + id + '/worker.js';
  const worker = context.serviceWorkers().find(isOurWorker) ||
    await context.waitForEvent('serviceworker', { predicate:isOurWorker, timeout:30000 });
  assert.equal(await worker.evaluate(() => chrome.action.onClicked.hasListeners()),true);
  const { targetInfos } = await cdp.send('Target.getTargets', {filter:[{type:'tab'}]});
  assert.equal(targetInfos.length,1);
  const { targetId } = targetInfos[0];
  const toggle = () => cdp.send('Extensions.triggerAction',{id,targetId});
  await page.goto('http://127.0.0.1:' + server.address().port);
  const content = page.locator('.passenger');
  const original = await content.innerText();
  const panel = page.locator('[data-crashtext-panel]');
  await toggle();
  await panel.locator('#pick').click();
  await content.click();
  assert.equal(await panel.locator('#scope').inputValue(),'.passenger');
  assert.notEqual(await content.innerText(),original);
  assert.equal(await panel.locator('#message').getAttribute('data-state'),'error');
  await panel.locator('#try').click();
  assert.match(await panel.locator('#code').innerText(),/white-space: normal/);
  assert.equal(await content.evaluate(el => el.scrollWidth <= el.clientWidth),true);
  await panel.locator('#reset').click();
  assert.equal(await content.innerText(),original);
  assert.equal(await page.locator('[data-crashtext-fix]').count(),0);
  await panel.locator('#scenario').selectOption('arabic');
  assert.equal(await content.getAttribute('dir'),'rtl');
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'detached'});
  assert.equal(await content.getAttribute('dir'),null);
  assert.equal(await content.innerText(),original);
  await toggle();
  await panel.waitFor();
  await toggle();
  await panel.waitFor({state:'detached'});
});
