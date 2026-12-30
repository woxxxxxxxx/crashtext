// This script runs in the extension's isolated world after a toolbar click.
// The host page can observe DOM mutations. No navigation or network calls.
if (typeof globalThis.__crashTextClose === 'function') {
  globalThis.__crashTextClose();
  return;
}
const session = createCrashText(document);
const cn = /^zh/i.test(navigator.language);
const t = (en,zh) => cn ? zh : en;
const host = document.createElement('div');
host.setAttribute('data-crashtext-ignore','');
host.setAttribute('data-crashtext-panel','');
const shadow = host.attachShadow({mode:'open'});
const set = (key,value) => host.style.setProperty(key,value,'important');
const initial = { all:'initial', position:'fixed', top:'14px', right:'14px', 'z-index':'2147483647', display:'block' };
for (const [k,v] of Object.entries(initial)) set(k,v);
const floating = document.createElement('div');
floating.setAttribute('data-crashtext-ignore','');
floating.style.cssText = 'position:fixed!important;z-index:2147483646!important;pointer-events:none!important;box-sizing:border-box!important;border:2px solid #dc3c28!important;outline:1px solid white!important;border-radius:4px!important;';
let selected, selecting = false, current, onLeft = false;
const previousFocus = document.activeElement;

// Build the UI without inserting HTML strings from the inspected document.
const $ = id => shadow.getElementById(id);
function add(parent, tag, attrs = {}, text = '') {
  const node = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}
add(shadow, 'style', {}, panelCSS);
const panel = add(shadow,'main', { 'aria-label':'CrashText', lang:cn?'zh-CN':'en' });
const head = add(panel,'header');
add(head, 'img', { src:logoURI, width:27, height:27, alt:'' });
add(head,'strong',{},'CrashText');
add(head,'button',{id:'move',title:t('Switch side','切到另一侧')},'⇄');
add(head,'button',{id:'close',title:t('Close and restore','关闭并还原')},'×');
const row = add(panel,'section');
add(row,'button',{id:'pick'}, t('Pick text','选取文字'));
add(row,'input',{id:'scope', placeholder:t('CSS selector','CSS 选择器'), 'aria-label':t('CSS selector','CSS 选择器')});
const scenario = add(panel,'select',{id:'scenario', 'aria-label':t('Text scenario','测试场景')});
const cnNames = ['长姓名','德语按钮','长邮箱','不换行编号','大额价格','阿拉伯语 · RTL','中日韩文字','组合表情','长网址','双倍文案','200% 字号','加大字距','自定义文字','原文'];
session.cases.forEach((c,i) => scenario.add(new Option(t(c.label,cnNames[i]), c.id)));
const custom = add(panel,'textarea',{id:'text',maxlength:2000,placeholder:t('Test text','测试文字'),dir:'auto'});
custom.hidden = true;
const actions = add(panel,'section',{class:'row'});
add(actions,'button',{id:'start'}, t('Run test','开始测试'));
add(actions,'button',{id:'try'}, t('Try CSS fix','试用修复'));
add(panel,'p',{id:'message',role:'status'});
add(panel,'pre',{id:'code'});
const foot = add(panel,'footer');
add(foot,'button',{id:'reset'}, t('Restore','还原'));
add(foot,'button',{id:'copy'}, t('Copy report','复制报告'));
add(panel,'small',{},t('Temporary changes · Esc to close & restore','临时更改 · 按 Esc 关闭并还原'));
document.documentElement.append(host);

