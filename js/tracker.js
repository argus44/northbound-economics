window.TR = {state: {}, range: 'all', pm: 'emp', pmap: 'emp_chg', sel: null, charts: [], cache: {}};
TR.EVENTS = [{from: '2020-03', to: '2020-05', label: 'COVID shutdowns'}, {at: '2022-03', label: 'Rate hikes begin'}, {at: '2024-06', label: 'Rate cuts begin'}];
TR.P = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1));
TR.sh = (m, d) => { const t = +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1 + d; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
TR.sgn = (v) => (v > 0 ? '+' : '') + v.toFixed(1);
TR.KEYS = new Set(['month', 'geo', 'quarter', 'year']);
TR.num = (id) => {
  const d = dash.data(id);
  if (d.status !== 'ok') return null;
  const c = TR.cache[id];
  if (c && c.src === d.data) return c.rows;
  const rows = d.data.map((r) => { const o = {}; for (const key in r) o[key] = TR.KEYS.has(key) ? r[key] : (r[key] === '' || r[key] == null ? null : +r[key]); return o; });
  if (rows.length && rows[0].quarter) rows.forEach((r) => { r.month = r.quarter.slice(0, 4) + '-' + String((+r.quarter.slice(6)) * 3 - 2).padStart(2, '0'); });
  if (rows.length && rows[0].year) rows.forEach((r) => { r.month = r.year + '-10'; });
  TR.cache[id] = {src: d.data, rows};
  return rows;
};
TR.merge = (ids) => {
  const m = new Map();
  ids.forEach((id) => (TR.num(id) || []).forEach((r) => { const o = m.get(r.month) || {month: r.month}; for (const k in r) if (o[k] == null) o[k] = r[k]; m.set(r.month, o); }));
  const keys = [...m.keys()].sort();
  if (!keys.length) return [];
  const out = []; for (let t = keys[0]; t <= keys[keys.length - 1]; t = TR.sh(t, 1)) out.push(m.get(t) || {month: t});
  return out;
};
TR.good = (m, v) => {
  if (m === 'cpi' || m === 'core' || m === 'cpi_edm') return v >= 1 && v <= 3 ? 1 : -1;
  const dir = {spend: 1, realret: 1, emp: 1, urate: -1, biz: 1, biz_accf: 1, ei: -1, gdp: 1, realwage: 1, hs: 1, w_low: 1, w_high: 1, mort5: -1, loonie: 1, exp_us: 1, exp_all: 1, ins: -1, ins_ab: -1, ins_bus: -1, debt: -1, dsr: -1, edm_ur: -1, cgy_ur: -1, ab_ur: -1, edm_emp: 1, rent_edm: -1, rent_cgy: -1, hs_edm: 1}[m] || 0;
  return Math.sign(v) * dir;
};
TR.msg = (el, t) => { const p = document.createElement('p'); p.className = 'tr-msg'; p.textContent = t; el.replaceChildren(p); };
TR.series = (rows, val, mode, start, last) => {
  const idx = new Map(rows.map((r, i) => [r.month, i]));
  const bi = idx.get('2020-01');
  const b = bi != null ? val(rows[bi]) : null;
  return rows.filter((r) => r.month >= start && r.month <= last).map((r) => {
    let y = val(r);
    if (y != null && mode === 'index') y = b ? (y / b - 1) * 100 : null;
    else if (y != null && mode === 'yoy') { const pr = rows[idx.get(r.month) - 12]; const p = pr ? val(pr) : null; y = p ? (y / p - 1) * 100 : null; }
    return {m: r.month, d: TR.P(r.month), y};
  });
};
TR.chart = function (el, cfg) {
  const on = TR.state[cfg.id] || new Set();
  const rows = cfg.rows;
  const fm = cfg.xfmt || d3.utcFormat('%b %Y');
  const ser = cfg.series.map((s, i) => ({...s, color: dash.colors[i % dash.colors.length]})).filter((s) => on.has(s.k));
  if (!ser.length) { TR.msg(el, 'Pick at least one series above.'); return; }
  const val = (s) => (r) => { const v = s.v ? s.v(r) : r[s.k]; return v == null || Number.isNaN(v) ? null : v; };
  let last = null;
  rows.forEach((r) => { if (r.month >= '2020-01' && ser.some((s) => val(s)(r) != null)) last = r.month; });
  if (!last) { TR.msg(el, 'No data for these series.'); return; }
  const start = TR.range === 'all' ? '2020-01' : TR.sh(last, TR.range === '2y' ? -23 : -11);
  const S = ser.map((s) => ({...s, pts: TR.series(rows, val(s), cfg.mode, start, last).filter((p) => !cfg.sparse || p.y != null)}));
  const ys = S.flatMap((s) => s.pts.map((p) => p.y)).filter((v) => v != null);
  if (!ys.length) { TR.msg(el, 'No data in this period.'); return; }
  let lo = d3.min(ys), hi = d3.max(ys);
  if (cfg.mode !== 'level' || cfg.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const pad = (hi - lo) * 0.04 || 1;
  const W = Math.max(el.clientWidth, 280), H = cfg.h || 320, mb = 26, mt = 24;
  const pctf = (v) => TR.sgn(v) + '%';
  const fmtv = cfg.mode === 'level' ? cfg.fmt : (v) => (v > 0 ? '+' : '') + v + '%';
  const fmtt = cfg.mode === 'level' ? (cfg.tfmt || cfg.fmt) : pctf;
  TR.last = TR.last || {};
  TR.last[cfg.id] = {aria: cfg.aria, mode: cfg.mode, fmtt, series: S.map((s) => ({label: s.label, pts: s.pts.map((p) => [p.m, p.y])}))};
  const y = d3.scaleLinear().domain([lo - pad, hi + pad]).nice().range([H - mb, mt]);
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', cfg.aria + ': ' + ser.map((s) => s.label).join(', '));
  const showLabels = W >= 420;
  const ends = S.map((s) => { const p = [...s.pts].reverse().find((q) => q.y != null); return p ? {s, p, text: fmtt(p.y)} : null; }).filter(Boolean);
  let mr = 14;
  if (showLabels) { const meas = svg.append('text').attr('class', 'tr-endlab'); mr = (d3.max(ends, (e) => { meas.text(e.text); return meas.node().getComputedTextLength(); }) || 0) + 18; meas.remove(); }
  const grid = svg.append('g');
  const gy = svg.append('g').attr('class', 'tr-axis').call(d3.axisLeft(y).ticks(5).tickFormat(fmtv).tickSize(0));
  const lw = d3.max(gy.selectAll('text').nodes(), (nd) => nd.getComputedTextLength()) || 30;
  const ml = lw + 14;
  gy.attr('transform', 'translate(' + (ml - 8) + ',0)');
  gy.select('.domain').remove();
  grid.selectAll('line').data(y.ticks(5)).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', (d) => y(d)).attr('y2', (d) => y(d)).style('stroke', 'var(--cds-chart-grid)');
  const x = d3.scaleUtc().domain([TR.P(start), TR.P(last)]).range([ml, W - mr]);
  const ann = svg.append('g');
  TR.EVENTS.forEach((ev) => {
    const a = ev.from || ev.at, b = ev.to || ev.at;
    if (b < start || a > last) return;
    const x0 = x(TR.P(a < start ? start : a)), x1 = x(TR.P(b > last ? last : b));
    if (ev.from) ann.append('rect').attr('x', x0).attr('y', mt).attr('width', Math.max(2, x1 - x0)).attr('height', H - mb - mt).style('fill', 'var(--color-fg)').style('opacity', 0.06);
    else ann.append('line').attr('x1', x0).attr('x2', x0).attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '2 3');
    if (W >= 520) ann.append('text').attr('class', 'tr-ann').attr('x', x0 + 3).attr('y', mt - 8).text(ev.label);
  });
  const span = d3.utcMonth.count(TR.P(start), TR.P(last));
  const xa = d3.axisBottom(x).tickSizeOuter(0).tickSize(4);
  if (span > 30) { const every = (W - ml - mr) / (span / 12) < 50 ? 2 : 1; xa.ticks(d3.utcYear.every(every)).tickFormat(d3.utcFormat('%Y')); }
  else xa.ticks(Math.max(2, Math.floor((W - ml - mr) / 90))).tickFormat(d3.utcFormat('%b %Y'));
  svg.append('g').attr('class', 'tr-axis').attr('transform', 'translate(0,' + (H - mb) + ')').call(xa);
  if (cfg.mode !== 'level') svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3');
  if (cfg.ref != null && cfg.ref >= y.domain()[0] && cfg.ref <= y.domain()[1]) svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y(cfg.ref)).attr('y2', y(cfg.ref)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3');
  const line = d3.line().defined((p) => p.y != null).x((p) => x(p.d)).y((p) => y(p.y));
  if (S.length === 1) { const area = d3.area().defined((p) => p.y != null).x((p) => x(p.d)).y0(y(Math.max(y.domain()[0], 0))).y1((p) => y(p.y)); svg.append('path').attr('d', area(S[0].pts)).style('fill', S[0].color).style('opacity', 0.12); }
  S.forEach((s, i) => svg.append('path').attr('d', line(s.pts)).attr('fill', 'none').style('stroke', s.color).attr('stroke-width', i === 0 ? 2.5 : 1.75).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round'));
  if (cfg.sparse) S.forEach((s) => svg.append('g').selectAll('circle').data(s.pts.filter((p) => p.y != null)).join('circle').attr('cx', (p) => x(p.d)).attr('cy', (p) => y(p.y)).attr('r', 2.5).style('fill', s.color));
  if (showLabels) {
    const lab = ends.map((e) => ({...e, ty: y(e.p.y)})).sort((a, b) => a.ty - b.ty);
    for (let i = 1; i < lab.length; i++) if (lab[i].ty - lab[i - 1].ty < 14) lab[i].ty = lab[i - 1].ty + 14;
    const over = lab.length ? lab[lab.length - 1].ty - (H - mb) : 0;
    if (over > 0) lab.forEach((l) => { l.ty -= over; });
    const g = svg.append('g');
    lab.forEach((l) => {
      g.append('circle').attr('cx', x(l.p.d)).attr('cy', y(l.p.y)).attr('r', 3).style('fill', l.s.color);
      g.append('text').attr('class', 'tr-endlab').attr('x', x(l.p.d) + 8).attr('y', l.ty).attr('dy', '0.35em').style('fill', l.s.color).text(l.text);
    });
  }
  const rule = svg.append('line').attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--cds-chart-axis)').style('visibility', 'hidden');
  const dots = svg.append('g');
  const tip = d3.select(el).append('div').attr('class', 'tr-tip').style('display', 'none');
  const dates = [...new Set(S.flatMap((s) => s.pts.map((p) => +p.d)))].sort((a, b) => a - b).map((t) => new Date(t));
  const at = (s, d) => s.pts.find((p) => +p.d === +d);
  svg.append('rect').attr('x', ml).attr('y', mt).attr('width', Math.max(0, W - ml - mr)).attr('height', H - mb - mt).attr('fill', 'transparent').style('touch-action', 'pan-y')
    .on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev);
      const t = x.invert(mx);
      const d = dates[d3.leastIndex(dates, (q) => Math.abs(q - t))];
      const px = x(d);
      rule.attr('x1', px).attr('x2', px).style('visibility', 'visible');
      dots.selectAll('circle').data(S.filter((s) => { const p = at(s, d); return p && p.y != null; })).join('circle').attr('r', 4).attr('cx', px).attr('cy', (s) => y(at(s, d).y)).style('fill', (s) => s.color).style('stroke', 'var(--color-panel)').attr('stroke-width', 1.5);
      tip.style('display', 'block').selectAll('*').remove();
      tip.append('div').attr('class', 'm').text(fm(d));
      S.forEach((s) => { const p = at(s, d); const r = tip.append('div').attr('class', 'r'); const l = r.append('span'); l.append('i').style('background', s.color); l.append('span').text(s.label); r.append('b').text(p && p.y != null ? fmtt(p.y) : 'n/a'); });
      const tw = tip.node().offsetWidth;
      tip.style('left', (px + 12 + tw > W ? Math.max(0, px - 12 - tw) : px + 12) + 'px').style('top', '8px');
    })
    .on('pointerleave', () => { tip.style('display', 'none'); rule.style('visibility', 'hidden'); dots.selectAll('circle').remove(); });
};

