dash.calc('headline', {inputs: ['nat', 'rates', 'mkt', 'ab', 'hh', 'ins', 'rents'], title: 'Headline changes', description: 'Latest value of each indicator and its change: since January 2020 for most measures, from a year earlier for prices, wages, trade, rents and insolvencies. Real figures take out CPI growth.', fn: (nat, rates, mkt, ab, hh, ins, rents) => {
  const T = {nat, rates, mkt, ab, hh, ins, rents};
  const KEY = {hh: 'quarter', rents: 'year'};
  const BASE = {month: '2020-01', quarter: '2020-Q1', year: '2020'};
  const n = (v) => (v === '' || v == null ? null : +v);
  const key = (src) => KEY[src] || 'month';
  const at = (src, c, p) => { const r = T[src].find((x) => x[key(src)] === p); return r ? n(r[c]) : null; };
  const last = (src, c) => { const rs = T[src]; for (let i = rs.length - 1; i >= 0; i--) { const v = n(rs[i][c]); if (v != null) return {p: rs[i][key(src)], v, i}; } return null; };
  const yearBefore = (p) => (+p.slice(0, 4) - 1) + p.slice(4);
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const label = (p) => (p.length === 7 && p[4] === '-' && p[5] !== 'Q' ? MON[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4) : p.includes('Q') ? p.slice(5) + ' ' + p.slice(0, 4) : p);
  const r1 = (x) => Math.round(x * 10) / 10;
  const k = (v) => Math.round(v / 1000) + 'K';
  const row = (metric, src, c, kind, fmt, suffix) => {
    const l = last(src, c);
    const b = kind === 'yoy' || kind === 'ptsy' ? at(src, c, yearBefore(l.p)) : at(src, c, BASE[key(src)]);
    const pts = kind === 'pts' || kind === 'ptsy';
    const change = pts ? r1(l.v - b) : r1((l.v / b - 1) * 100);
    return {metric, column: c, latest_month: l.p, latest_month_label: label(l.p), latest: l.v, base: b, change, unit: pts ? 'pts' : '%', suffix: suffix != null ? suffix : (pts ? '%' : ''), latest_label: fmt(l.v)};
  };
  const pct = (v) => v + '%';
  const out = [
    row('spend', 'nat', 'ret', 'idx', (v) => '$' + (v / 1000).toFixed(1) + 'B a month'),
    row('emp', 'nat', 'emp', 'idx', (v) => (v / 1000).toFixed(2) + 'M employed'),
    row('urate', 'nat', 'urate', 'pts', pct),
    row('jv', 'nat', 'jv', 'idx', (v) => k(v) + ' openings'),
    row('jvr', 'nat', 'jvr', 'pts', pct),
    row('biz', 'nat', 'biz_act', 'idx', (v) => k(v) + ' businesses'),
    row('biz_accf', 'nat', 'biz_accf', 'idx', (v) => k(v) + ' businesses'),
    row('ei', 'nat', 'ei', 'idx', (v) => k(v) + ' on EI'),
    row('gdp', 'nat', 'gdp', 'idx', (v) => '$' + (v / 1000).toFixed(2) + 'T a year'),
    row('cpi', 'nat', 'cpi', 'yoy', (v) => 'index ' + v),
    row('core', 'nat', 'cpi_core', 'yoy', (v) => 'index ' + v),
    row('awe', 'nat', 'awe', 'yoy', (v) => '$' + Math.round(v) + ' a week'),
    row('hs', 'nat', 'hs', 'idx', (v) => Math.round(v) + 'K a year'),
    row('w_low', 'nat', 'w_low', 'idx', (v) => (v / 1000).toFixed(2) + 'M jobs'),
    row('w_high', 'nat', 'w_high', 'idx', (v) => (v / 1000).toFixed(2) + 'M jobs'),
    row('policy', 'rates', 'policy', 'pts', pct),
    row('mort5', 'rates', 'mort5', 'pts', pct),
    row('gov10y', 'mkt', 'gov10y', 'pts', pct),
    row('exp_us', 'mkt', 'exp_us', 'yoy', (v) => '$' + v.toFixed(1) + 'B a month'),
    row('exp_all', 'mkt', 'exp_all', 'yoy', (v) => '$' + v.toFixed(1) + 'B a month'),
    row('energy', 'mkt', 'bcpi_energy', 'yoy', (v) => 'index ' + v),
    row('nhpi', 'mkt', 'nhpi', 'idx', (v) => 'index ' + v),
    row('nhpi_edm', 'mkt', 'nhpi_edm', 'idx', (v) => 'index ' + v),
    row('debt', 'hh', 'debt_income', 'ptsy', pct),
    row('dsr', 'hh', 'dsr', 'ptsy', pct),
    row('rent_edm', 'rents', 'rent_edm', 'yoy', (v) => '$' + v.toLocaleString('en-CA') + ' a month'),
    row('rent_cgy', 'rents', 'rent_cgy', 'yoy', (v) => '$' + v.toLocaleString('en-CA') + ' a month'),
    row('edm_ur', 'ab', 'edm_ur', 'pts', pct),
    row('cgy_ur', 'ab', 'cgy_ur', 'pts', pct),
    row('ab_ur', 'ab', 'ab_ur', 'pts', pct),
    row('edm_emp', 'ab', 'edm_emp', 'idx', (v) => Math.round(v) + 'K employed'),
    row('cpi_edm', 'ab', 'cpi_edm', 'yoy', (v) => 'index ' + v),
    row('hs_edm', 'ab', 'hs_edm', 'idx', (v) => v.toFixed(1) + 'K a year'),
  ];
  const get = (m) => out.find((r) => r.metric === m);
  const a = get('awe');
  const cNow = at('nat', 'cpi', a.latest_month), cPrev = at('nat', 'cpi', yearBefore(a.latest_month));
  out.push({metric: 'realwage', column: 'awe', latest_month: a.latest_month, latest_month_label: a.latest_month_label, latest: null, base: null, change: r1(((a.latest / a.base) / (cNow / cPrev) - 1) * 100), unit: '%', suffix: '', latest_label: 'pay growth after inflation'});
  const s = get('spend');
  out.push({metric: 'realret', column: 'ret', latest_month: s.latest_month, latest_month_label: s.latest_month_label, latest: null, base: null, change: r1(((s.latest / at('nat', 'cpi', s.latest_month)) / (s.base / at('nat', 'cpi', '2020-01')) - 1) * 100), unit: '%', suffix: '', latest_label: 'retail sales after inflation'});
  const fx = last('mkt', 'usdcad'); const fxPrev = at('mkt', 'usdcad', yearBefore(fx.p));
  out.push({metric: 'loonie', column: 'usdcad', latest_month: fx.p, latest_month_label: label(fx.p), latest: r1(100 / fx.v), base: r1(100 / fxPrev), change: r1((fxPrev / fx.v - 1) * 100), unit: '%', suffix: '¢', latest_label: r1(100 / fx.v) + ' US cents'});
  const sh = (p) => { const e = at('mkt', 'exp_us', p), t = at('mkt', 'exp_all', p); return e != null && t ? e / t * 100 : null; };
  const ex = last('mkt', 'exp_us');
  out.push({metric: 'us_share', column: 'exp_us', latest_month: ex.p, latest_month_label: label(ex.p), latest: r1(sh(ex.p)), base: r1(sh('2020-01')), change: r1(sh(ex.p) - sh('2020-01')), unit: 'pts', suffix: '%', latest_label: r1(sh(ex.p)) + '% of exports'});
  const sum12 = (c, i) => { let s = 0; for (let j = i - 11; j <= i; j++) { const v = n((ins[j] || {})[c]); if (v == null) return null; s += v; } return s; };
  [['ins', 'ins_cons'], ['ins_ab', 'ins_cons_ab'], ['ins_bus', 'ins_bus']].forEach(([m, c]) => {
    const l = last('ins', c); const now = sum12(c, l.i), prev = sum12(c, l.i - 12);
    out.push({metric: m, column: c, latest_month: l.p, latest_month_label: label(l.p), latest: now, base: prev, change: r1((now / prev - 1) * 100), unit: '%', suffix: '', latest_label: now.toLocaleString('en-CA') + ' in 12 months'});
  });
  return out;
}});