function message(text, state = '') {
  $('message').dataset.state = state;
  $('message').textContent = text;
}
function outline(el, color) {
  if (!el?.isConnected) return floating.remove();
  const r = el.getBoundingClientRect();
  for (const [key,v] of Object.entries({left:r.left-2,top:r.top-2,width:r.width+4,height:r.height+4})) {
    floating.style.setProperty(key,v+'px','important');
  }
  floating.style.setProperty('border-color', color,'important');
  if (!floating.isConnected) document.documentElement.append(floating);
}
function refreshOutline() {
  if (!selecting && selected) outline(selected,current?.repair?.cleared ? '#11956c' : '#da3626');
}
function reset() {
  session.reset();
  current = null;
  selected = null;
  floating.remove();
  $('try').hidden = true;
  $('code').hidden = true;
  $('code').textContent = '';
  $('copy').disabled = true;
  $('reset').disabled = true;
  $('copy').textContent = t('Copy report','复制报告');
  message(t('Pick an element or set a selector. Blank tests up to 30 visible text elements.', '点选文字或输入选择器。留空时最多测试 30 个可见文本元素。'));
}
function stopPick() {
  selecting = false;
  window.removeEventListener('pointermove',move,true);
  window.removeEventListener('click',pick,true);
  floating.remove();
  $('pick').textContent = t('Pick text','选取文字');
}
function move(e) {
  if (e.composedPath().includes(host)) return floating.remove();
  outline(e.target, '#3659eb');
}
function pick(e) {
  if (e.composedPath().includes(host)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const sel = session.selectorFor(e.target);
  stopPick();
  if (!sel) { message(t('Try another element.','请另选一个元素。'),'error'); return; }
  $('scope').value = sel;
  run();
}
function togglePick() {
  if (selecting) { stopPick(); reset(); return; }
  reset();
  selecting = true;
  $('pick').textContent = t('Cancel','取消选取');
  message(t('Click text in the page. Esc cancels.','点击页面里的文字，按 Esc 取消。'));
  window.addEventListener('pointermove',move,true);
  window.addEventListener('click',pick,true);
}
function run() {
  stopPick();
  reset();
  try {
    current = session.run({ scenario:scenario.value, text:custom.value, selector:$('scope').value, limit:30 });
    const s = current.stressed;
    const hit = s.findings.find(f => !f.review);
    const count = s.findings.length;
    const extra = current.limited ? t(' (limited)','（部分覆盖）') : '';
    const msg = t(`${count} findings / ${current.tested} targets`,`测了 ${current.tested} 处，发现 ${count} 个问题`) + extra;
    const delta = s.pageDelta > 2 ? t(' · Page +' + s.pageDelta + 'px',' · 页面 +' + s.pageDelta + 'px') : '';
    const desc = hit ? ' · ' + hit.kind + ' ' + hit.px + 'px · ' + hit.selector
      : count ? t(' · Review truncation',' · 请复核省略意图') : '';
    message(msg + delta + desc, hit || delta ? 'error' : count ? '' : 'ok');
    $('try').hidden = !hit;
    $('copy').disabled = false;
    $('reset').disabled = false;
    if (hit) { selected = document.querySelector(hit.selector); refreshOutline(); }
  } catch (err) {
    reset();
    message(t(err.message,'请检查选择器、可见文字和自定义输入，并在页面稳定后重试。'),'error');
  }
}
function trial() {
  if (!current) return;
  try {
    const fix = session.repair();
    $('try').hidden = true;
    if (!fix.css) { message(t('No measured fix. Review the layout manually.','未测得能解决问题的 CSS，请手动检查。')); return; }
    $('code').hidden = false;
    $('code').textContent = fix.css;
    $('copy').textContent = t('Copy CSS','复制 CSS');
    const left = fix.after.findings.length;
    message(t(`Cleared ${fix.cleared} · ${left} remaining · Check the layout.`,`解决 ${fix.cleared} 处，还剩 ${left} 处。请检查排版。`), left || fix.after.pageDelta > 2 ? '' : 'ok');
    const hit = fix.after.findings.find(f => !f.review);
    if (hit) selected = document.querySelector(hit.selector);
    if (selected) outline(selected,hit?'#da3626':'#11956c');
  } catch {
    reset();
    message(t('The page changed. Test again.','页面已变化，请重新测试。'),'error');
  }
}
async function copyReport() {
  if (!current) return;
  const text = current.repair?.css || JSON.stringify(current,null,2);
  try {
    await navigator.clipboard.writeText(text);
    message(t('Copied.','已复制。'),'ok');
  } catch {
    $('code').textContent = text;
    $('code').hidden = false;
    const r = document.createRange();
    r.selectNodeContents($('code'));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    message(t('Select and copy the text below.','请手动复制下方文字。'));
  }
}
function key(e) {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (selecting) { stopPick(); reset(); }
  else closePanel();
}
function closePanel() {
  stopPick();
  reset();
  window.removeEventListener('keydown',key,true);
  window.removeEventListener('scroll',refreshOutline,true);
  window.removeEventListener('resize',refreshOutline);
  window.removeEventListener('pagehide',closePanel);
  host.remove();
  delete globalThis.__crashTextClose;
  if (previousFocus?.isConnected) previousFocus.focus?.({preventScroll:true});
}
$('move').onclick = () => { onLeft = !onLeft; set('right',onLeft?'auto':'14px');set('left',onLeft?'14px':'auto'); };
$('close').onclick = closePanel;
$('pick').onclick = togglePick;
$('scope').oninput = () => { stopPick(); reset(); };
$('start').onclick = run;
$('try').onclick = trial;
$('copy').onclick = copyReport;
$('reset').onclick = reset;
custom.oninput = reset;
scenario.onchange = () => {
  stopPick();
  reset();
  custom.hidden = scenario.value !== 'custom';
  if (!custom.hidden) custom.focus();
  else if ($('scope').value) run();
};
window.addEventListener('keydown',key,true);
window.addEventListener('scroll',refreshOutline,true);
window.addEventListener('resize',refreshOutline);
window.addEventListener('pagehide',closePanel);
globalThis.__crashTextClose = closePanel;
reset();
$('pick').focus({preventScroll:true});