const S = (k, label, v) => ({k, label, v});
const ratio = (a, b) => (r) => (r[a] != null && r[b] != null ? r[a] / r[b] : null);
const kfmt = (v) => (v / 1000) + 'K';
const pc = (v) => v + '%';
const pc1 = (v) => v.toFixed(1) + '%';
const pc2 = (v) => v.toFixed(2) + '%';
const bn = (v) => '$' + v + 'B';
const bn1 = (v) => '$' + v.toFixed(1) + 'B';
const qfmt = (d) => 'Q' + (Math.floor(d.getUTCMonth() / 3) + 1) + ' ' + d.getUTCFullYear();
const yfmt = (d) => 'October ' + d.getUTCFullYear();
const GEOS = [['CA', 'Canada'], ['AB', 'Alberta'], ['BC', 'British Columbia'], ['ON', 'Ontario'], ['QC', 'Quebec'], ['MB', 'Manitoba'], ['SK', 'Saskatchewan'], ['NL', 'Newfoundland and Labrador'], ['NS', 'Nova Scotia'], ['NB', 'New Brunswick'], ['PE', 'Prince Edward Island']];
TR.cfg = {
  spend: {draw: 'c-spend', mode: 'index', aria: 'Retail sales, % change since January 2020', series: [S('ret', 'All retail'), S('real', 'All retail, inflation-adjusted', ratio('ret', 'cpi')), S('r_food', 'Food & beverage'), S('r_cloth', 'Clothing & accessories'), S('r_auto', 'Motor vehicles & parts'), S('r_gm', 'General merchandise'), S('r_furn', 'Furniture & electronics'), S('r_hlth', 'Health & personal care'), S('r_gas', 'Gas stations'), S('ecom', 'Online sales')]},
  emp: {draw: 'c-emp', mode: 'index', aria: 'Employment, % change since January 2020', series: [S('emp', 'All workers'), S('w_low', 'Low-wage industries'), S('w_mid', 'Middle-wage industries'), S('w_high', 'High-wage industries'), S('emp_y', 'Age 15 to 24'), S('emp_c', 'Age 25 to 54'), S('emp_o', 'Age 55+'), S('emp_w', 'Women'), S('emp_m', 'Men')]},
  ind: {draw: 'c-ind', mode: 'index', aria: 'Payroll jobs by industry, % change since January 2020', series: [S('ind_accf', 'Accommodation & food'), S('ind_ret', 'Retail'), S('ind_hlth', 'Health care'), S('ind_constr', 'Construction'), S('ind_mfg', 'Manufacturing'), S('ind_prof', 'Professional services'), S('ind_fin', 'Finance & insurance'), S('ind_pub', 'Public administration')]},
  ur: {draw: 'c-ur', mode: 'level', zero: true, fmt: pc, tfmt: pc1, aria: 'Unemployment rate and job vacancy rate', series: [S('urate', 'Unemployment rate'), S('jvr', 'Job vacancy rate')]},
  ei: {draw: 'c-ei', mode: 'level', zero: true, fmt: kfmt, tfmt: (v) => Math.round(v / 1000) + 'K', aria: 'People receiving regular EI benefits', series: [S('ei', 'Regular EI beneficiaries')]},
  jv: {draw: 'c-jv', mode: 'index', aria: 'Job vacancies and payroll jobs, % change since January 2020', series: [S('jv', 'Job vacancies'), S('payroll', 'Payroll jobs')]},
  biz: {draw: 'c-biz', mode: 'index', aria: 'Active businesses, % change since January 2020', series: [S('biz_act', 'All businesses'), S('biz_accf', 'Accommodation & food'), S('biz_ret', 'Retail'), S('biz_constr', 'Construction'), S('biz_prof', 'Professional services'), S('biz_hlth', 'Health care'), S('biz_arts', 'Arts & recreation'), S('biz_mfg', 'Manufacturing'), S('biz_oth', 'Other services')]},
  flow: {draw: 'c-flow', mode: 'level', zero: true, fmt: kfmt, tfmt: d3.format(','), aria: 'Business openings and closures per month', series: [S('biz_open', 'Openings'), S('biz_close', 'Closures')]},
  cpi: {draw: 'c-cpi', mode: 'yoy', aria: 'Consumer prices, % change from a year earlier', series: [S('cpi', 'All items'), S('cpi_core', 'Excluding food & energy'), S('cpi_food', 'Food'), S('cpi_shel', 'Shelter'), S('cpi_rent', 'Rent'), S('cpi_mort', 'Mortgage interest'), S('cpi_rest', 'Restaurants'), S('cpi_trans', 'Transportation'), S('cpi_gas', 'Gasoline'), S('cpi_energy', 'Energy')]},
  wage: {draw: 'c-wage', mode: 'yoy', aria: 'Average weekly earnings and consumer prices, % change from a year earlier', series: [S('awe', 'Average weekly earnings'), S('cpi', 'Consumer prices')]},
  gdp: {draw: 'c-gdp', mode: 'index', aria: 'Real GDP, % change since January 2020', series: [S('gdp', 'All industries'), S('gdp_goods', 'Goods-producing'), S('gdp_serv', 'Services-producing')]},
  hs: {draw: 'c-hs', mode: 'level', zero: true, fmt: (v) => v + 'K', tfmt: (v) => v.toFixed(1) + 'K', aria: 'Housing starts, seasonally adjusted annual rate', series: [S('hs', 'Housing starts (annual rate)')]},
  nhpi: {draw: 'c-nhpi', src: ['mkt'], mode: 'index', aria: 'New home prices, % change since January 2020', series: [S('nhpi', 'Canada'), S('nhpi_edm', 'Edmonton'), S('nhpi_cgy', 'Calgary'), S('nhpi_tor', 'Toronto'), S('nhpi_van', 'Vancouver')]},
  rents: {draw: 'c-rents', src: ['rents'], mode: 'level', sparse: true, fmt: (v) => '$' + d3.format(',')(v), xfmt: yfmt, aria: 'Average two-bedroom rent by city', series: [S('rent_edm', 'Edmonton'), S('rent_cgy', 'Calgary'), S('rent_tor', 'Toronto'), S('rent_van', 'Vancouver'), S('rent_mtl', 'Montréal')]},
  hcost: {draw: 'c-hcost', mode: 'yoy', aria: 'Housing costs in the CPI, % change from a year earlier', series: [S('cpi_rent', 'Rent'), S('cpi_mort', 'Mortgage interest cost'), S('cpi_shel', 'All shelter'), S('cpi', 'All items')]},
  rates: {draw: 'c-rates', src: ['rates', 'mkt'], mode: 'level', zero: true, fmt: pc, tfmt: pc2, aria: 'Interest rates', series: [S('policy', 'Bank of Canada policy rate'), S('prime', 'Prime rate'), S('mort5', '5-year fixed mortgage (posted)'), S('gov10y', '10-year Government of Canada bond')]},
  cad: {draw: 'c-cad', src: ['mkt'], mode: 'level', fmt: (v) => v + '¢', tfmt: (v) => v.toFixed(1) + '¢ US', aria: 'Canadian dollar in US cents', series: [S('cad', 'Canadian dollar (US cents)', (r) => (r.usdcad ? 100 / r.usdcad : null))]},
  energy: {draw: 'c-energy', src: ['mkt'], mode: 'index', aria: 'Energy prices, % change since January 2020', series: [S('bcpi_energy', 'Energy commodities (Bank of Canada index, US$)'), S('rmpi_crude', 'Crude oil & bitumen (raw materials price index)')]},
  debt: {draw: 'c-debt', src: ['hh'], mode: 'level', sparse: true, fmt: pc, tfmt: pc1, xfmt: qfmt, aria: 'Household debt as a share of disposable income', series: [S('debt_income', 'Debt as % of disposable income')]},
  dsr: {draw: 'c-dsr', src: ['hh'], mode: 'level', zero: true, sparse: true, fmt: pc, tfmt: pc2, xfmt: qfmt, aria: 'Debt service ratios', series: [S('dsr', 'All debt payments'), S('dsr_mortgage', 'Mortgage payments')]},
  ins: {draw: 'c-ins', src: ['ins'], mode: 'level', zero: true, fmt: kfmt, tfmt: d3.format(','), aria: 'Insolvency filings per month', series: [S('ins_cons', 'Consumer insolvencies'), S('ins_cons_prop', 'Consumer proposals'), S('ins_cons_bk', 'Consumer bankruptcies'), S('ins_bus', 'Business insolvencies')]},
  trade: {draw: 'c-trade', src: ['mkt'], mode: 'level', zero: true, fmt: bn, tfmt: bn1, aria: 'Exports and imports per month, $ billions', series: [S('exp_all', 'Exports, all countries'), S('exp_us', 'Exports to the US'), S('imp_all', 'Imports, all countries'), S('imp_us', 'Imports from the US')]},
  prod: {draw: 'c-prod', src: ['mkt'], mode: 'level', zero: true, fmt: bn, tfmt: bn1, aria: 'Exports by product, $ billions per month', series: [S('exp_energy', 'Energy'), S('exp_metal', 'Metal & mineral products'), S('exp_auto', 'Motor vehicles & parts'), S('exp_cons', 'Consumer goods'), S('exp_farm', 'Farm, fishing & food'), S('exp_forest', 'Forestry & building materials')]},
  share: {draw: 'c-share', src: ['mkt'], mode: 'level', fmt: pc, tfmt: pc1, aria: 'Share of Canadian exports going to the US', series: [S('share', 'US share of exports', (r) => (r.exp_us != null && r.exp_all ? r.exp_us / r.exp_all * 100 : null))]},
  abur: {draw: 'c-abur', src: ['ab', 'nat'], mode: 'level', zero: true, fmt: pc, tfmt: pc1, aria: 'Unemployment rate, Edmonton, Calgary, Alberta and Canada', series: [S('edm_ur', 'Edmonton'), S('cgy_ur', 'Calgary'), S('ab_ur', 'Alberta'), S('urate', 'Canada')]},
  abemp: {draw: 'c-abemp', src: ['ab', 'nat'], mode: 'index', aria: 'Employment, % change since January 2020', series: [S('edm_emp', 'Edmonton'), S('cgy_emp', 'Calgary'), S('ab_emp', 'Alberta'), S('emp', 'Canada')]},
  abcpi: {draw: 'c-abcpi', src: ['ab'], mode: 'yoy', aria: 'Consumer prices, % change from a year earlier', series: [S('cpi_edm', 'Edmonton'), S('cpi_cgy', 'Calgary'), S('cpi_ab', 'Alberta'), S('cpi_ca', 'Canada')]},
  abhs: {draw: 'c-abhs', src: ['ab'], mode: 'level', zero: true, fmt: (v) => v + 'K', tfmt: (v) => v.toFixed(1) + 'K', aria: 'Housing starts, seasonally adjusted annual rate', series: [S('hs_edm', 'Edmonton'), S('hs_cgy', 'Calgary')]},
  abins: {draw: 'c-abins', src: ['ins'], mode: 'level', zero: true, fmt: (v) => d3.format(',')(v), tfmt: d3.format(','), aria: 'Alberta consumer insolvencies per month', series: [S('ins_cons_ab', 'Alberta consumer insolvencies')]},
  abenergy: {draw: 'c-abenergy', src: ['ab'], mode: 'index', aria: 'Energy prices, % change since January 2020', series: [S('bcpi_energy', 'Energy commodities (US$)')]},
  prov: {draw: 'c-prov', src: ['prov', 'nat'], build: () => {
    const nat = TR.num('nat');
    const byMonth = new Map(nat.map((r) => [r.month, r]));
    const rows = TR.num('prov').map((r) => { const m = byMonth.get(r.month) || {}; return {...r, CA_emp: m.emp ?? null, CA_ur: m.urate ?? null}; });
    const e = TR.pm === 'emp';
    return {mode: e ? 'index' : 'level', zero: true, fmt: pc, tfmt: pc1, aria: e ? 'Employment by province, % change since January 2020' : 'Unemployment rate by province', rows, series: GEOS.map(([g, name]) => S(g, name, (r) => r[g + (e ? '_emp' : '_ur')]))};
  }},
};
Object.entries(TR.cfg).forEach(([id, c]) => {
  TR.charts.push(c.draw);
  dash.draw(c.draw, (el) => {
    const srcs = c.src || ['nat'];
    const st = srcs.map((s) => dash.data(s).status);
    if (st.includes('error')) { el.classList.remove('dash-skeleton'); TR.msg(el, 'This chart could not load its data.'); return; }
    if (st.some((s) => s !== 'ok')) return;
    el.classList.remove('dash-skeleton');
    const cfg = c.build ? c.build() : {...c, rows: srcs.length === 1 ? TR.num(srcs[0]) : TR.merge(srcs)};
    TR.chart(el, {...cfg, id});
  });
});

