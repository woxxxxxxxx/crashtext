function openImport() {
  by('html-error').textContent = '';
  by('html-dialog').showModal();
  by('markup').focus();
}

function tryImport() {
  const source = by('markup').value;
  const selector = by('target').value.trim();
  const error = msg => { by('html-error').textContent = msg; };
  if (!source.trim()) return error(t('badHTML'));
  if (source.length > 300000) return error(t('tooBig'));
  const prev = { ...state };
  state.source = source;
  state.selector = selector;
  state.example = 'source';
  if (state.scenario === 'custom' && !state.custom.trim()) state.scenario = 'name';
  try {
    const ctx = contexts[0];
    populate(ctx);
    ctx.session.run(options(state.scenario));
  } catch (err) {
    Object.assign(state,prev);
    render();
    return error(err.message === t('tooBig') ? err.message : t('badTarget'));
  }
  samples();
  by('html-dialog').close();
  render({ clear:true });
  by('bench').scrollIntoView({block:'start'});
}

function install(id) {
  tool = id;
  for (const button of by('install-nav').children) setPressed(button, button.dataset.tool === id);
  const command = id === 'cli'
    ? 'npx -y github:woxxxxxxxx/crashtext#v1.1.0 http://localhost:3000 --widths 360,768'
    : id === 'skill' ? 'npx skills add woxxxxxxxx/crashtext --skill crashtext' : '';
  show('command', !!command);
  show('download', !command);
  by('command').querySelector('code').textContent = command;
  by('instructions').textContent = t({cli:'docsCLI',ext:'docsEXT',offline:'docsOffline',skill:'docsSkill'}[id]);
  by('download').href = release + (id === 'ext' ? 'crashtext-extension.zip' : 'crashtext.html');
  by('download').querySelector('span').textContent = t(id === 'ext' ? 'downloadExt' : 'downloadOffline');
}

function translate() {
  document.documentElement.lang = cn ? 'zh-CN' : 'en';
  document.title = local('CrashText — Find the text that breaks your UI','CrashText — 找出让界面挤不下的文字');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  by('headline').innerHTML = t('headline');
  by('lang').querySelector('span').textContent = cn ? 'EN' : '中文';
  setLabel(by('lang'), cn ? 'Switch to English' : '切换到中文');
  for (const [id,key] of Object.entries({reset:'reset',close:'close','copy-command':'copyCommand','copy-close':'close',
    share:'share',prev:'previous',next:'next',scenario:'case',custom:'value'})) setLabel(by(id),t(key));
  by('docs').href = repo + (cn ? '/blob/main/README.zh-CN.md' : '#readme');
  by('scenario').replaceChildren(...catalog.map(c => new Option(t(c.id), c.id)));
  samples();
  install(tool);
  displayBatch();
  render();
}

async function init() {
  for (const el of document.querySelectorAll('[data-t]')) en[el.dataset.t] = el.textContent;
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  for (const c of catalog) en[c.id] = c.label;
  const [left,right,extra] = await Promise.all(['frame0','frame1','scan-frame'].map(id => initFrame(by(id))));
  contexts = [left,right];
  scanner = extra;
  translate();
  by('lang').onclick = () => { cn = !cn; translate(); };
  by('brand').onclick = e => {
    e.preventDefault();
    state.example = 'ticket'; state.width = 360;
    changeCase('name',true);
    window.scrollTo(0,0);
  };
  by('scenario').onchange = e => changeCase(e.target.value);
  by('prev').onclick = () => step(-1);
  by('next').onclick = () => step(1);
  by('custom').oninput = e => {
    if (batch?.trialCSS) { batch = null; displayBatch(); }
    state.custom = e.target.value;
    state.scenario = 'custom';
    by('scenario').value = 'custom';
    state.repaired = false;
    state.mobileLeft = false;
    render({keepFocus:true});
  };
  let resize;
  by('width').oninput = e => {
    state.width = Number(e.target.value);
    cancelAnimationFrame(resize);
    resize = requestAnimationFrame(() => { batch = null; displayBatch(); render(); });
  };
  by('reset').onclick = () => { state.width = 360; render({clear:true}); };
  by('repair').onclick = () => {
    state.repaired = true; state.mobileLeft = false; batch = null; render(); displayBatch();
    (report?.repair?.css ? by('copy-css') : by('undo')).focus({preventScroll:true});
  };
  by('undo').onclick = () => {
    state.repaired = false; state.mobileLeft = false;
    if (!state.shared) batch = null;
    render();
    displayBatch();
    (by('repair').hidden ? by('scenario') : by('repair')).focus({preventScroll:true});
  };
  by('copy-css').onclick = () => copy(report.repair.css);
  by('share').onclick = () => copy(shareURL(),t('linkCopied'));
  by('prompt').onclick = () => copy(agentPrompt());
  by('scan').onclick = scan;
  by('scan-many').onclick = scanMany;
  by('find-css').onclick = findShared;
  by('copy-shared').onclick = () => { if (batch?.shared) copy(batch.trialCSS); };
  by('save-card').onclick = saveCard;
  by('copy-md').onclick = () => { if (batch) copy(asMarkdown(batch)); };
  by('export').onclick = exportBatch;
  by('show-left').onclick = () => mobileView(true);
  by('show-right').onclick = () => mobileView(false);
  by('import').onclick = by('retry').onclick = openImport;
  by('close').onclick = () => by('html-dialog').close();
  by('copy-close').onclick = () => by('copy-dialog').close();
  by('file').onclick = () => by('picker').click();
  by('picker').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 1200000) { by('html-error').textContent = t('tooBig'); return; }
    try {
      const raw = await file.text();
      if (raw.length > 300000) { by('html-error').textContent = t('tooBig'); return; }
      by('markup').value = raw;
      by('html-error').textContent = '';
    } catch { by('html-error').textContent = t('badHTML'); }
  };
  by('load-example').onclick = () => {
    by('markup').value = '<style>\n.card{padding:22px;background:white;border-radius:12px}\n.title{font:600 18px/24px system-ui;width:156px;white-space:nowrap;overflow:hidden}\n</style>\n<article class="card">\n  <div class="title" data-crashtext>Alex Morgan</div>\n</article>';
    by('target').value = '';
    by('html-error').textContent = '';
  };
  by('use').onclick = tryImport;
  for (const button of by('install-nav').children) button.onclick = () => install(button.dataset.tool);
  by('copy-command').onclick = () => copy(by('command').querySelector('code').textContent);
  let stageWidth = -1;
  new ResizeObserver(([entry]) => {
    // Our layout pass writes heights. Only react to changes in available width.
    if (stageWidth !== entry.contentRect.width) {
      stageWidth = entry.contentRect.width;
      requestAnimationFrame(layout);
    }
  }).observe(by('stage'));
  await Promise.all(contexts.map(c => c.doc.fonts.ready));
  render();
  document.body.dataset.ready = 'true';
  if (params.get('scan') === '5') await scanMany();
  if (params.get('scan') === '1') scan();
  if (params.get('solve') === '1' && batch && batch.example !== 'source') await findShared();
  if (batch?.shared && params.has('view')) {
    const run = batch.data.find(r => r.width === Number(params.get('vw')) && r.scenario === params.get('view'));
    if (run) replay(run);
  }
  if (batch && location.hash === '#results') by('results').scrollIntoView({block:'start'});
}
init().catch(e => { console.error(e); notify(t('error')); });
