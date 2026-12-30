import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.mjs';
import { createCrashText } from '../src/engine.mjs';
import { hasFailure, testPage } from '../src/playwright.mjs';
import { asHTML } from '../src/report.mjs';

let browser, page;
before(async () => {
  browser = await openBrowser();
  page = await browser.newPage({ viewport:{width:360,height:550} });
});
after(async () => browser?.close());

const card = (css,body='Jo') => `<!doctype html><style>
  body{font:16px/20px Arial,sans-serif}
  .title{width:130px;${css}}
  </style><div class="title">${body}</div>`;

test('clipped text → reflow → copyable CSS → original DOM restored', async () => {
  await page.setContent(card('height:20px;white-space:nowrap;overflow:hidden'));
  const start = await page.content();
  const result = await testPage(page,{scenario:'email'});
  assert.equal(result.baseline.findings.length,0);
  assert.equal(result.stressed.findings[0].kind,'clip-x');
  assert.ok(result.stressed.findings[0].px > 80);
  assert.equal(result.repair.cleared,1);
  assert.match(result.repair.css,/overflow-wrap: anywhere/);
  assert.doesNotMatch(result.repair.css,/hidden|ellipsis|font-size|clip/);
  assert.equal(result.repair.after.findings.length,0);
  assert.equal(await page.content(),start);
  assert.equal(hasFailure(result),true,'trial must not turn a failing check green');
  await page.addStyleTag({content:result.repair.css});
  const replay = await testPage(page,{scenario:'email'});
  assert.equal(hasFailure(replay),false);
  assert.equal(replay.baseline.findings.length,0);
});

test('the ancestor that clips wrapped lines is identified', async () => {
  await page.setContent('<style>.frame{width:110px;height:24px;overflow:hidden}</style><div class="frame"><span class="name">Jo</span></div>');
  const r = await testPage(page);
  assert.equal(r.stressed.findings[0].boundary,'.frame');
  assert.equal(r.stressed.findings[0].kind,'clip-y');
  assert.equal(r.repair.after.findings.length,0);
  assert.match(r.repair.css,/\.frame/);
});

test('flex child pushes a sibling off the row', async () => {
  await page.setContent('<style>.row{display:flex;width:180px}aside{flex:none;width:100px}</style><div class="row"><div class="name">Jo</div><aside>4A</aside></div>');
  const result = await testPage(page,{selector:'.name',scenario:'german'});
  assert.ok(hasFailure(result));
  assert.equal(result.stressed.findings[0].boundary,'.row');
  assert.ok(result.repair.cleared);
});

test('an intentional ellipsis and a line clamp are review-only', async () => {
  for (const [kind,css] of [
    ['ellipsis','overflow:hidden;white-space:nowrap;text-overflow:ellipsis'],
    ['clamp','overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical'],
  ]) {
    await page.setContent(card(css));
    const r = await testPage(page);
    assert.equal(r.stressed.findings[0].kind,kind);
    assert.equal(r.stressed.findings[0].review,true);
    assert.equal(hasFailure(r),false);
    assert.equal(r.repair,undefined);
  }
});

test('horizontal scrollers and naturally wrapping text are left alone', async () => {
  for (const css of ['overflow-x:auto;white-space:nowrap','overflow-wrap:anywhere']) {
    await page.setContent(card(css));
    assert.equal(hasFailure(await testPage(page,{scenario:'id'})),false);
  }
});

test('short line boxes with natural glyph overhang do not get a vertical spill', async () => {
  await page.setContent(card('font:700 44px/1 Arial;width:300px;','Aa'));
  assert.deepEqual((await testPage(page,{scenario:'original'})).stressed.findings,[]);
});

test('existing clipping is reported separately and original mode can gate it', async () => {
  await page.setContent(card('height:20px;overflow:hidden;white-space:nowrap','W'.repeat(65)));
  const shorter = await testPage(page,{scenario:'name'});
  assert.equal(shorter.baseline.findings.length,1);
  assert.equal(shorter.stressed.findings.length,0);
  const original = await testPage(page,{scenario:'original'});
  assert.ok(hasFailure(original));
});

test('inline styles have precedence and a failed trial never hides the finding', async () => {
  await page.setContent('<div class="test" style="width:95px;white-space:nowrap;overflow:hidden">Jo</div>');
  const r = await testPage(page);
  assert.equal(r.repair.cleared,1);
  assert.match(r.repair.css,/normal !important/);
  await page.setContent('<div style="width:95px;white-space:nowrap!important;overflow:hidden">Jo</div>');
  const nope = await testPage(page);
  assert.equal(nope.repair.css,'');
  assert.equal(nope.repair.after.findings.length,1);
});