dash.draw('spark', (el) => {
  const src = el.dataset.src || 'nat';
  const rows = TR.num(src);
  if (!rows) { if (dash.data(src).status === 'error') el.replaceChildren(); return; }
  const col = el.dataset.col, mode = el.dataset.mode || 'index', dir = +(el.dataset.dir || 0), inv = el.dataset.inv === '1';
  const val = (r) => (r[col] == null ? null : inv ? 100 / r[col] : r[col]);
  let last = null;
  rows.forEach((r) => { if (r.month >= '2020-01' && r[col] != null) last = r.month; });
  if (!last) { el.replaceChildren(); return; }
  const pts = TR.series(rows, val, mode, '2020-01', last).filter((p) => p.y != null);
  const W = Math.max(el.clientWidth, 120), H = 36;
  const x = d3.scaleUtc().domain(d3.extent(pts, (p) => p.d)).range([2, W - 4]);
  const y = d3.scaleLinear().domain(d3.extent(pts, (p) => p.y)).nice().range([H - 3, 3]);
  const lastY = pts[pts.length - 1].y, firstY = mode === 'index' ? 0 : pts[0].y;
  const tone = dir === 0 ? 'var(--color-fg-muted)' : (Math.sign(lastY - firstY) * dir >= 0 ? 'var(--color-ok)' : 'var(--color-bad)');
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Trend since January 2020');
  if (mode !== 'level' && y.domain()[0] < 0 && y.domain()[1] > 0) svg.append('line').attr('x1', 2).attr('x2', W - 4).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '2 2');
  svg.append('path').attr('d', d3.area().x((p) => x(p.d)).y0(H).y1((p) => y(p.y))(pts)).style('fill', tone).style('opacity', 0.1);
  svg.append('path').attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.y))(pts)).attr('fill', 'none').style('stroke', tone).attr('stroke-width', 1.5);
  svg.append('circle').attr('cx', x(pts[pts.length - 1].d)).attr('cy', y(lastY)).attr('r', 2.5).style('fill', tone);
});

