// Only built-in names, measured numbers and fixed status labels enter these
// exports. Keep input, CSS, selectors and the current page URL out of them.
function replayLink(sets) {
  if (sets.example === 'source' || sets.scenario === 'custom') return '';
  const url = new URL('https://woxxxxxxxx.github.io/crashtext/');
  url.search = new URLSearchParams({
    example:sets.example, case:sets.scenario, w:sets.width, lang:cn?'zh':'en',
    ...(sets.seeded ? {fix:'1'} : {}), scan:sets.widths.length,
    ...(sets.shared ? {solve:'1'} : {})
  });
  return url.href;
}

function asMarkdown(sets) {
  const { headline, extra } = summary(sets);
  const checked = local(sets.data.length + ' tests',sets.data.length + ' 项实测');
  const lines = [
    '### [CrashText](' + repo + ') · ' + t(sets.example),
    '', '**' + [checked,headline,...extra].join(' · ') + '**', '',
    '| ' + [t('case'), ...sets.widths.map(w => w + 'px')].join(' | ') + ' |',
    '| --- |' + ' :---: |'.repeat(sets.widths.length),
  ];
  for (const {pack,runs} of rowsFor(sets)) {
    lines.push('| ' + [t(pack.id),...runs.map(run => cell(run).text)].join(' | ') + ' |');
  }
  lines.push('', sets.trialCSS
    ? local('Before → after applying one CSS patch. Unchanged values appear once.',
      '修复前 → 使用同一段 CSS 复测。相同的数值只显示一次。')
    : local('New or worsened overflow relative to the original layout.', '相对原始布局新增或变严重的溢出。'));
  const link = replayLink(sets);
  if (link) lines.push('', '[' + local('Rerun in your browser','在浏览器复测') + '](' + link + '#results)');
  return lines.join('\n');
}

// Draw the table from the measurements directly. Screenshots of the user's
// page could contain personal information or credentials.
function reportCard(sets) {
  const multi = sets.widths.length > 1;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const W = 1280, H = multi ? 990 : 740;
  canvas.width = W * 1.5;
  canvas.height = H * 1.5;
  ctx.scale(1.5,1.5);
  const ink = '#1c1e1b', muted = '#545e55', yellow = '#ffda32';
  const title = '"Space Grotesk","PingFang SC","Microsoft YaHei",sans-serif';
  const body = '"DM Sans","PingFang SC","Microsoft YaHei",sans-serif';
  function box(x,y,w,h,color,r=0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fill();
  }
  function text(value,x,y,size,weight=600,color=ink,align='left',width=W-96,face=body) {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px ' + face;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value),x,y,width);
  }
  function logo() {
    ctx.save();
    ctx.translate(48,36);
    ctx.scale(1.12,1.12);
    box(0,0,40,40,yellow,11);
    ctx.translate(20,20);
    ctx.rotate(-14 * Math.PI / 180);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.fill(new Path2D('M-14 0a14 14 0 0 1 14-14V0zm28 0A14 14 0 0 1 0 14V0z'));
    for (const r of [13.2,3]) {
      ctx.lineWidth = r === 3 ? 1.5 : 2.4;
      ctx.beginPath();
      ctx.arc(0,0,r,0,Math.PI*2);
      if (r === 3) { ctx.fillStyle = yellow; ctx.fill(); }
      ctx.stroke();
    }
    ctx.restore();
  }
  function tile(run,x,y,w,h) {
    const {status,fixed,text:label} = cell(run);
    const [bg,fg] = fixed ? ['#c8f2dd','#075c3c'] : {
      bad:['#ffe2dc','#a22920'],review:['#ffedb2','#754e08'],
      ok:['#edf0e9','#424c43'],skipped:['#f1ece1','#675e4e'],
    }[status];
    box(x,y,w,h,bg,9);
    text(label,x + w/2,y + h/2 + 1, multi ? 20 : 23,700,fg,'center',w-18);
  }
  const { headline,extra } = summary(sets);
  const widthLabel = multi ? local('5 widths','5 个宽度') : sets.width + 'px';
  const total = local(sets.data.length + ' tests', sets.data.length + ' 项实测');
  box(0,0,W,H,'#fafaf6');
  logo();
  text('CrashText',104,60,36,700,ink,'left',230,title);
  text(t(sets.example) + '   /   ' + widthLabel + '   /   ' + total,W-48,60,24,650,ink,'right',860);
  ctx.font = '700 54px ' + title;
  const size = Math.min(ctx.measureText(headline).width, 610);
  box(47,149,size + 7,14,yellow,2);
  text(headline,48,138,54,700,ink,'left',610,title);
  text(extra.join('  ·  '),W-48,140,23,580,muted,'right',W-132-size);
  const rows = rowsFor(sets);
  if (multi) {
    text(t('case'),48,211,20,620,muted);
    sets.widths.forEach((w,j) => text(w + 'px',380+j*189,211,21,690,muted,'center'));
    rows.forEach(({pack,runs},i) => {
      const y = 236 + i*52;
      text(t(pack.id),48,y+23,22,640,ink,'left',230);
      runs.forEach((run,j) => tile(run,290+j*189,y,180,45));
    });
  } else {
    rows.forEach(({pack,runs},i) => {
      const x = i < 6 ? 48 : 655;
      const y = 203 + i%6 * 68;
      box(x,y,576,60,'#fff',10);
      text(t(pack.id), x+16,y+31,23,640,ink,'left',285);
      tile(runs[0],x+310,y+5,261,50);
    });
  }
  box(48,H-104,W-96,1,'#dcdfd6');
  const note = sets.trialCSS
    ? local('Before → same CSS. Unchanged values appear once.', '修复前 → 同一段 CSS 复测。未变化的数值仅显示一次。')
    : local('New or worsened overflow vs. original layout.', '相对原始界面新增或变严重的溢出。');
  text(note,48,H-60,20,530,muted,'left',720);
  text('github.com/woxxxxxxxx/crashtext',W-48,H-60,22,700,ink,'right',455,title);
  box(0,H-15,W,15,yellow);
  for (let i = -15; i < W; i+=38) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(i,H);
    ctx.lineTo(i+9,H-15);
    ctx.lineTo(i+28,H-15);
    ctx.lineTo(i+19,H);
    ctx.fill();
  }
  return canvas;
}

function saveCard() {
  if (!batch) return;
  try {
    const name = 'crashtext-' + (batch.widths.length === 1 ? batch.width + 'px' : '5-widths') + '.png';
    reportCard(batch).toBlob(blob => {
      if (blob) saveBlob(blob,name);
      else notify(t('error'));
    }, 'image/png');
  } catch { notify(t('error')); }
}