test('all presets including spacing and large type restore attributes and input state', async () => {
  await page.setContent(`<div lang="fr" dir="ltr" data-crashtext id="label" style="font-size:17px">Personne</div>
    <p id="outside">Outside</p><input value="do-not-read"><button id="go">Go</button>`);
  const html = await page.content();
  const presets = createCrashText(null).cases.filter(c => !['custom','original'].includes(c.id));
  assert.equal(presets.length,12);
  for (const {id} of presets) {
    const r = await testPage(page,{
      scenario:id,
      onStage: async stage => {
        if (stage !== 'stressed') return;
        assert.equal(await page.locator('#outside').innerText(),'Outside');
        if (id === 'arabic') assert.equal(await page.locator('#label').getAttribute('dir'),'rtl');
        if (id === 'large') assert.equal(await page.locator('#label').evaluate(el => getComputedStyle(el).fontSize),'34px');
      },
    });
    assert.equal(r.tested,1);
    assert.equal(await page.content(),html);
    assert.doesNotMatch(JSON.stringify(r),/Personne|do-not-read/);
  }
});

test('never edit inputs, ignored regions, hidden nodes or contenteditable text', async () => {
  await page.setContent(`<div data-crashtext-ignore>skip <p>nested</p></div>
  <input value="something"><textarea>literal</textarea><div contenteditable>edit</div>
  <h2 style="display:none">hidden</h2><button>Test me</button>`);
  assert.equal((await testPage(page)).tested,1);
});

test('limit is explicit and selectors stay unique without usable classes or IDs', async () => {
  await page.setContent('<div>' + '<p class="repeated" style="width:88px;white-space:nowrap">ok</p>'.repeat(5) + '</div>');
  const r = await testPage(page,{selector:'.repeated',limit:3});
  assert.equal(r.tested,3);
  assert.equal(r.limited,true);
  const paths = r.stressed.findings.map(f => f.selector);
  assert.equal(new Set(paths).size,3);
  for (const sel of paths) assert.equal(await page.locator(sel).count(),1);
});

test('invalid scopes and empty input fail explicitly without changing the page', async () => {
  await page.setContent('<span>Initial</span>');
  const original = await page.content();
  for (const bad of [{selector:'['},{selector:'.no'},{scenario:'unknown'},{limit:301},{scenario:'custom',text:' '}]) {
    await assert.rejects(testPage(page,bad));
    assert.equal(await page.content(),original);
  }
});

test('a live app update is detected and reset will not overwrite newer content', async () => {
  await page.setContent(card('white-space:nowrap;overflow:hidden;'));
  await assert.rejects(testPage(page,{onStage: () => page.locator('.title').evaluate(el => {
    el.firstChild.data = 'Fresh data';
  })}),/changed/);
  assert.equal(await page.locator('.title').innerText(),'Fresh data');
});

test('reports escape selectors and omit custom text and source text', async () => {
  await page.setContent(card('white-space:nowrap;overflow:hidden','Example'));
  const input = '<b>fixture-only</b>'.repeat(3);
  const r = await testPage(page,{scenario:'custom',text:input});
  assert.doesNotMatch(JSON.stringify(r),/fixture-only|Example/);
  r.stressed.findings[0].selector='<img src="invalid">';
  const html = asHTML([r]);
  assert.doesNotMatch(html,/<img src="invalid">/);
  assert.match(html,/&lt;img/);
});

test('a remaining vertical clip is not new when CSS clears the wider horizontal clip', async () => {
  await page.setContent(card('font:32px/18px Arial;width:50px;height:18px;overflow:hidden;white-space:nowrap','Long Name'));
  const both = await testPage(page, {scenario:'original',repair:false});
  const before = both.stressed.findings[0];
  assert.ok(before.extents['clip-x'] > before.extents['clip-y']);
  assert.ok(before.extents['clip-y'] > 2);
  await page.addStyleTag({content:'.title{width:320px}'});
  const after = (await testPage(page,{scenario:'original',repair:false})).stressed.findings[0];
  const engine = createCrashText(null);
  assert.equal(after.kind,'clip-y');
  assert.equal(engine.worsens(before,after),false);
  assert.equal(engine.worsens(after,before),true);
  assert.equal(engine.worsens(before,{...after,px:after.px+3}),true);
});

test('when enlarged text is clipped vertically, a trial can grow its line box without shrinking the type',async () => {
  await page.setContent(card('height:20px;overflow:hidden;white-space:nowrap'));
  const result = await testPage(page,{scenario:'large'});
  assert.ok(hasFailure(result));
  assert.equal(result.repair.after.findings.length,0);
  assert.match(result.repair.css,/line-height: normal/);
  assert.doesNotMatch(result.repair.css,/font-size|overflow: hidden/);
});