dash.draw('hl', (el) => {
  const h = dash.data('headline');
  if (h.status === 'error') { el.classList.remove('dash-skeleton'); el.textContent = '—'; return; }
  if (h.status !== 'ok') return;
  const metric = decodeURIComponent((el.dataset.where || '').split('=')[1] || '');
  const f = el.dataset.field;
  const r = h.data.find((x) => x.metric === metric);
  el.classList.remove('dash-skeleton');
  if (!r || r[f] == null) { el.textContent = '—'; return; }
  const v = r[f];
  el.textContent = f === 'change' ? TR.sgn(v) + (r.unit === 'pts' ? ' pts' : '%') : f === 'latest' ? v + (r.suffix || '') : String(v);
  if (el.classList.contains('tr-col') && f === 'change') { const g = TR.good(metric, v); el.classList.toggle('tr-good', g === 1); el.classList.toggle('tr-bad', g === -1); }
});

dash.draw('changes', (tb) => {
  const d = dash.data('changes');
  if (d.status === 'error') { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 4; td.textContent = 'The latest moves could not load.'; tr.appendChild(td); tb.replaceChildren(tr); return; }
  if (d.status !== 'ok') return;
  tb.replaceChildren();
  d.data.slice(0, 8).forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.id;
    const td0 = document.createElement('td'); td0.textContent = r.label;
    if (r.z >= 2) { const b = document.createElement('span'); b.className = 'tr-badge'; b.textContent = 'unusual'; td0.append(' ', b); }
    const td1 = document.createElement('td'); td1.textContent = r.month_label;
    const td2 = document.createElement('td'); td2.textContent = r.latest_label;
    const td3 = document.createElement('td'); td3.textContent = (r.change > 0 ? '+' : '') + (r.unit === 'pts' ? r.change + ' pts' : r.change.toFixed(1) + '%');
    const g = Math.sign(r.change) * r.dir; if (g === 1) td3.className = 'tr-good'; if (g === -1) td3.className = 'tr-bad';
    tr.append(td0, td1, td2, td3); tb.appendChild(tr);
  });
});

