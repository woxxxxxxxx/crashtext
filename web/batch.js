function regressed(before, after) {
  return ['baseline','stressed'].some(stage => {
    const a = before[stage], b = after[stage];
    if (b.pageOverflow > a.pageOverflow + 2) return true;
    return b.findings.some(f => scanner.session.worsens(a.findings.find(old => old.selector === f.selector),f));
  });
}

let scanner, pendingScan;
function testWidths() {
  return [...new Set([state.width,320,390,430,600,360])].slice(0,5).sort((a,b) => a-b);
}

function scanLabels() {
  const fixed = report?.repair?.css;
  by('scan').querySelector('span').textContent = fixed
    ? local('Test this CSS on all 12','用这段 CSS 复测全部场景')
    : batch ? t('rerun') : t('scan');
  by('scan-many').querySelector('span').textContent = fixed ? t('manyPatch') : t('scanMany');
  by('scan-many').title = testWidths().join(' / ') + ' px';
}

// Measure against the original at each width. A single stylesheet is applied
// unchanged across all widths and cases, including the baseline.
function measureWidth(ctx, width, patch) {
  const runs = [];
  const sheet = ctx.doc.createElement('style');
  try {
    for (const pack of presets) {
      const run = ctx.session.run(options(pack.id));
      if (run.width !== width) throw new Error('Unexpected viewport width.');
      runs.push(run);
    }
    if (patch) {
      ctx.session.reset();
      sheet.textContent = patch;
      ctx.doc.head.append(sheet);
      for (const run of runs) {
        const next = ctx.session.run(options(run.scenario));
        if (next.tested !== run.tested) throw new Error('Different test targets.');
        run.trial = { baseline:next.baseline, stressed:next.stressed };
        run.regression = regressed(run, run.trial);
      }
    }
    return runs;
  } finally {
    sheet.remove();
    ctx.session.reset();
  }
}

function newBatch(widths) {
  return { widths, example:state.example, scenario:state.scenario, width:state.width,
    data:[], skipped:[], trialCSS:report?.repair?.css,
    seeded:!!report?.repair?.css && !state.shared, shared:state.shared };
}

function scan() {
  if (!report || pendingScan) return;
  const ctx = contexts[1];
  try {
    populate(ctx);
    batch = newBatch([state.width]);
    batch.data = measureWidth(ctx, state.width, batch.trialCSS);
  } catch { batch = null; notify(t('error')); }
  finally { render(); displayBatch(); }
}

function stopScan() {
  pendingScan = null;
  show('progress', false);
  by('scan').disabled = by('scan-many').disabled = !report;
  by('scan-many').removeAttribute('aria-busy');
  by('find-css').disabled = false;
}

// A third sandbox keeps the main previews steady. Yield between viewports
// so changing the example or editing text can cancel a long scan.
async function scanMany() {
  if (!report || pendingScan) return;
  const job = newBatch(testWidths());
  pendingScan = job;
  batch = null;
  displayBatch();
  by('scan').disabled = by('scan-many').disabled = true;
  by('scan-many').setAttribute('aria-busy','true');
  show('progress', true);
  try {
    for (const width of job.widths) {
      by('progress').textContent = local('Testing ','正在测试 ') + width + 'px…';
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (pendingScan !== job) return;
      populate(scanner, width);
      // Flush media queries before waiting for the fonts used at this width.
      scanner.doc.body.getBoundingClientRect();
      await scanner.doc.fonts.ready;
      if (pendingScan !== job) return;
      try {
        job.data.push(...measureWidth(scanner, width, job.trialCSS));
      } catch {
        // Responsive CSS can remove the target. Never count missing data as a pass.
        job.skipped.push(width);
      }
    }
    batch = job;
  } catch { if (pendingScan === job) notify(t('error')); }
  finally {
    if (pendingScan === job) {
      stopScan();
      displayBatch();
    }
  }
}

function summary(sets) {
  const { data, skipped, trialCSS } = sets;
  const count = stage => data.filter(run => stateOf(stage(run)) === 'bad').length;
  const failed = count(r => r.stressed);
  const after = trialCSS ? count(r => r.trial.stressed) : failed;
  const review = data.filter(r => stateOf(r.trial?.stressed || r.stressed) === 'review').length;
  const losses = data.filter(r => r.regression).length;
  const baseline = data.some(r => [r.baseline,r.trial?.baseline].some(s => s && (s.findings.length > 0 || s.pageOverflow > 2)));
  const partial = data.some(r => r.limited);
  const unit = trialCSS ? failed + ' → ' + after : String(failed);
  const headline = local('Failures ' + unit, '溢出项 ' + unit);
  const extra = [];
  if (trialCSS) extra.push(local(losses + (losses === 1 ? ' regression' : ' regressions'), losses + ' 项退步'));
  if (!trialCSS || review) extra.push(local(review + ' to review', review + ' 项需复核'));
  if (skipped.length) extra.push(local('Not tested ', '未测 ') + skipped.join(', ') + 'px');
  if (baseline) extra.push(local('Check original layout', '请检查原始界面'));
  if (partial) extra.push(local('Partial coverage', '部分覆盖'));
  return { headline, extra, failed, after, review, losses, baseline, partial };
}