dash.calc('changes', {inputs: ['nat', 'rates', 'mkt', 'ab'], title: 'Latest moves', description: 'Change from the previous month in each indicator\'s latest release, ranked by how unusual the move is: the change divided by the typical size of monthly changes since January 2022.', fn: (nat, rates, mkt, ab) => {
  const T = {nat, rates, mkt, ab};
  const n = (v) => (v === '' || v == null ? null : +v);
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const r1 = (x) => Math.round(x * 10) / 10;
  const LIST = [
    ['emp', 'nat', 'emp', 'pct', 'Employment', 1], ['urate', 'nat', 'urate', 'pts', 'Unemployment rate', -1], ['ret', 'nat', 'ret', 'pct', 'Retail sales', 1],
    ['cpi', 'nat', 'cpi', 'yoy', 'Inflation, year over year', 0], ['gdp', 'nat', 'gdp', 'pct', 'Real GDP', 1], ['jv', 'nat', 'jv', 'pct', 'Job vacancies', 0],
    ['ei', 'nat', 'ei', 'pct', 'People on regular EI', -1], ['hs', 'nat', 'hs', 'pct', 'Housing starts', 1], ['awe', 'nat', 'awe', 'pct', 'Average weekly earnings', 1],
    ['biz', 'nat', 'biz_act', 'pct', 'Active businesses', 1], ['policy', 'rates', 'policy', 'pts', 'Bank of Canada policy rate', 0], ['mort5', 'rates', 'mort5', 'pts', '5-year mortgage rate (posted)', -1],
    ['cad', 'mkt', 'usdcad', 'inv', 'Loonie in US cents', 0], ['exp_us', 'mkt', 'exp_us', 'pct', 'Exports to the US', 1], ['energy', 'mkt', 'bcpi_energy', 'pct', 'Energy prices', 0],
    ['nhpi', 'mkt', 'nhpi', 'pct', 'New home prices', 0], ['edm_ur', 'ab', 'edm_ur', 'pts', 'Edmonton unemployment rate', -1], ['cpi_edm', 'ab', 'cpi_edm', 'yoy', 'Edmonton inflation, year over year', 0],
  ];
  const out = [];
  LIST.forEach(([id, src, c, kind, lab, dir]) => {
    const rs = T[src];
    const val = (i) => { if (i < 0 || !rs[i]) return null; const v = n(rs[i][c]); if (v == null) return null; if (kind === 'inv') return 100 / v; if (kind === 'yoy') { const p = i >= 12 ? n(rs[i - 12][c]) : null; return p ? (v / p - 1) * 100 : null; } return v; };
    const chg = (i) => { const a = val(i), b = val(i - 1); if (a == null || b == null) return null; return kind === 'pts' || kind === 'yoy' ? a - b : (a / b - 1) * 100; };
    let li = -1; for (let i = rs.length - 1; i >= 0; i--) if (n(rs[i][c]) != null) { li = i; break; }
    if (li < 1) return;
    const c0 = chg(li); if (c0 == null) return;
    const hist = []; rs.forEach((r, i) => { if (r.month >= '2022-01' && i < li) { const x = chg(i); if (x != null) hist.push(x); } });
    const mean = hist.reduce((s, x) => s + x, 0) / (hist.length || 1);
    const sd = Math.sqrt(hist.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (hist.length || 1)) || 1;
    const v = val(li);
    const unit = kind === 'pts' || kind === 'yoy' ? 'pts' : '%';
    const latest_label = kind === 'pct' ? '' : kind === 'inv' ? r1(v) + '¢' : r1(v) + '%';
    const m = rs[li].month;
    out.push({id, label: lab, month: m, month_label: MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4), latest_label, change: unit === 'pts' ? Math.round(c0 * 100) / 100 : r1(c0), unit, dir, z: Math.round(Math.abs(c0 - mean) / sd * 10) / 10});
  });
  return out.sort((a, b) => b.z - a.z);
}});

dash.calc('provtable', {inputs: ['snap'], title: 'Provincial comparison', description: 'Change in each provincial indicator from January 2020 to the latest month; housing starts compare the last 12 months with 2019.', fn: (snap) => {
  const names = {CA: 'Canada', NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick', QC: 'Quebec', ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia'};
  const r1 = (x) => Math.round(x * 10) / 10;
  return snap.map((r) => {
    const n = (c) => +r[c];
    const pct = (a, b) => r1((n(b) / n(a) - 1) * 100);
    return {geo: r.geo, province: names[r.geo] || r.geo, emp_chg: pct('emp_base', 'emp_last'), ur_last: n('ur_last'), ur_chg: r1(n('ur_last') - n('ur_base')), ret_chg: pct('ret_base', 'ret_last'), ei_chg: pct('ei_base', 'ei_last'), jvr_last: n('jvr_last'), hs_chg: pct('hs_2019', 'hs_last12'), cpi_yoy: n('cpi_yoy')};
  });
}});