TR.MAP = {YT: [1, 0], NT: [2, 0], NU: [3, 0], BC: [0, 1], AB: [1, 1], SK: [2, 1], MB: [3, 1], ON: [4, 1], QC: [5, 1], NL: [6, 1], NB: [5, 2], PE: [6, 2], NS: [7, 2]};
TR.MEAS = {emp_chg: ['Employment vs Jan 2020', 1, (v) => TR.sgn(v) + '%'], ur_last: ['Unemployment rate', -1, pc1], ur_chg: ['Unemployment vs Jan 2020', -1, (v) => TR.sgn(v) + ' pts'], ret_chg: ['Retail sales vs Jan 2020', 1, (v) => TR.sgn(v) + '%'], ei_chg: ['EI beneficiaries vs Jan 2020', -1, (v) => TR.sgn(v) + '%'], jvr_last: ['Job vacancy rate', 0, pc1], hs_chg: ['Housing starts vs 2019', 1, (v) => TR.sgn(v) + '%'], cpi_yoy: ['Inflation, year over year', 2, pc1]};
TR.pickProv = (geo) => {
  TR.sel = TR.sel === geo ? null : geo;
  if (TR.sel && TR.state.prov && !TR.state.prov.has(geo)) { TR.state.prov.add(geo); document.querySelectorAll('.tr-chips[data-chart=prov] .tr-chip').forEach((b) => { if (b.dataset.key === geo) b.setAttribute('aria-pressed', 'true'); }); }
  dash.draw('provmap'); dash.draw('provtable'); dash.draw('c-prov');
};
dash.draw('provmap', (el) => {
  const d = dash.data('provtable');
  if (d.status === 'error') { el.classList.remove('dash-skeleton'); TR.msg(el, 'The map could not load its data.'); return; }
  if (d.status !== 'ok') return;
  el.classList.remove('dash-skeleton');
  const key = TR.pmap; const [, dir, fmt] = TR.MEAS[key];
  const rows = d.data.filter((r) => r.geo !== 'CA');
  const vals = rows.map((r) => r[key]);
  const score = (v) => (dir === 2 ? -Math.abs(v - 2) : dir === 0 ? v : v * dir);
  const sc = vals.map(score); const lo = d3.min(sc), hi = d3.max(sc), mid = d3.median(sc);
  el.replaceChildren();
  Object.entries(TR.MAP).forEach(([geo, [c, r]]) => {
    const row = rows.find((x) => x.geo === geo);
    const t = document.createElement(row ? 'button' : 'div');
    t.className = 'tr-pt' + (row ? '' : ' none') + (TR.sel === geo ? ' sel' : '');
    t.style.gridColumn = String(c + 1); t.style.gridRow = String(r + 1);
    const code = document.createElement('b'); code.textContent = geo; t.appendChild(code);
    if (row) {
      const s = score(row[key]);
      const k = s >= mid ? (hi > mid ? (s - mid) / (hi - mid) : 0) : (mid > lo ? (s - mid) / (mid - lo) : 0);
      const col = dir === 0 ? dash.colors[0] : (k >= 0 ? 'var(--color-ok)' : 'var(--color-bad)');
      t.style.background = 'color-mix(in srgb, ' + col + ' ' + Math.round(12 + Math.abs(k) * 55) + '%, var(--color-panel))';
      const v = document.createElement('span'); v.textContent = fmt(row[key]); t.appendChild(v);
      t.title = row.province;
      t.setAttribute('aria-label', row.province + ': ' + fmt(row[key]));
      t.addEventListener('click', () => TR.pickProv(geo));
    } else { const v = document.createElement('span'); v.textContent = 'n/a'; t.appendChild(v); }
    el.appendChild(t);
  });
});