function metric(s) {
  if (stateOf(s) === 'ok') return t('fits');
  if (stateOf(s) === 'review') return t('review');
  const errors = s.findings.filter(f => !f.review);
  return Math.max(s.pageDelta, ...errors.map(f => f.px)) + 'px';
}

function cell(run) {
  if (!run) return { status:'skipped', text:local('No test','未测') };
  if (run.regression) return { status:'bad', text:local('Regression','退步') };
  const status = stateOf(run.trial?.stressed || run.stressed);
  const before = metric(run.stressed);
  const after = metric(run.trial?.stressed || run.stressed);
  const text = before === after ? before : before + ' → ' + after;
  return { status, text, fixed:status === 'ok' && before !== after };
}

function replay(run) {
  state.width = run.width;
  state.scenario = run.scenario;
  state.mobileLeft = false;
  state.repaired = state.shared = !!batch.shared;
  render();
  by('scenario').focus({preventScroll:true});
  by('bench').scrollIntoView({ block:'start' });
}

function caseButton(run, pack, width, compact) {
  const button = document.createElement('button');
  const { status, text, fixed } = cell(run);
  button.className = status + (fixed ? ' fixed' : '');
  button.dataset.case = pack.id;
  button.dataset.width = width;
  const label = t(pack.id);
  if (!compact) button.append(label);
  const value = document.createElement('b');
  value.textContent = (!compact && status === 'ok' && !fixed ? '✓ ' : '') + text;
  button.append(value);
  if (compact) {
    const brief = document.createElement('span');
    const snapshot = run?.trial?.stressed || run?.stressed;
    brief.textContent = status === 'skipped' ? '–' : status === 'ok' ? '✓' :
      status === 'review' ? '?' : run.regression ? '!' : metric(snapshot).replace('px','');
    if (brief.textContent.length > 4) brief.textContent = '999+';
    button.append(brief);
  }
  setLabel(button,label + ', ' + width + 'px, ' + text);
  if (run) button.onclick = () => replay(run);
  else button.disabled = true;
  return button;
}

function rowsFor(sets) {
  return presets.map(pack => ({
    pack,
    runs:sets.widths.map(w => sets.data.find(r => r.scenario === pack.id && r.width === w))
  }));
}

function tableFor(sets) {
  const table = document.createElement('table');
  table.setAttribute('aria-label',t('batch'));
  const caption = table.createCaption();
  caption.textContent = local('✓ Fits · Numbers show overflow in px · ? Review · ! Regression · – No test',
    '✓ 未见溢出 · 数字为溢出像素 · ? 复核 · ! 退步 · – 未测');
  const header = table.createTHead().insertRow();
  function heading(row, text, scope) {
    const th = document.createElement('th');
    th.scope = scope;
    th.textContent = text;
    row.append(th);
  }
  heading(header,t('case'),'col');
  for (const width of sets.widths) heading(header,width + 'px','col');
  const body = table.createTBody();
  for (const {pack,runs} of rowsFor(sets)) {
    const row = body.insertRow();
    heading(row,t(pack.id),'row');
    runs.forEach((run,i) => row.insertCell().append(caseButton(run,pack,sets.widths[i],true)));
  }
  return table;
}

function displayBatch() {
  for (const id of ['matrix','batch-end','batch-info']) show(id, !!batch);
  const matrix = by('matrix');
  matrix.replaceChildren();
  by('tally').textContent = '';
  scanLabels();
  displayShared();
  if (!batch) return;
  const { headline, extra } = summary(batch);
  const multi = batch.widths.length > 1;
  const label = multi ? local(batch.data.length + ' tests', batch.data.length + ' 项实测') : batch.width + 'px';
  by('tally').textContent = [label,headline,...extra].join(' · ');
  matrix.classList.toggle('multi', multi);
  if (multi) matrix.append(tableFor(batch));
  else for (const {pack, runs} of rowsFor(batch)) matrix.append(caseButton(runs[0],pack,batch.width,false));
  const before = batch.shared
    ? local('Select any result to preview the shared CSS at that width.', '点击结果即可预览同一段 CSS 在该宽度下的效果。')
    : batch.trialCSS
    ? local('Before → same CSS. Select a case to replay it without the patch.',
      '修复前 → 同一段 CSS 复测。点击结果可查看修复前的场景。')
    : t('batchNote');
  by('batch-end').firstElementChild.textContent = before;
  let info = local('PNG and Markdown omit your text, code and selectors. JSON can contain selectors and trial CSS.',
    'PNG 和 Markdown 不含自定义文字、源码或选择器。JSON 可能包含选择器和试用的 CSS。');
  if (batch.skipped.length) info = local('A width could not be tested. Check target visibility and retry. ',
    '有宽度无法测试。请确认该宽度下的目标文字可见后重试。') + info;
  by('batch-info').textContent = info;
}

function saveBlob(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  notify(t('saved'));
}

function exportBatch() {
  if (!batch) return;
  const data = { schema:1, widths:batch.widths, skipped:batch.skipped, runs:batch.data, trialCSS:batch.trialCSS, shared:batch.shared };
  const label = batch.widths.length > 1 ? 'widths' : batch.width;
  saveBlob(new Blob([JSON.stringify(data,null,2)], {type:'application/json'}), 'crashtext-' + label + '.json');
}
