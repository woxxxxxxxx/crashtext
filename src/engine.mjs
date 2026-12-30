// Self-contained so the same code runs in the playground, an isolated extension
// world, and an existing Playwright page. Keep browser globals inside the factory.
export function createCrashText(doc = document) {
  const win = doc?.defaultView;
  const cases = [
    ['name', 'Long name', 'María Fernanda Villaseñor de la Cruz', 'es'],
    ['german', 'German label', 'Zahlungsmethode aktualisieren', 'de'],
    ['email', 'Email address', 'lena.alexanderson+invoices@example.com', 'en'],
    ['id', 'Unbroken ID', 'GBR7K2MPP20260927001873265110924', 'en'],
    ['money', 'Large price', 'CHF\u00a09’876’543’210.95', 'de-CH'],
    ['arabic', 'Arabic · RTL', 'عبد الرحمن بن محمد Al‑Qasimi ٢٠٢٦', 'ar'],
    ['cjk', 'CJK', '東京国際デザイン研究所・海外事業推進本部', 'ja'],
    ['emoji', 'Emoji clusters', '🧑🏽‍🚀👩🏻‍💻👨‍👩‍👧‍👦 Team Orbit • Night Shift 🌙', 'en'],
    ['url', 'Long URL', 'https://example.com/production/releases/938bf6bd61fa41f18eea/v3', 'en'],
    ['expand', '2× copy', '', ''],
    ['large', '200% font', '', ''],
    ['spacing', 'Text spacing', '', ''],
    ['custom', 'Custom text', '', ''],
    ['original', 'Original text', '', ''],
  ].map(([id, label, text, lang]) => ({ id, label, text, lang }));
  const ignore = [
    'script', 'style', 'noscript', 'template', 'svg', 'math', 'canvas',
    'iframe', 'object', 'textarea', 'input', 'select', 'option', 'audio', 'video',
    '[hidden]', '[inert]', '[contenteditable]:not([contenteditable=false])',
    '[aria-hidden=true]', '[data-crashtext-ignore]',
  ].join(',');
  const threshold = 2;
  const undo = [];
  let active = null;
  let sheet;
  let ids = new WeakMap();
  const styles = el => win.getComputedStyle(el);
  function selectorFor(el) {
    if (ids.has(el)) return ids.get(el);
    const path = [];
    for (let node = el; node; node = node.parentElement) {
      const tag = node.localName;
      if (!/^[a-z][a-z0-9-]*$/i.test(tag)) return null;
      const names = [node.id && '#' + node.id, ...Array.from(node.classList, c => '.' + c)];
      const name = names.find(s => /^[.#][a-zA-Z_][\w-]{0,70}$/.test(s) && doc.querySelectorAll(s).length === 1);
      if (name) { path.unshift(name); break; }
      if (node === doc.body || node === doc.documentElement) { path.unshift(tag); break; }
      let i = 1;
      for (let s = node.previousElementSibling; s; s = s.previousElementSibling) {
        if (s.localName === tag) i++;
      }
      path.unshift(tag + ':nth-of-type(' + i + ')');
    }
    const pathText = path.join(' > ');
    if (doc.querySelector(pathText) !== el) return null;
    ids.set(el, pathText);
    return pathText;
  }

  // Limit mutations to one direct text node per element. Child elements, event
  // handlers and input values survive. Never use innerHTML on the inspected page.
  function collect(selector, limit) {
    const marked = !selector && doc.querySelector('[data-crashtext]');
    const scope = selector || (marked ? '[data-crashtext]' : 'body');
    let roots;
    try { roots = Array.from(doc.querySelectorAll(scope)); }
    catch { throw new Error('Invalid CSS selector.'); }
    if (!roots.length) throw new Error('No element matches this selector.');
    const seen = new Set();
    const targets = [];
    let visited = 0;
    for (const root of roots) {
      const walker = doc.createTreeWalker(root, 1);
      for (let el = root; el; el = walker.nextNode()) {
        if (++visited > 25000) return { targets, limited: true };
        if (seen.has(el) || !doc.body.contains(el) || el.closest(ignore)) continue;
        seen.add(el);
        const node = Array.from(el.childNodes)
          .filter(n => n.nodeType === 3 && /\S/u.test(n.data))
          .sort((a,b) => b.length - a.length)[0];
        if (!node || styles(el).visibility !== 'visible') continue;
        const range = doc.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1 || parseFloat(styles(el).fontSize) < 1) continue;
        if (el.checkVisibility && styles(el).display !== 'contents' && !el.checkVisibility({ opacityProperty: true })) continue;
        const address = selectorFor(el);
        if (!address) continue;
        if (targets.length === limit) return { targets, limited: true };
        targets.push({ el, node, range, selector: address, size: parseFloat(styles(el).fontSize) });
      }
    }
    return { targets, limited: false };
  }

  function reset() {
    sheet?.remove();
    sheet = null;
    while (undo.length) undo.pop()();
    active = null;
    ids = new WeakMap();
  }

  function setAttr(el, key, value) {
    const prev = el.getAttribute(key);
    el.setAttribute(key, value);
    undo.push(() => {
      if (el.getAttribute(key) !== value) return;
      if (prev == null) el.removeAttribute(key);
      else el.setAttribute(key, prev);
    });
  }

  function mutate({ node, el, size }, pack, text) {
    const original = node.data;
    if (pack.id === 'original') return;
    if (pack.id === 'spacing' || pack.id === 'large') {
      const old = el.getAttribute('style');
      const pairs = pack.id === 'large'
        ? [['font-size', size * 2 + 'px']]
        : [['line-height', '1.5'], ['letter-spacing', '.12em'], ['word-spacing', '.16em']];
      const oldProps = pairs.map(([key]) => [key, el.style.getPropertyValue(key), el.style.getPropertyPriority(key)]);
      for (const [key, v] of pairs) el.style.setProperty(key, v, 'important');
      const applied = el.getAttribute('style');
      const values = pairs.map(([key]) => el.style.getPropertyValue(key));
      undo.push(() => {
        if (el.getAttribute('style') === applied) {
          if (old == null) el.removeAttribute('style');
          else el.setAttribute('style', old);
        } else {
          oldProps.forEach(([key, val, priority], i) => {
            if (el.style.getPropertyValue(key) === values[i] && el.style.getPropertyPriority(key) === 'important') {
              el.style.setProperty(key, val, priority);
            }
          });
        }
      });
      return;
    }
    const value = pack.id === 'expand' ? original.trim() + ' ' + original.trim()
      : pack.id === 'custom' ? text : pack.text;
    const updated = original.match(/^\s*/u)[0] + value + original.match(/\s*$/u)[0];
    node.data = updated;
    undo.push(() => { if (node.data === updated) node.data = original; });
    if (pack.lang) setAttr(el, 'lang', pack.lang);
    if (pack.id === 'arabic') setAttr(el, 'dir', 'rtl');
  }

  function bounds(el) {
    const r = el.getBoundingClientRect();
    const xScale = el.offsetWidth ? r.width / el.offsetWidth : 1;
    const yScale = el.offsetHeight ? r.height / el.offsetHeight : 1;
    const left = r.left + el.clientLeft * xScale;
    const top = r.top + el.clientTop * yScale;
    return { left, top, right: left + el.clientWidth * xScale, bottom: top + el.clientHeight * yScale };
  }

  // Use glyph ranges instead of just scrollWidth. A flex item can push a sibling
  // out of its container even when the text still fits inside the item itself.
  function measure({ el, node, range, selector }) {
    if (!el.isConnected || node.parentElement !== el) throw new Error('The page changed during measurement. Retry on a stable view.');
    range.selectNodeContents(node);
    const text = range.getBoundingClientRect();
    if (!text.width || !text.height || styles(el).visibility !== 'visible') {
      return { selector, kind: 'hidden', boundary: selector, px: 0, axis: 'none', review: true };
    }
    let child;
    let worst = null;
    const extents = {};
    let checkX = true;
    let checkY = true;
    function record(box, kind, axis, amount, review = false) {
      const px = Math.ceil(amount - 0.01);
      if (px <= threshold) return;
      extents[kind] = Math.max(extents[kind] || 0, px);
      if (worst && worst.px >= px) return;
      worst = { selector, boundary: selectorFor(box) || selector, kind, axis, px, review };
    }
    for (let box = el; box && box !== doc.documentElement; box = box.parentElement) {
      const st = styles(box);
      if (st.display === 'inline' || st.display === 'contents' || !box.getClientRects().length) continue;
      const r = bounds(box);
      const clipX = ['hidden','clip'].includes(st.overflowX);
      const clipY = ['hidden','clip'].includes(st.overflowY);
      if (['auto','scroll'].includes(st.overflowX)) checkX = false;
      if (['auto','scroll'].includes(st.overflowY)) checkY = false;
      if (checkX) {
        const x = Math.max(r.left - text.left, text.right - r.right);
        const ellipsis = clipX && st.textOverflow === 'ellipsis';
        record(box, ellipsis ? 'ellipsis' : clipX ? 'clip-x' : 'spill-x', 'x', x, ellipsis);
        if (child && /flex|grid/.test(st.display) && box.scrollWidth > box.clientWidth + threshold) {
          const b = child.getBoundingClientRect();
          // A growing flex item often pushes the *next* control out of the row.
          if (b.width >= r.right - r.left - threshold || b.right > r.right + threshold || b.left < r.left - threshold ||
              (st.display.includes('flex') && st.flexDirection.startsWith('row') && box.childElementCount > 1)) {
            record(box, 'layout-x', 'x', box.scrollWidth - box.clientWidth);
          }
        }
        if (clipX && x > threshold) checkX = false;
      }
      if (checkY && (clipY || (box === el && box.scrollHeight > box.clientHeight + threshold))) {
        const clamp = clipY && parseFloat(st.webkitLineClamp) > 0;
        // Glyph boxes may exceed the CSS line box on both sides even when
        // one line fits. Ignore symmetric font overhang on unclipped text.
        const y = clipY ? Math.max(r.top - text.top, text.bottom - r.bottom)
          : Math.max(0, text.bottom - r.bottom - Math.max(0, r.top - text.top));
        record(box, clamp ? 'clamp' : clipY ? 'clip-y' : 'spill-y', 'y', y, clamp);
        if (clipY && y > threshold) checkY = false;
      }
      if (!checkX && !checkY) break;
      child = box;
    }
    // Keep secondary failures. Clearing the wider horizontal clip can
    // expose a vertical clip that was already there before a CSS trial.
    if (worst && Object.keys(extents).length > 1) worst.extents = extents;
    return worst;
  }

  function worsens(previous, current) {
    if (!previous) return true;
    const before = previous.extents || { [previous.kind]: previous.px };
    const now = current.extents || { [current.kind]: current.px };
    return Object.entries(now).some(([kind,px]) =>
      !Object.hasOwn(before,kind) || px > before[kind] + threshold);
  }

  function snapshot(targets) {
    const findings = targets.map(measure).filter(Boolean);
    const root = doc.documentElement;
    return { findings, pageOverflow: Math.max(0, root.scrollWidth - root.clientWidth) };
  }

  function diff(original, current) {
    const prior = new Map(original.findings.map(f => [f.selector, f]));
    const findings = current.findings.filter(f => worsens(prior.get(f.selector), f));
    return { findings, pageOverflow: current.pageOverflow,
      pageDelta: Math.max(0, current.pageOverflow - original.pageOverflow) };
  }

  function run({ scenario = 'name', selector = '', limit = 60, text = '' } = {}) {
    reset();
    const pack = cases.find(c => c.id === scenario);
    if (!pack) throw new Error('Unknown scenario.');
    if (scenario === 'custom' && (typeof text !== 'string' || !text.trim() || text.length > 2000)) {
      throw new Error('Enter 1–2000 characters of custom text.');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 300) throw new Error('Limit must be between 1 and 300.');
    try {
      const { targets, limited } = collect(selector.trim(), limit);
      if (!targets.length) throw new Error('No visible text found. Select a heading, label or text container.');
      const baseline = snapshot(targets);
      targets.forEach(t => mutate(t, pack, text));
      const reference = scenario === 'original' ? { findings: [], pageOverflow: 0 } : baseline;
      const stressed = diff(reference, snapshot(targets));
      const result = { scenario, width: win.innerWidth, tested: targets.length, limited, baseline, stressed };
      active = { result, reference, targets, values: targets.map(t => t.node.data) };
      return result;
    } catch (error) {
      reset();
      throw error;
    }
  }

  // Start with a permissive wrapping recipe, then remove declarations one by one.
  // A proposal must fully clear at least one target with no new measured losses.
  function recipes(target, issue) {
    const { el } = target;
    const rules = [];
    const add = (node, prop, value) => {
      const address = selectorFor(node);
      if (address && !rules.some(r => r[0] === address && r[1] === prop)) {
        const physical = { 'block-size':'height', 'max-block-size':'max-height',
          'min-inline-size':'min-width', 'max-inline-size':'max-width' };
        const inline = node.style.getPropertyValue(prop) || node.style.getPropertyValue(physical[prop] || prop);
        rules.push([address, prop, value + (inline ? ' !important' : '')]);
      }
    };
    add(el, 'overflow-wrap', 'anywhere');
    add(el, 'white-space', 'normal');
    if (issue.kind === 'clip-y' || issue.extents?.['clip-y']) {
      add(el, 'line-height', 'normal');
    }
    for (let box = el, level = 0; box && box !== doc.body && level < 6; box = box.parentElement, level++) {
      const st = styles(box);
      const parent = box.parentElement;
      if (parent && /flex|grid/.test(styles(parent).display)) add(box, 'min-inline-size', '0');
      if (st.display !== 'inline' && (box === el || selectorFor(box) === issue.boundary || /hidden|clip/.test(st.overflowY))) {
        add(box, 'max-inline-size', '100%');
        add(box, 'block-size', 'auto');
        if (st.maxBlockSize !== 'none') add(box, 'max-block-size', 'none');
      }
      if (st.display.includes('flex') && st.flexWrap === 'nowrap') add(box, 'flex-wrap', 'wrap');
    }
    return rules;
  }

  function cssText(rules) {
    const groups = new Map();
    for (const [sel, prop, val] of rules) {
      if (!groups.has(sel)) groups.set(sel, new Map());
      groups.get(sel).set(prop, val);
    }
    return Array.from(groups, ([sel, props]) =>
      sel + ' {\n' + Array.from(props, ([k, v]) => '  ' + k + ': ' + v + ';').join('\n') + '\n}'
    ).join('\n\n');
  }

  function repair({ budget = 40 } = {}) {
    if (!active) throw new Error('Run a scenario before trying a repair.');
    verify();
    const { result, reference, targets } = active;
    if (result.repair) return result.repair;
    if (!Number.isInteger(budget) || budget < 1 || budget > 120) throw new Error('Invalid repair budget.');
    sheet = doc.createElement('style');
    sheet.setAttribute('data-crashtext-fix', '');
    const container = doc.querySelector('body style, body link[rel=stylesheet]') ? doc.body : doc.head;
    container.append(sheet);
    let accepted = [];
    let best = result.stressed;
    let attempts = 0;
    const tryRules = rules => {
      sheet.textContent = cssText(rules);
      attempts++;
      return diff(reference, snapshot(targets));
    };
    function holds(now, previous) {
      if (now.pageOverflow > previous.pageOverflow + threshold) return false;
      return now.findings.every(f => previous.findings.some(old =>
        f.selector === old.selector && !worsens(old, f)));
    }
    try {
      for (const f of result.stressed.findings) {
        if (attempts >= budget || f.review || !best.findings.some(g => g.selector === f.selector)) continue;
        const target = targets.find(t => t.selector === f.selector);
        let extra = recipes(target, f);
        let trial = tryRules([...accepted, ...extra]);
        if (!holds(trial, best) || trial.findings.some(g => g.selector === f.selector)) {
          sheet.textContent = cssText(accepted);
          continue;
        }
        for (let i = extra.length - 1; i >= 0 && attempts < budget; i--) {
          const simpler = extra.filter((_, pos) => pos !== i);
          const probe = tryRules([...accepted, ...simpler]);
          if (holds(probe, trial)) { extra = simpler; trial = probe; }
        }
        accepted.push(...extra);
        sheet.textContent = cssText(accepted);
        best = trial;
      }
      const after = diff(reference, snapshot(targets));
      const cleared = result.stressed.findings.length - after.findings.length;
      if (!accepted.length || cleared <= 0 || !holds(after, result.stressed)) {
        sheet.remove();
        result.repair = { css: '', cleared: 0, attempts, after: diff(reference, snapshot(targets)) };
      } else {
        result.repair = { css: sheet.textContent, cleared, attempts, after };
      }
      return result.repair;
    } catch (err) {
      sheet.remove();
      throw err;
    }
  }

  function verify() {
    if (!active) throw new Error('No active test.');
    const { targets, reference, result, values } = active;
    const current = diff(reference, snapshot(targets));
    const expected = result.repair?.after || result.stressed;
    if (targets.some((t, i) => t.node.data !== values[i]) ||
        JSON.stringify(current) !== JSON.stringify(expected) || win.innerWidth !== result.width) {
      throw new Error('Text or layout changed during measurement. Retry after the page settles.');
    }
    return true;
  }

  return { cases, selectorFor, run, repair, reset, verify, worsens };
}
