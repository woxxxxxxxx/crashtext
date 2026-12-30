import { createCrashText } from './engine.mjs';
import { hasFailure } from './playwright.mjs';

const labels = Object.fromEntries(createCrashText(null).cases.map(c => [c.id, c.label]));
const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

export function summary(runs) {
  return {
    runs: runs.length,
    failures: runs.filter(hasFailure).length,
    toReview: runs.reduce((n,r) => n + r.stressed.findings.filter(f => f.review).length, 0),
    limited: runs.filter(r => r.limited).length,
    cleared: runs.reduce((n,r) => n + (r.repair?.cleared || 0), 0),
  };
}

export function asText(runs) {
  const lines = ['CrashText  /  CSS pixels', ''];
  for (const r of runs) {
    const { stressed: s, repair: fix, baseline } = r;
    const tag = hasFailure(r) ? 'FAIL' : s.findings.length ? 'LOOK' : 'PASS';
    lines.push(`[${tag}] ${r.width}px  ${r.scenario}  ·  ${r.tested} target(s)${r.limited ? ' (limit reached)' : ''}  ·  ${baseline.findings.length} baseline`);
    for (const f of s.findings) lines.push(`  ${f.selector}  ${f.kind}  ${f.px}px  at ${f.boundary}${f.review ? ' (review)' : ''}`);
    if (s.pageDelta > 2) lines.push('  Page overflow increased by ' + s.pageDelta + 'px');
    if (fix?.css) lines.push(`  CSS trial cleared ${fix.cleared} of ${s.findings.length}\n` + fix.css.split('\n').map(l => '    ' + l).join('\n'));
    else if (fix) lines.push('  No measured improvement. Inspect the layout manually.');
  }
  const n = summary(runs);
  lines.push('', `${n.runs} runs · ${n.failures} failed · ${n.toReview} to review · ${n.cleared} findings cleared in trials`);
  if (n.limited) lines.push('Partial coverage. Narrow --selector or raise --limit.');
  return lines.join('\n');
}

function list(items) {
  return items.map(f => `<li><code>${escape(f.selector)}</code> <b>${escape(f.kind)} · ${Number(f.px)}px</b>
    at <code>${escape(f.boundary)}</code>${f.review ? ' · review intent' : ''}</li>`).join('');
}

export function asHTML(runs) {
  const n = summary(runs);
  const cards = runs.map(r => {
    const { stressed: s, baseline, repair: fix } = r;
    const state = hasFailure(r) ? 'fail' : s.findings.length ? 'review' : 'pass';
    return `<article class="${state}">
      <header><strong>${state.toUpperCase()}</strong><h2>${Number(r.width)}px · ${escape(labels[r.scenario] || r.scenario)}</h2></header>
      <p>${Number(r.tested)} targets${r.limited ? ' (partial coverage)' : ''} · ${baseline.findings.length} baseline findings · ${Number(s.pageDelta)}px additional page overflow</p>
      ${s.findings.length ? '<ul>' + list(s.findings) + '</ul>' : ''}
      ${baseline.findings.length ? '<details><summary>Baseline</summary><ul>' + list(baseline.findings) + '</ul></details>' : ''}
      ${fix?.css ? `<h3>Trial cleared ${Number(fix.cleared)} of ${s.findings.length} findings · ${Number(fix.after.pageDelta)}px additional page overflow left</h3><pre>${escape(fix.css)}</pre>
          ${fix.after.findings.length ? '<ul>' + list(fix.after.findings) + '</ul>' : ''}`
        : fix ? '<p>No candidate cleared a finding without measured regressions.</p>' : ''}
      ${r.images ? '<div class="images">' + Object.entries(r.images).map(([key,path]) =>
        /^[a-z0-9-]+\.png$/.test(path) ? `<figure><figcaption>${escape(key)}</figcaption><a href="${path}"><img loading="lazy" alt="${escape(key)} screenshot" src="${path}"></a></figure>` : '').join('') + '</div>' : ''}
    </article>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self'">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>CrashText · Results</title>
  <style>
    *{box-sizing:border-box}body{font:16px/1.5 system-ui,sans-serif;margin:0 auto;color:#222420;background:#f5f5ef;max-width:980px;padding:28px 4%;overflow-wrap:anywhere}
    h1{letter-spacing:-.05em;font-size:clamp(2rem,6vw,4rem);line-height:1.08;margin:12px 0}h2{font-size:20px;margin:0}h3{font-size:16px}
    article{margin:16px 0;background:white;border:1px solid #d9dbd5;border-radius:14px;padding:18px}p,details{color:#525751}
    strong{background:#18674a;color:white;font:700 12px monospace;padding:6px 9px;border-radius:5px}.fail strong{background:#af361d}.review strong{background:#875813}
    header,.images{display:flex;align-items:center;gap:14px;flex-wrap:wrap}ul{padding-left:23px}li{margin:8px 0}
    pre{background:#18241f;color:#ddf699;border-radius:8px;padding:16px;white-space:pre-wrap}code{background:#efefed;padding:.15em .3em}
    .images{align-items:start}figure{flex:1 1 250px;margin:0;min-width:0}figcaption{font-weight:650;text-transform:capitalize;margin-bottom:4px}img{max-width:100%;display:block;border:1px solid #ddd}
  </style></head><body><b>CrashText / Layout report</b>
  <h1>${n.failures} of ${n.runs} runs failed</h1>
  <p>${n.cleared} findings cleared in temporary CSS trials · ${n.toReview} for manual review · ${n.limited} runs with partial coverage</p>
  <p>Failures reflect the stressed layout before any trial. Compare each suggested rule against your design, then rerun all widths on the real change. Original mode reports existing issues directly.</p>
  ${cards}</body></html>`;
}
