// Only copy static HTML and CSS. Parsed nodes live in an inert template until
// the allowlist pass finishes. Never insert imported nodes into the host page.
function sanitize(source) {
  const allowed = new Set(('style article main aside section div blockquote p span br hr h1 h2 h3 h4 h5 h6 header footer ' +
    'address nav button a small big b strong i em ul ol li dl dt dd sup sub del u s pre code kbd tt samp var time data ' +
    'table thead tfoot tbody tr td th caption colgroup col figure figcaption mark label fieldset legend output ' +
    'details summary q cite blockquote abbr ins bdi bdo ruby rt rp wbr').split(' '));
  const attrs = new Set(('class id style dir lang role data-crashtext data-crashtext-ignore hidden aria-hidden ' +
    'colspan rowspan scope open').split(' '));
  const template = document.createElement('template');
  template.innerHTML = source;
  const nodes = template.content.querySelectorAll('*');
  if (nodes.length > 3500) throw new Error(t('tooBig'));
  for (const el of nodes) {
    if (!allowed.has(el.localName) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      el.remove();
      continue;
    }
    for (const attr of Array.from(el.attributes)) if (!attrs.has(attr.name)) el.removeAttributeNode(attr);
    if (el.localName === 'button') el.type = 'button';
  }
  return template.content;
}

function initFrame(frame) {
  return new Promise(resolve => {
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      const styles = doc.createElement('style');
      styles.textContent = fontCSS + 'body{margin:8px}html{scrollbar-width:thin}*{animation:none!important;transition:none!important;pointer-events:none!important}';
      doc.head.append(styles);
      const marks = doc.createElement('style');
      doc.head.append(marks);
      resolve({ frame, doc, marks, session: createCrashText(doc), content: null });
    }, { once: true });
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'; object-src 'none'">
      </head><body></body></html>`;
  });
}

function populate(ctx, width = state.width) {
  ctx.trial?.remove();
  ctx.trial = null;
  ctx.marks.textContent = '';
  ctx.session.reset();
  const markup = state.example === 'source' ? state.source : examples[state.example].html;
  if (ctx.content !== markup || ctx.from !== state.example) {
    ctx.doc.head.querySelectorAll('style[data-source]').forEach(el => el.remove());
    if (state.example === 'source') ctx.doc.body.replaceChildren(sanitize(markup));
    else ctx.doc.body.innerHTML = markup;
    // Preserve source order while making the trial the last author stylesheet.
    for (const style of ctx.doc.body.querySelectorAll('style')) {
      style.setAttribute('data-source','');
      ctx.doc.head.insertBefore(style, ctx.marks);
    }
    ctx.from = state.example;
    ctx.content = markup;
  }
  ctx.frame.style.width = width + 'px';
  ctx.frame.style.height = state.example === 'source' ? '390px' : '1px';
  ctx.frame.contentWindow.scrollTo(0, 0);
}

function layout() {
  const space = by('compare').clientWidth;
  if (!space || !contexts?.length) return;
  const mobile = window.matchMedia('(max-width:570px)').matches;
  const room = mobile ? space : (space - parseFloat(getComputedStyle(by('compare')).columnGap)) / 2;
  const scale = Math.min(1, room / state.width);
  by('scale').textContent = scale < .97 ? Math.floor(scale * 100) + '%' : '';
  for (const { frame, doc } of contexts) {
    const wrap = frame.parentElement;
    const h = state.example === 'source' ? 390 : Math.min(730, Math.ceil(doc.body.getBoundingClientRect().height + 3));
    frame.style.height = h + 'px';
    frame.style.transform = 'scale(' + scale + ')';
    wrap.style.height = Math.ceil(h * scale) + 'px';
    wrap.style.width = state.width * scale + 'px';
    wrap.previousElementSibling.style.width = wrap.style.width;
  }
}

function stateOf(snapshot) {
  if (snapshot.findings.some(f => !f.review) || snapshot.pageDelta > 2) return 'bad';
  if (snapshot.findings.length) return 'review';
  return 'ok';
}

function mark(ctx, snapshot, label, original = false) {
  const view = ctx.frame.closest('.view');
  const status = stateOf(snapshot);
  const worst = snapshot.findings.reduce((m, f) => Math.max(m,f.px), 0);
  const px = Math.max(worst, snapshot.pageDelta || 0);
  view.className = 'view ' + (original && status === 'ok' ? '' : status);
  view.querySelector('.view-title').textContent = label;
  view.querySelector('.view-metric').textContent = status === 'bad'
    ? (cn ? '溢出 ' + px + 'px' : px + 'px over')
    : status === 'review' ? t('review') : original ? '' : t('fits');
  ctx.frame.title = label;
  if (snapshot.findings.length) {
    const chosen = snapshot.findings.slice(0, 20).map(f => f.selector);
    ctx.marks.textContent = chosen.join(',') +
      '{outline:1.5px dashed #d63124!important;outline-offset:2px!important;background-color:#ffd7d1!important;color:#812015!important;border-radius:2px}';
  } else if (state.repaired && ctx === contexts[1] && report?.repair?.cleared) {
    const cleared = report.stressed.findings.filter(f => !snapshot.findings.some(g => g.selector === f.selector));
    if (cleared.length) ctx.marks.textContent = cleared.map(f => f.selector).join(',') +
      '{outline:1.5px solid #2b9767!important;outline-offset:2px!important;background-color:#dbf5e7!important;color:#155837!important;border-radius:2px}';
  }
}

function options(scenario) {
  return { scenario, text:state.custom, selector:state.example === 'source' ? state.selector : '', limit:30 };
}

function compare() {
  const [a, b] = contexts;
  populate(a);
  populate(b);
  const left = a.session.run(options(state.repaired ? state.scenario : 'original'));
  report = b.session.run(options(state.scenario));
  if (state.shared && batch?.shared) {
    b.session.reset();
    b.trial = b.doc.createElement('style');
    b.trial.textContent = batch.trialCSS;
    b.doc.head.append(b.trial);
    const after = b.session.run(options(state.scenario)).stressed;
    report.repair = { shared:true, css:batch.trialCSS, after,
      cleared:Math.max(0,report.stressed.findings.length - after.findings.length) };
  } else if (state.repaired && stateOf(report.stressed) === 'bad') b.session.repair();
  else state.repaired = false;
  const right = report.repair?.after || report.stressed;
  const labels = state.repaired ? [t('stressed'),t('patched')] : [t('original'),t('stressed')];
  mark(a, left.stressed, labels[0], !state.repaired);
  mark(b, right, labels[1]);
  by('show-left').textContent = labels[0];
  by('show-right').textContent = labels[1];
  mobileView(state.mobileLeft);
  layout();
}
