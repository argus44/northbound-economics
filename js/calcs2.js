window.NB = window.NB || {};
NB.MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

dash.calc('scorecard', {inputs: ['nat', 'mkt', 'rates', 'ab', 'ins', 'hh'], fn: (nat, mkt, rates, ab, ins, hh) => {
  const n = (v) => (v === '' || v == null ? null : +v);
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const map = (rows, c) => { const m = new Map(); rows.forEach((r) => { const v = n(r[c]); if (v != null) m.set(r.month, v); }); return m; };
  const back = (m, k) => { let t = +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1 - k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const yoy = (mp) => { const o = new Map(); mp.forEach((v, m) => { const p = mp.get(back(m, 12)); if (p) o.set(m, (v / p - 1) * 100); }); return o; };
  const ratio = (a, b) => { const o = new Map(); a.forEach((v, m) => { const d = b.get(m); if (d) o.set(m, v / d); }); return o; };
  const sum12 = (mp) => { const o = new Map(); mp.forEach((v, m) => { let s = 0; for (let k = 0; k < 12; k++) { const x = mp.get(back(m, k)); if (x == null) return; s += x; } o.set(m, s); }); return o; };
  const dsr = new Map(); hh.forEach((r) => { const q = +r.quarter.slice(6); const y = r.quarter.slice(0, 4); for (let k = 0; k < 3; k++) dsr.set(y + '-' + String(q * 3 - 2 + k).padStart(2, '0'), n(r.dsr)); });
  const cpiY = yoy(map(nat, 'cpi'));
  const rw = new Map(); yoy(map(nat, 'awe')).forEach((v, m) => { if (cpiY.has(m)) rw.set(m, v - cpiY.get(m)); });
  const cad = new Map(); map(mkt, 'usdcad').forEach((v, m) => cad.set(m, 100 / v));
  const L = [
    ['gdp', 'Growth', 'Real GDP', yoy(map(nat, 'gdp')), 1, 'y'], ['rret', 'Growth', 'Retail sales, after inflation', yoy(ratio(map(nat, 'ret'), map(nat, 'cpi'))), 1, 'y'],
    ['hs', 'Growth', 'Housing starts', yoy(map(nat, 'hs')), 1, 'y'], ['exp', 'Growth', 'Exports', yoy(map(mkt, 'exp_all')), 1, 'y'],
    ['emp', 'Labour', 'Employment', yoy(map(nat, 'emp')), 1, 'y'], ['ur', 'Labour', 'Unemployment rate', map(nat, 'urate'), -1, 'l'],
    ['jvr', 'Labour', 'Job vacancy rate', map(nat, 'jvr'), 1, 'l'], ['ei', 'Labour', 'People on EI', yoy(map(nat, 'ei')), -1, 'y'], ['rw', 'Labour', 'Real wages', rw, 1, 'd'],
    ['cpi', 'Prices', 'CPI inflation', cpiY, 2, 'y'], ['core', 'Prices', 'CPI excl. food & energy', yoy(map(nat, 'cpi_core')), 2, 'y'],
    ['shel', 'Prices', 'Shelter costs', yoy(map(nat, 'cpi_shel')), -1, 'y'], ['gas', 'Prices', 'Gasoline', yoy(map(nat, 'cpi_gas')), -1, 'y'],
    ['ins', 'Credit', 'Consumer insolvencies (12 mo)', yoy(sum12(map(ins, 'ins_cons'))), -1, 'y'], ['dsr', 'Credit', 'Debt service ratio', dsr, -1, 'l'],
    ['mort', 'Credit', '5-year mortgage rate', map(rates, 'mort5'), -1, 'l'], ['pol', 'Credit', 'Policy rate', map(rates, 'policy'), 0, 'l'],
    ['cad', 'Markets', 'Canadian dollar', yoy(cad), 1, 'y'], ['energy', 'Markets', 'Energy prices', yoy(map(mkt, 'bcpi_energy')), 0, 'y'],
    ['nhpi', 'Markets', 'New home prices', yoy(map(mkt, 'nhpi')), 0, 'y'], ['bond', 'Markets', '10-year bond yield', map(mkt, 'gov10y'), 0, 'l'],
    ['edm', 'Alberta', 'Edmonton unemployment', map(ab, 'edm_ur'), -1, 'l'], ['edmcpi', 'Alberta', 'Edmonton inflation', yoy(map(ab, 'cpi_edm')), 2, 'y'],
  ];
  const out = [];
  L.forEach(([id, group, label, mp, dir, kind]) => {
    const ms = [...mp.keys()].sort(); if (!ms.length) return;
    const last = ms[ms.length - 1];
    const base = ms.filter((m) => m >= '2021-07').map((m) => mp.get(m));
    const mean = base.reduce((s, x) => s + x, 0) / base.length;
    const sd = Math.sqrt(base.reduce((s, x) => s + (x - mean) * (x - mean), 0) / base.length) || 1;
    for (let k = 11; k >= 0; k--) {
      const m = back(last, k); const v = mp.get(m); if (v == null) continue;
      const z = (v - mean) / sd;
      const score = dir === 2 ? Math.max(-2.5, Math.min(1.5, 1 - Math.abs(v - 2))) : Math.max(-2.5, Math.min(2.5, z * dir));
      const vl = kind === 'l' ? v.toFixed(v < 10 ? 2 : 1) + '%' : (v > 0 ? '+' : '') + v.toFixed(1) + (kind === 'd' ? ' pts' : '%');
      out.push({id, group, label, month: m, month_label: MON[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4), value: Math.round(v * 100) / 100, value_label: vl, z: Math.round(z * 100) / 100, score: Math.round(score * 100) / 100, dir, latest: k === 0});
    }
  });
  return out;
}});

dash.calc('stress', {inputs: ['nat', 'rates', 'ins', 'hh'], fn: (nat, rates, ins, hh) => {
  const n = (v) => (v === '' || v == null ? null : +v);
  const map = (rows, c) => { const m = new Map(); rows.forEach((r) => { const v = n(r[c]); if (v != null) m.set(r.month, v); }); return m; };
  const back = (m, k) => { let t = +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1 - k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const yoy = (mp) => { const o = new Map(); mp.forEach((v, m) => { const p = mp.get(back(m, 12)); if (p) o.set(m, (v / p - 1) * 100); }); return o; };
  const sum12 = (mp) => { const o = new Map(); mp.forEach((v, m) => { let s = 0; for (let k = 0; k < 12; k++) { const x = mp.get(back(m, k)); if (x == null) return; s += x; } o.set(m, s); }); return o; };
  const ur = map(nat, 'urate'); const urc = new Map(); ur.forEach((v, m) => { const p = ur.get(back(m, 12)); if (p != null) urc.set(m, v - p); });
  const dsr = new Map(); hh.forEach((r) => { const q = +r.quarter.slice(6); const y = r.quarter.slice(0, 4); for (let k = 0; k < 3; k++) dsr.set(y + '-' + String(q * 3 - 2 + k).padStart(2, '0'), n(r.dsr)); });
  const cpiY = yoy(map(nat, 'cpi')); const rw = new Map(); yoy(map(nat, 'awe')).forEach((v, m) => { if (cpiY.has(m)) rw.set(m, -(v - cpiY.get(m))); });
  const C = {c_ins: yoy(sum12(map(ins, 'ins_cons'))), c_ur: urc, c_ei: yoy(map(nat, 'ei')), c_mort: map(rates, 'mort5'), c_dsr: dsr, c_wage: rw};
  const Z = {};
  for (const [k, mp] of Object.entries(C)) {
    const base = [...mp.entries()].filter(([m]) => m >= '2021-07').map(([, v]) => v);
    const mean = base.reduce((s, x) => s + x, 0) / base.length; const sd = Math.sqrt(base.reduce((s, x) => s + (x - mean) * (x - mean), 0) / base.length) || 1;
    const z = new Map(); mp.forEach((v, m) => z.set(m, (v - mean) / sd)); Z[k] = z;
  }
  const months = [...new Set(Object.values(Z).flatMap((z) => [...z.keys()]))].filter((m) => m >= '2021-01').sort();
  const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100);
  return months.map((m) => {
    const row = {month: m}; const vals = [];
    for (const k of Object.keys(Z)) { const v = Z[k].get(m); row[k] = r2(v); if (v != null) vals.push(v); }
    row.n = vals.length; row.index = vals.length >= 4 ? r2(vals.reduce((s, x) => s + x, 0) / vals.length) : null;
    return row;
  }).filter((r) => r.index != null);
}});

dash.calc('shock', {inputs: ['rates'], fn: (rates) => {
  const n = (v) => (v === '' || v == null ? null : +v);
  const r = new Map(); rates.forEach((x) => { const v = n(x.mort5); if (v != null) r.set(x.month, v); });
  const back = (m, k) => { let t = +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1 - k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const mr = (a) => Math.pow(1 + a / 200, 1 / 6) - 1;
  const pay = (P, a, yrs) => { const i = mr(a); const N = yrs * 12; return P * i / (1 - Math.pow(1 + i, -N)); };
  const bal = (P, a, yrs, k) => { const i = mr(a); const p = pay(P, a, yrs); return P * Math.pow(1 + i, k) - p * (Math.pow(1 + i, k) - 1) / i; };
  const out = [];
  [...r.keys()].sort().forEach((m) => {
    const then = r.get(back(m, 60)); if (then == null) return;
    const now = r.get(m); const p0 = pay(400000, then, 25); const B = bal(400000, then, 25, 60); const p1 = pay(B, now, 20);
    out.push({month: m, rate_then: then, rate_now: now, pay_then: Math.round(p0), pay_now: Math.round(p1), change_pct: Math.round((p1 / p0 - 1) * 1000) / 10});
  });
  return out;
}});

dash.calc('insprov', {inputs: ['ins', 'snap'], fn: (ins, snap) => {
  const names = {CA: 'Canada', NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick', QC: 'Quebec', ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia'};
  const col = (g) => (g === 'CA' ? 'ins_cons' : 'ins_cons_' + g.toLowerCase());
  const n = (v) => (v === '' || v == null ? null : +v);
  const rows = ins.filter((r) => n(r.ins_cons) != null);
  const L = rows.length;
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return snap.map((s) => {
    const c = col(s.geo); const sum = (a, b) => rows.slice(a, b).reduce((t, r) => t + (n(r[c]) || 0), 0);
    const now = sum(L - 12, L), prev = sum(L - 24, L - 12); const pop = +s.pop_last;
    return {geo: s.geo, province: names[s.geo] || s.geo, ins12: now, per1000: Math.round(now / pop * 100) / 100, yoy: Math.round((now / prev - 1) * 1000) / 10, to_month: MON[+rows[L - 1].month.slice(5, 7) - 1] + ' ' + rows[L - 1].month.slice(0, 4)};
  });
}});

dash.calc('credit', {inputs: ['stress', 'shock', 'insprov'], fn: (stress, shock, insprov) => {
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const lab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const s = stress[stress.length - 1], s12 = stress[stress.length - 13];
  const k = shock[shock.length - 1]; const ca = insprov.find((r) => r.geo === 'CA') || {};
  const top = [...insprov].filter((r) => r.geo !== 'CA').sort((a, b) => b.per1000 - a.per1000)[0] || {};
  return [{stress: s.index, stress_month: lab(s.month), stress_year_ago: s12 ? s12.index : null, shock: k.change_pct, shock_month: lab(k.month), pay_then: k.pay_then, pay_now: k.pay_now, rate_then: k.rate_then, rate_now: k.rate_now, ins_per1000: ca.per1000, ins_yoy: ca.yoy, top_province: top.province, top_per1000: top.per1000}];
}});

dash.calc('calendar', {inputs: ['cal', 'nat', 'rates'], fn: (cal, nat, rates) => {
  const n = (v) => (v === '' || v == null ? null : +v);
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const back = (m, k) => { let t = +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1 - k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const get = (rows, c, m) => { const r = rows.find((x) => x.month === m); return r ? n(r[c]) : null; };
  const K = {
    lfs: ['Unemployment rate', (m) => get(nat, 'urate', m), (v) => v.toFixed(1) + '%'],
    cpi: ['CPI, y/y', (m) => { const a = get(nat, 'cpi', m), b = get(nat, 'cpi', back(m, 12)); return a && b ? (a / b - 1) * 100 : null; }, (v) => v.toFixed(1) + '%'],
    retail: ['Retail sales, m/m', (m) => { const a = get(nat, 'ret', m), b = get(nat, 'ret', back(m, 1)); return a && b ? (a / b - 1) * 100 : null; }, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%'],
    gdp: ['Real GDP, m/m', (m) => { const a = get(nat, 'gdp', m), b = get(nat, 'gdp', back(m, 1)); return a && b ? (a / b - 1) * 100 : null; }, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%'],
    seph: ['Avg weekly earnings, y/y', (m) => { const a = get(nat, 'awe', m), b = get(nat, 'awe', back(m, 12)); return a && b ? (a / b - 1) * 100 : null; }, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%'],
    ei: ['People on EI, m/m', (m) => { const a = get(nat, 'ei', m), b = get(nat, 'ei', back(m, 1)); return a && b ? (a / b - 1) * 100 : null; }, (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%'],
    boc: ['Policy rate', (m) => get(rates, 'policy', m), (v) => v.toFixed(2) + '%'],
  };
  const d = new Date(); const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return cal.map((c) => {
    const [measure, f, fmt] = K[c.key] || ['', () => null, String];
    const prevM = back(c.ref_period, 1);
    const pv = f(prevM); const out = c.date <= today ? f(c.ref_period) : null;
    const dd = new Date(c.date + 'T12:00:00');
    return {id: c.date + '-' + c.key, date: c.date, date_label: ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dd.getDay()] + ' ' + MON[+c.date.slice(5, 7) - 1] + ' ' + (+c.date.slice(8, 10)), time_et: c.time_et, release: c.release, ref_label: c.key === 'boc' ? 'Decision' : MON[+c.ref_period.slice(5, 7) - 1] + ' ' + c.ref_period.slice(0, 4), measure, previous: pv == null ? null : Math.round(pv * 100) / 100, previous_label: pv == null ? '' : fmt(pv), actual: out == null ? null : Math.round(out * 100) / 100, actual_label: out == null ? '' : fmt(out), status: c.date < today ? (out == null ? 'awaiting data' : 'released') : c.date === today ? (out == null ? 'today' : 'released') : 'upcoming'};
  });
}});