dash.draw('provtable', (tb) => {
  const d = dash.data('provtable');
  if (d.status === 'error') { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 9; td.textContent = 'The provincial table could not load its data.'; tr.appendChild(td); tb.replaceChildren(tr); return; }
  if (d.status !== 'ok') return;
  const f1 = (v) => v.toFixed(1);
  const pcx = (v) => TR.sgn(v) + '%';
  const order = ['CA', 'NL', 'PE', 'NS', 'NB', 'QC', 'ON', 'MB', 'SK', 'AB', 'BC'];
  const maxEmp = d3.max(d.data, (r) => Math.abs(r.emp_chg)) || 1;
  tb.replaceChildren();
  [...d.data].sort((a, b) => order.indexOf(a.geo) - order.indexOf(b.geo)).forEach((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = r.geo;
    tr.className = (r.geo === 'CA' ? 'ca' : '') + (TR.sel === r.geo ? ' sel' : '');
    if (r.geo !== 'CA') { tr.style.cursor = 'pointer'; tr.addEventListener('click', () => TR.pickProv(r.geo)); }
    [[r.province], [pcx(r.emp_chg), Math.sign(r.emp_chg), r.emp_chg], [f1(r.ur_last) + '%'], [TR.sgn(r.ur_chg) + ' pts', -Math.sign(r.ur_chg)], [pcx(r.ret_chg)], [pcx(r.ei_chg), -Math.sign(r.ei_chg)], [f1(r.jvr_last) + '%'], [pcx(r.hs_chg), Math.sign(r.hs_chg)], [f1(r.cpi_yoy) + '%']].forEach(([t, g, bar]) => {
      const td = document.createElement('td');
      if (bar != null) {
        const w = document.createElement('span'); w.className = 'tr-cb';
        const i = document.createElement('i'); i.style.width = Math.round(Math.abs(bar) / maxEmp * 48) + 'px'; if (bar < 0) i.className = 'neg';
        const s = document.createElement('span'); s.textContent = t; if (g === 1) s.className = 'tr-good'; if (g === -1) s.className = 'tr-bad';
        w.append(i, s); td.appendChild(w);
      } else {
        td.textContent = t;
        if (g === 1) td.className = 'tr-good';
        if (g === -1) td.className = 'tr-bad';
      }
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
});
