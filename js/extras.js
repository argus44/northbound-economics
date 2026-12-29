// Northbound Economics: hero pulse gauge, live ticker, theme toggle, command palette,
// scroll reveal and the interactive Tools (personal inflation, renewal payment, then-vs-now).
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const lab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Count a number up from 0 (or from its last value) to v.
  const countUp = (node, v, fmt, ms = 900) => {
    const from = node._v || 0; node._v = v;
    if (reduce) { node.textContent = fmt(v); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); node.textContent = fmt(from + (v - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  // ---------- Theme toggle ----------
  const root = document.documentElement;
  const saved = (() => { try { return localStorage.getItem('nb-theme'); } catch (e) { return null; } })();
  if (saved) root.dataset.theme = saved;
  const themeBtn = $('#nb-theme');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  const paintBtn = () => { if (themeBtn) { themeBtn.textContent = isDark() ? '☀' : '☾'; themeBtn.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode'); } };
  paintBtn();
  if (themeBtn) themeBtn.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('nb-theme', root.dataset.theme); } catch (e) { /* private mode */ }
    paintBtn(); dash.redrawVisible();
  });

  // ---------- Hero: economic pulse gauge ----------
  dash.draw('hero-pulse', (box) => {
    const sc = dash.data('scorecard'); if (sc.status !== 'ok') return;
    const latest = sc.data.filter((r) => r.latest && r.dir !== 0);
    if (!latest.length) return;
    const mean = latest.reduce((s, r) => s + r.score, 0) / latest.length;
    const score = Math.max(0, Math.min(100, Math.round(50 + mean * 25)));
    const word = score >= 65 ? 'Strong' : score >= 55 ? 'Firm' : score >= 45 ? 'Steady' : score >= 35 ? 'Soft' : 'Weak';
    const better = latest.filter((r) => r.score > 0.25).length, worse = latest.filter((r) => r.score < -0.25).length;
    box.classList.remove('dash-skeleton'); box.replaceChildren();
    const W = 220, H = 132, R = 92, cx = W / 2, cy = 112;
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('class', 'nb-gauge').attr('role', 'img').attr('aria-label', 'Economic pulse ' + score + ' out of 100, ' + word);
    const arc = d3.arc().innerRadius(R - 16).outerRadius(R).cornerRadius(8);
    const a0 = -Math.PI / 2, a1 = Math.PI / 2;
    const defs = svg.append('defs'); const g = defs.append('linearGradient').attr('id', 'nbg').attr('x1', '0%').attr('x2', '100%');
    [['0%', '#c0392b'], ['50%', '#e0b44c'], ['100%', '#2e9d6a']].forEach(([o, c]) => g.append('stop').attr('offset', o).attr('stop-color', c));
    svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('d', arc({startAngle: a0, endAngle: a1})).attr('class', 'nb-gauge-track');
    const val = svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('fill', 'url(#nbg)');
    const ang = a0 + (a1 - a0) * score / 100;
    if (reduce) val.attr('d', arc({startAngle: a0, endAngle: ang}));
    else val.transition().duration(1200).ease(d3.easeCubicOut).attrTween('d', () => { const i = d3.interpolate(a0, ang); return (t) => arc({startAngle: a0, endAngle: i(t)}); });
    const num = svg.append('text').attr('x', cx).attr('y', cy - 18).attr('text-anchor', 'middle').attr('class', 'nb-gauge-num').text('0');
    svg.append('text').attr('x', cx).attr('y', cy + 2).attr('text-anchor', 'middle').attr('class', 'nb-gauge-word').text(word);
    countUp(num.node(), score, (v) => String(Math.round(v)), 1200);
    const p = el('p', 'nb-gauge-note'); p.append(el('b', 'tr-good', better + ' better'), ' · ', el('b', 'tr-bad', worse + ' worse'), ' than normal, of ' + latest.length + ' indicators');
    box.appendChild(p);
  });

  // ---------- Hero: three big numbers ----------
  dash.draw('hero-kpis', (box) => {
    const h = dash.data('headline'); if (h.status !== 'ok') return;
    const get = (m) => h.data.find((r) => r.metric === m) || {};
    const items = [
      ['Inflation', get('cpi').change, (v) => v.toFixed(1) + '%', 'on a year, ' + (get('cpi').latest_month_label || ''), 'prices'],
      ['Unemployment', get('urate').latest, (v) => v.toFixed(1) + '%', (get('urate').latest_month_label || ''), 'unemployment'],
      ['Policy rate', get('policy').latest, (v) => v.toFixed(2) + '%', 'Bank of Canada', 'rates'],
      ['Loonie', get('loonie').latest, (v) => v.toFixed(1) + '¢', 'US cents', 'rates'],
    ];
    box.classList.remove('dash-skeleton'); box.replaceChildren();
    items.forEach(([name, v, fmt, sub, tab]) => {
      if (v == null) return;
      const c = el('button', 'nb-kpi2'); c.type = 'button'; c.addEventListener('click', () => goTab(tab));
      c.appendChild(el('span', 'nb-kpi2-l', name));
      const n = el('b', 'nb-kpi2-n', fmt(0)); c.appendChild(n);
      c.appendChild(el('span', 'nb-kpi2-s', sub));
      box.appendChild(c); countUp(n, v, fmt);
    });
  });

  dash.draw('hero-take', (box) => {
    const v = dash.data('view'); if (v.status !== 'ok') return;
    box.classList.remove('dash-skeleton'); box.replaceChildren();
    const a = el('button', 'nb-take'); a.type = 'button';
    a.append(el('span', 'nb-take-l', 'Our take · ' + (v.data.as_of || '')), el('span', 'nb-take-h', v.data.headline), el('span', 'nb-take-go', 'Read the briefing →'));
    a.addEventListener('click', () => goTab('briefing'));
    box.appendChild(a);
  });

  // ---------- Ticker of the latest moves ----------
  dash.draw('ticker', (box) => {
    const d = dash.data('changes'); if (d.status !== 'ok') return;
    box.replaceChildren();
    const track = el('div', 'nb-ticker-track');
    const make = () => d.data.forEach((r) => {
      const g = Math.sign(r.change) * r.dir; const up = r.change > 0;
      const it = el('span', 'nb-tick' + (g > 0 ? ' good' : g < 0 ? ' bad' : ''));
      it.append(el('i', null, up ? '▲' : r.change < 0 ? '▼' : '■'), el('b', null, r.label), ' ' + (r.change > 0 ? '+' : '') + (r.unit === 'pts' ? r.change + ' pts' : r.change.toFixed(1) + '%') + ' ', el('em', null, r.month_label));
      track.appendChild(it);
    });
    make(); make();
    track.style.animationDuration = Math.max(30, d.data.length * 5) + 's';
    box.appendChild(track);
  });

  // ---------- Navigation helpers ----------
  const goTab = (id, target) => {
    const b = $(`.tr-tab[data-tab="${id}"]`); if (b) b.click();
    setTimeout(() => {
      const t = target || $('.tr-bar');
      if (t) t.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
      if (target) { target.classList.add('nb-flash'); setTimeout(() => target.classList.remove('nb-flash'), 1600); }
    }, 60);
  };

  // ---------- Command palette (press / or Ctrl/Cmd+K) ----------
  const pal = $('#nb-pal'), palIn = $('#nb-pal-in'), palList = $('#nb-pal-list');
  let items = [], cur = 0;
  const buildItems = () => {
    items = [];
    $$('.tr-tab').forEach((t) => items.push({label: t.textContent.trim(), hint: 'Section', run: () => goTab(t.dataset.tab)}));
    $$('.tr-sec').forEach((s) => $$('.tr-card h3, .nb-kpi h3', s).forEach((h) => { const card = h.closest('.tr-card, .nb-kpi'); const tab = $(`.tr-tab[data-tab="${s.id}"]`); items.push({label: h.textContent.trim(), hint: tab ? tab.textContent.trim() : s.id, run: () => goTab(s.id, card)}); }));
    items.push({label: 'Download the briefing (PDF)', hint: 'File', run: () => window.open('data/briefing.pdf', '_blank', 'noopener')});
    items.push({label: 'Switch light / dark mode', hint: 'Display', run: () => themeBtn && themeBtn.click()});
  };
  const score = (q, s) => { s = s.toLowerCase(); if (!q) return 1; if (s.includes(q)) return 2 - s.indexOf(q) / 100; let i = 0; for (const ch of s) if (ch === q[i]) i++; return i === q.length ? 0.5 : 0; };
  const render = () => {
    const q = palIn.value.trim().toLowerCase();
    const res = items.map((it) => ({it, s: score(q, it.label + ' ' + it.hint)})).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 9);
    cur = Math.min(cur, Math.max(0, res.length - 1));
    palList.replaceChildren();
    if (!res.length) palList.appendChild(el('li', 'nb-pal-empty', 'No matches'));
    res.forEach((x, i) => { const li = el('li', i === cur ? 'on' : ''); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === cur)); li.append(el('span', null, x.it.label), el('em', null, x.it.hint)); li.addEventListener('mousedown', (e) => { e.preventDefault(); close(); x.it.run(); }); palList.appendChild(li); });
    palList._res = res;
  };
  const open = () => { buildItems(); pal.hidden = false; palIn.value = ''; cur = 0; render(); palIn.focus(); };
  const close = () => { pal.hidden = true; };
  if (pal) {
    $$('[data-pal]').forEach((b) => b.addEventListener('click', open));
    pal.addEventListener('mousedown', (e) => { if (e.target === pal) close(); });
    palIn.addEventListener('input', () => { cur = 0; render(); });
    palIn.addEventListener('keydown', (e) => {
      const res = palList._res || [];
      if (e.key === 'ArrowDown') { cur = Math.min(res.length - 1, cur + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { cur = Math.max(0, cur - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter' && res[cur]) { close(); res[cur].it.run(); }
      else if (e.key === 'Escape') close();
    });
    document.addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); pal.hidden ? open() : close(); }
    });
  }

  // ---------- Scroll reveal ----------
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('nb-in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -40px 0px'});
    const watch = () => $$('.tr-card:not(.nb-rv), .nb-kpi:not(.nb-rv)').forEach((c) => { if (c.closest('[hidden]')) return; c.classList.add('nb-rv'); io.observe(c); });
    watch(); $$('.tr-tab').forEach((t) => t.addEventListener('click', () => setTimeout(watch, 30)));
  }

  // ---------- Tools ----------
  const latestYoy = (rows, col) => {
    const ok = rows.filter((r) => r[col] != null); const L = ok[ok.length - 1]; if (!L) return null;
    const prev = rows.find((r) => r.month === TR.sh(L.month, -12)); return prev && prev[col] ? {v: (L[col] / prev[col] - 1) * 100, m: L.month} : null;
  };

  // Personal inflation calculator
  const PI = {housing: 'rent', w: {house: 30, food: 15, gas: 8}};
  dash.draw('tool-infl', (box) => {
    const rows = TR.num('nat'); if (!rows) return;
    box.classList.remove('dash-skeleton');
    const H = {rent: ['Rent', 'cpi_rent'], own: ['Mortgage interest', 'cpi_mort'], outright: ['Shelter (owned outright)', 'cpi_shel']};
    const parts = () => [
      ['house', H[PI.housing][0], H[PI.housing][1], PI.w.house],
      ['food', 'Food', 'cpi_food', PI.w.food],
      ['gas', 'Gasoline', 'cpi_gas', PI.w.gas],
      ['other', 'Everything else', 'cpi_core', Math.max(0, 100 - PI.w.house - PI.w.food - PI.w.gas)],
    ];
    if (!box._built) {
      box._built = true; box.replaceChildren();
      const form = el('div', 'nb-tool-form');
      const seg = el('div', 'nb-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Your housing');
      Object.entries(H).forEach(([k, [l]]) => { const b = el('button', null, k === 'rent' ? 'I rent' : k === 'own' ? 'I have a mortgage' : 'I own outright'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.k = k; b.addEventListener('click', () => { PI.housing = k; dash.draw('tool-infl'); }); seg.appendChild(b); });
      form.appendChild(seg);
      [['house', 'Housing', 0, 60], ['food', 'Food', 0, 40], ['gas', 'Gasoline', 0, 30]].forEach(([k, l, lo, hi]) => {
        const row = el('label', 'nb-slider'); const t = el('span', null, l); const out = el('b', null, PI.w[k] + '%');
        const inp = el('input'); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.value = PI.w[k]; inp.setAttribute('aria-label', l + ' share of your spending');
        inp.addEventListener('input', () => { PI.w[k] = +inp.value; const over = PI.w.house + PI.w.food + PI.w.gas - 100; if (over > 0) { PI.w[k] -= over; inp.value = PI.w[k]; } out.textContent = PI.w[k] + '%'; dash.draw('tool-infl'); });
        row.append(t, inp, out); form.appendChild(row);
      });
      form.appendChild(el('p', 'nb-tool-fine', 'Share of your monthly spending. Whatever is left goes to “everything else”, which follows prices excluding food and energy.'));
      const res = el('div', 'nb-tool-res');
      box.append(form, res);
    }
    $$('.nb-seg button', box).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.k === PI.housing)));
    const P = parts().map(([k, l, c, w]) => { const y = latestYoy(rows, c); return {k, l, w, y: y ? y.v : 0, m: y && y.m}; });
    const mine = P.reduce((s, p) => s + p.w * p.y, 0) / 100;
    const off = latestYoy(rows, 'cpi');
    const res = $('.nb-tool-res', box); res.replaceChildren();
    const big = el('div', 'nb-tool-big'); const n = el('b', mine > (off ? off.v : 0) ? 'tr-bad' : 'tr-good', '0.0%'); big.append(el('span', null, 'Your inflation rate'), n, el('em', null, off ? 'Official CPI: ' + off.v.toFixed(1) + '% (' + lab(off.m) + ')' : ''));
    res.appendChild(big); countUp(n, mine, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%', 600);
    const bars = el('div', 'nb-contrib'); const mx = Math.max(...P.map((p) => Math.abs(p.y)), 1);
    P.forEach((p) => { const r = el('div', 'nb-contrib-r'); const bar = el('i', p.y >= 0 ? 'up' : 'dn'); bar.style.width = (Math.abs(p.y) / mx * 100) + '%'; r.append(el('span', null, p.l + ' · ' + p.w + '%'), el('div', 'nb-contrib-b', null), el('b', null, (p.y > 0 ? '+' : '') + p.y.toFixed(1) + '%')); r.children[1].appendChild(bar); bars.appendChild(r); });
    res.appendChild(bars);
    res.appendChild(el('p', 'nb-tool-fine', 'Price change on a year earlier for each part of your budget, weighted by your shares. Source: Statistics Canada, table 18-10-0004-01.'));
  });

  // Mortgage renewal calculator
  const MR = {bal: 400000, now: 3.9, next: null, yrs: 20};
  const pmt = (P, a, yrs) => { const i = Math.pow(1 + a / 200, 1 / 6) - 1; const N = yrs * 12; return i ? P * i / (1 - Math.pow(1 + i, -N)) : P / N; };
  dash.draw('tool-mort', (box) => {
    const rates = TR.num('rates'); if (!rates) return;
    box.classList.remove('dash-skeleton');
    const last = [...rates].reverse().find((r) => r.mort5 != null);
    if (MR.next == null) MR.next = last ? last.mort5 : 5;
    if (!box._built) {
      box._built = true; box.replaceChildren();
      const form = el('div', 'nb-tool-form');
      const add = (k, l, lo, hi, st, f) => { const row = el('label', 'nb-slider'); const out = el('b', null, f(MR[k])); const inp = el('input'); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.step = st; inp.value = MR[k]; inp.setAttribute('aria-label', l); inp.addEventListener('input', () => { MR[k] = +inp.value; out.textContent = f(MR[k]); dash.draw('tool-mort'); }); row.append(el('span', null, l), inp, out); form.appendChild(row); };
      add('bal', 'Balance at renewal', 50000, 1500000, 5000, (v) => '$' + d3.format(',')(v));
      add('now', 'Your current rate', 0.5, 9, 0.05, (v) => v.toFixed(2) + '%');
      add('next', 'Rate at renewal', 0.5, 9, 0.05, (v) => v.toFixed(2) + '%');
      add('yrs', 'Years left to pay', 5, 30, 1, (v) => v + ' years');
      form.appendChild(el('p', 'nb-tool-fine', 'Starts at today’s posted 5-year rate (' + (last ? last.mort5.toFixed(2) + '%, ' + lab(last.month) : 'n/a') + '). Most borrowers get a lower contract rate, so change it to your offer.'));
      box.append(form, el('div', 'nb-tool-res'));
    }
    const a = pmt(MR.bal, MR.now, MR.yrs), b = pmt(MR.bal, MR.next, MR.yrs), d = b - a;
    const res = $('.nb-tool-res', box); res.replaceChildren();
    const big = el('div', 'nb-tool-big'); const n = el('b', d > 0 ? 'tr-bad' : 'tr-good', '$0');
    big.append(el('span', null, d >= 0 ? 'Your payment goes up by' : 'Your payment goes down by'), n, el('em', null, 'a month · ' + (d >= 0 ? '+' : '−') + '$' + d3.format(',.0f')(Math.abs(d) * 12) + ' a year'));
    res.appendChild(big); countUp(n, Math.abs(d), (v) => '$' + d3.format(',.0f')(v), 600);
    const mx = Math.max(a, b);
    const cmp = el('div', 'nb-cmp');
    [['Now', a, MR.now], ['At renewal', b, MR.next]].forEach(([l, v, r]) => { const row = el('div', 'nb-cmp-r'); const bar = el('i', l === 'Now' ? 'a' : 'b'); bar.style.width = (v / mx * 100) + '%'; row.append(el('span', null, l + ' · ' + r.toFixed(2) + '%'), el('div', 'nb-contrib-b'), el('b', null, '$' + d3.format(',.0f')(v))); row.children[1].appendChild(bar); cmp.appendChild(row); });
    res.appendChild(cmp);
    res.appendChild(el('p', 'nb-tool-fine', 'Monthly payment, Canadian semi-annual compounding, same years left. An estimate, not a quote.'));
  });

  // Then vs now: what $100 from January 2020 costs today
  const TN = {col: 'cpi'};
  dash.draw('tool-then', (box) => {
    const rows = TR.num('nat'); if (!rows) return;
    box.classList.remove('dash-skeleton');
    const C = [['cpi', 'Everything (all items)', '🛒'], ['cpi_food', 'Food', '🥖'], ['cpi_rest', 'Restaurant meals', '🍽'], ['cpi_rent', 'Rent', '🏠'], ['cpi_shel', 'Shelter', '🔑'], ['cpi_gas', 'Gasoline', '⛽'], ['cpi_trans', 'Transportation', '🚌'], ['cpi_mort', 'Mortgage interest', '🏦']];
    if (!box._built) {
      box._built = true; box.replaceChildren();
      const chips = el('div', 'nb-then-chips');
      C.forEach(([k, l, ic]) => { const b = el('button', null, ic + ' ' + l); b.type = 'button'; b.dataset.k = k; b.addEventListener('click', () => { TN.col = k; dash.draw('tool-then'); }); chips.appendChild(b); });
      box.append(chips, el('div', 'nb-then-res'));
    }
    $$('.nb-then-chips button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === TN.col)));
    const base = rows.find((r) => r.month === '2020-01'); const L = [...rows].reverse().find((r) => r[TN.col] != null);
    const v = base && L ? 100 * L[TN.col] / base[TN.col] : null;
    const res = $('.nb-then-res', box); res.replaceChildren();
    if (v == null) return;
    const c = C.find((x) => x[0] === TN.col);
    const big = el('div', 'nb-then-big'); const n = el('b', null, '$100');
    big.append(el('span', 'nb-then-ic', c[2]), el('span', null, '$100 of ' + c[1].toLowerCase() + ' in January 2020 costs'), n, el('em', null, 'in ' + lab(L.month) + ' · ' + (v >= 100 ? '+' : '') + (v - 100).toFixed(1) + '%'));
    res.appendChild(big); countUp(n, v, (x) => '$' + x.toFixed(2), 700);
    // small spark of the path
    const pts = rows.filter((r) => r.month >= '2020-01' && r[TN.col] != null).map((r) => ({d: TR.P(r.month), y: 100 * r[TN.col] / base[TN.col]}));
    const W = Math.max(260, res.clientWidth || 360), Hh = 70;
    const x = d3.scaleUtc().domain(d3.extent(pts, (p) => p.d)).range([4, W - 4]); const y = d3.scaleLinear().domain(d3.extent(pts.map((p) => p.y).concat([100]))).nice().range([Hh - 4, 4]);
    const svg = d3.select(res).append('svg').attr('width', W).attr('height', Hh).attr('class', 'nb-then-spark').attr('aria-hidden', 'true');
    svg.append('line').attr('x1', 4).attr('x2', W - 4).attr('y1', y(100)).attr('y2', y(100)).attr('class', 'ref');
    svg.append('path').attr('d', d3.area().x((p) => x(p.d)).y0(y(100)).y1((p) => y(p.y))(pts)).attr('class', 'area');
    svg.append('path').attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.y))(pts)).attr('class', 'line');
  });

  window.NB = window.NB || {}; NB.goTab = goTab;
})();
