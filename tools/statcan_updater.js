// Canadian Economic Tracker updater. Run in a browser tab on https://www150.statcan.gc.ca
// (same origin as the StatCan Web Data Service). Returns CSV text for each dashboard file.
async function buildTracker() {
  const API = '/t1/wds/rest/';
  const post = (p, b) => fetch(API + p, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}).then((r) => r.json());
  const coord = (a) => a.concat(Array(10 - a.length).fill(0)).join('.');
  const reqs = [];
  const add = (k, pid, c, n = 100) => reqs.push({k, pid, coord: coord(c), n});
  const PROV = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (const g of PROV) for (const ch of [1, 3, 7]) add(`lfs|${g}|${ch}`, 14100287, [g, ch, 1, 1, 1, 1]);
  add('lfs|1|8', 14100287, [1, 8, 1, 1, 1, 1]);
  for (const gd of [2, 3]) add(`lfsg|${gd}|3`, 14100287, [1, 3, gd, 1, 1, 1]);
  for (const ag of [2, 6, 7]) add(`lfsa|${ag}|3`, 14100287, [1, 3, 1, ag, 1, 1]);
  const RG = {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 10, 8: 13, 9: 15, 10: 16, 11: 19};
  for (const g of PROV) add(`ret|${g}|1`, 20100056, [RG[g], 1, 1, 2]);
  for (const ind of [2, 9, 15, 20, 21, 22, 23]) add(`ret|1|${ind}`, 20100056, [1, ind, 1, 2]);
  for (const g of PROV) for (const ind of [1, 2, 9, 15, 20, 21, 22, 23]) add(`retu|${g}|${ind}`, 20100056, [RG[g], ind, 1, 1], 120);
  add('ecom|1', 20100056, [1, 1, 2, 1]);
  for (const p of [2, 3, 75, 79, 81, 85, 176, 184, 285, 288]) add(`cpi|2|${p}`, 18100004, [2, p], 112);
  const CPG = {1: 2, 2: 3, 3: 5, 4: 7, 5: 9, 6: 11, 7: 14, 8: 18, 9: 20, 10: 23, 11: 26};
  for (const g of PROV.slice(1)) add(`cpi|${CPG[g]}|2`, 18100004, [CPG[g], 2], 112);
  for (const g of [24, 25]) add(`cpi|${g}|2`, 18100004, [g, 2], 112);
  for (const n of [1, 2, 3]) add(`gdp|${n}`, 36100434, [1, 1, 1, n]);
  for (const g of PROV) for (const s of [1, 3]) add(`jv|${g}|${s}`, 14100432, [g, s]);
  for (const g of PROV) add(`ei|${g}`, 14100011, [g, 2, 1, 1]);
  for (const m of [1, 2, 4]) add(`biz|1|${m}`, 33100270, [1, 1, m]);
  for (const ind of [5, 6, 8, 13, 16, 17, 18, 19]) add(`biz|${ind}|1`, 33100270, [1, ind, 1]);
  const SEPH = [2, 10, 17, 21, 34, 145, 178, 215, 253, 267, 284, 295, 307, 321, 331, 354, 367, 377, 393];
  for (const n of SEPH) for (const e of [1, 2]) add(`seph|${n}|${e}`, 14100223, [1, e, n]);
  const HSG = [1, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13];
  PROV.forEach((g, i) => add(`hs|${g}`, 34100158, [HSG[i]]));
  add('fin|21', 10100122, [1, 21]);
  add('fx|25', 33100163, [1, 25]);
  add('bcpi|3', 10100132, [1, 3]);
  add('rmpi|3', 18100268, [1, 3]);
  for (const t of [1, 2]) for (const p of [1, 2]) add(`trade|${t}|${p}`, 12100011, [1, t, 2, 2, p]);
  for (const s of [2, 14, 39, 69, 105, 121]) add(`exp|${s}`, 12100163, [1, 2, 2, 2, s]);
  for (const g of [1, 20, 35, 36, 39]) add(`nhpi|${g}`, 18100205, [g, 1]);
  for (const g of [44, 46]) for (const ch of [3, 5]) add(`cma|${g}|${ch}`, 14100459, [g, ch, 1, 1]);
  for (const g of [43, 44]) add(`hscma|${g}`, 34100156, [g, 1]);
  add('hh|11', 38100238, [1, 11], 40);
  for (const e of [22, 23]) add(`dsr|${e}`, 11100065, [1, 1, e], 40);
  for (const g of [46, 125, 146, 148, 184]) add(`rent|${g}`, 34100133, [g, 3, 3], 12);

  const key = {}; reqs.forEach((q) => { key[q.pid + '|' + q.coord] = q.k; });
  const S = {}; const errors = [];
  for (let i = 0; i < reqs.length; i += 60) {
    const ch = reqs.slice(i, i + 60);
    const res = await post('getDataFromCubePidCoordAndLatestNPeriods', ch.map((q) => ({productId: q.pid, coordinate: q.coord, latestN: q.n})));
    let res2 = res;
    if (!Array.isArray(res)) {
      // A whole batch fails when one table is locked (e.g. just before its release): retry one series at a time.
      res2 = [];
      for (const q of ch) { const r1 = await post('getDataFromCubePidCoordAndLatestNPeriods', [{productId: q.pid, coordinate: q.coord, latestN: q.n}]); if (Array.isArray(r1)) res2.push(...r1); else errors.push(q.k + ': ' + JSON.stringify(r1).slice(0, 100)); }
    }
    res2.forEach((x) => {
      if (x.status !== 'SUCCESS') { errors.push(JSON.stringify(x).slice(0, 150)); return; }
      const o = x.object; const k = key[o.productId + '|' + o.coordinate];
      if (!k) { errors.push('unmatched ' + o.productId + ' ' + o.coordinate); return; }
      const m = {}; o.vectorDataPoint.forEach((p) => { if (p.value != null) m[p.refPer.slice(0, 7)] = p.value; });
      S[k] = m;
    });
  }
  const g = (k, m) => (S[k] && S[k][m] != null ? S[k][m] : null);
  const ym = (t) => Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0');
  const tOf = (m) => +m.slice(0, 4) * 12 + (+m.slice(5, 7)) - 1;
  const maxMonth = (keys) => keys.reduce((mx, k) => Object.keys(S[k] || {}).reduce((a, m) => (m > a ? m : a), mx), '0000-00');
  const range = (a, b) => { const out = []; for (let t = tOf(a); t <= tOf(b); t++) out.push(ym(t)); return out; };
  const rd = (v, d) => (v == null ? '' : (+v.toFixed(d)).toString());
  const csv = (header, rows) => [header.join(','), ...rows.map((r) => r.join(','))].join('\n') + '\n';
  const col = (k, d, div, m) => { let v = g(k, m); if (v != null && div) v = v / div; return rd(v, d); };

  // National file (same layout as the first build)
  const NAT = [['emp','lfs|1|3',1],['urate','lfs|1|7',1],['prate','lfs|1|8',1],['emp_y','lfsa|2|3',1],['emp_c','lfsa|6|3',1],['emp_o','lfsa|7|3',1],['emp_m','lfsg|2|3',1],['emp_w','lfsg|3|3',1],
    ['ret','ret|1|1',0,1000],['r_auto','ret|1|2',0,1000],['r_food','ret|1|9',0,1000],['r_furn','ret|1|15',0,1000],['r_gm','ret|1|20',0,1000],['r_hlth','ret|1|21',0,1000],['r_gas','ret|1|22',0,1000],['r_cloth','ret|1|23',0,1000],['ecom','ecom|1',0,1000],
    ['cpi','cpi|2|2',1],['cpi_core','cpi|2|285',1],['cpi_food','cpi|2|3',1],['cpi_rest','cpi|2|75',1],['cpi_shel','cpi|2|79',1],['cpi_rent','cpi|2|81',1],['cpi_mort','cpi|2|85',1],['cpi_trans','cpi|2|176',1],['cpi_gas','cpi|2|184',1],['cpi_energy','cpi|2|288',1],
    ['gdp','gdp|1',1,1000],['gdp_goods','gdp|2',1,1000],['gdp_serv','gdp|3',1,1000],['jv','jv|1|1',0],['jvr','jv|1|3',1],['ei','ei|1',0],
    ['biz_act','biz|1|1',0],['biz_open','biz|1|2',0],['biz_close','biz|1|4',0],['biz_constr','biz|5|1',0],['biz_mfg','biz|6|1',0],['biz_ret','biz|8|1',0],['biz_prof','biz|13|1',0],['biz_hlth','biz|16|1',0],['biz_arts','biz|17|1',0],['biz_accf','biz|18|1',0],['biz_oth','biz|19|1',0],
    ['hs','hs|1',1],['awe','seph|2|2',2],['payroll','seph|2|1',1,1000],
    ['ind_accf','seph|367|1',1,1000],['ind_ret','seph|178|1',1,1000],['ind_hlth','seph|331|1',1,1000],['ind_mfg','seph|34|1',1,1000],['ind_constr','seph|21|1',1,1000],['ind_prof','seph|295|1',1,1000],['ind_fin','seph|267|1',1,1000],['ind_pub','seph|393|1',1,1000]];
  const KEEP2019 = new Set(['cpi','cpi_core','cpi_food','cpi_rest','cpi_shel','cpi_rent','cpi_mort','cpi_trans','cpi_gas','cpi_energy','awe']);
  const TIERS = {low: [367, 178, 354, 377, 307], mid: [331, 284, 321, 215, 34], high: [145, 21, 253, 267, 393, 295, 17, 10]};
  const natEnd = maxMonth(NAT.map((c) => c[1]));
  const natRows = range('2019-01', natEnd).map((m) => {
    const r = [m];
    for (const [n, k, d, div] of NAT) r.push(m < '2020-01' && !KEEP2019.has(n) ? '' : col(k, d, div, m));
    for (const t of ['low', 'mid', 'high']) {
      if (m < '2020-01') { r.push(''); continue; }
      let s = 0, ok = true; TIERS[t].forEach((n) => { const v = g(`seph|${n}|1`, m); if (v == null) ok = false; else s += v; });
      r.push(ok ? rd(s / 1000, 1) : '');
    }
    return r;
  });
  const nat = csv(['month', ...NAT.map((c) => c[0]), 'w_low', 'w_mid', 'w_high'], natRows);

  // Provinces monthly
  const AB = ['CA','NL','PE','NS','NB','QC','ON','MB','SK','AB','BC'];
  const provEnd = maxMonth(['lfs|1|3']);
  const prov = csv(['month', ...AB.slice(1).flatMap((a) => [a + '_emp', a + '_ur'])],
    range('2020-01', provEnd).map((m) => [m, ...AB.slice(1).flatMap((a, i) => [rd(g(`lfs|${i + 2}|3`, m), 1), rd(g(`lfs|${i + 2}|7`, m), 1)])]));

  // Provinces snapshot
  const last = (k) => { const ms = Object.keys(S[k] || {}).sort(); return ms.length ? [ms[ms.length - 1], S[k][ms[ms.length - 1]]] : [null, null]; };
  const avg = (k, a, b) => { let s = 0, n = 0; range(a, b).forEach((m) => { const v = g(k, m); if (v != null) { s += v; n++; } }); return n ? s / n : null; };
  const snapRows = AB.map((a, i) => {
    const gi = i + 1; const ck = `cpi|${CPG[gi]}|2`; const [cm, cv] = last(ck); const prev = g(ck, (+cm.slice(0, 4) - 1) + cm.slice(4));
    const [hm] = last(`hs|${gi}`);
    return [a, rd(g(`lfs|${gi}|3`, '2020-01'), 1), rd(last(`lfs|${gi}|3`)[1], 1), rd(g(`lfs|${gi}|7`, '2020-01'), 1), rd(last(`lfs|${gi}|7`)[1], 1),
      Math.round(g(`ret|${gi}|1`, '2020-01') / 1000), Math.round(last(`ret|${gi}|1`)[1] / 1000), rd(g(`jv|${gi}|3`, '2020-01'), 1), rd(last(`jv|${gi}|3`)[1], 1),
      g(`ei|${gi}`, '2020-01'), last(`ei|${gi}`)[1], rd(avg(`hs|${gi}`, '2019-01', '2019-12'), 1), rd(avg(`hs|${gi}`, ym(tOf(hm) - 11), hm), 1), rd((cv / prev - 1) * 100, 1), rd(last(`lfs|${gi}|1`)[1], 1)];
  });
  const snap = csv(['geo','emp_base','emp_last','ur_base','ur_last','ret_base','ret_last','jvr_base','jvr_last','ei_base','ei_last','hs_2019','hs_last12','cpi_yoy','pop_last'], snapRows);

  // Provincial detail for the map: retail sales by store type (UNADJUSTED, $ millions a month; StatCan
  // publishes provincial store types only unadjusted, so the map compares with the same month of 2019), CPI index,
  // job vacancy rate, regular EI beneficiaries and housing starts (thousands, annual rate)
  const STORE = [['tot', 1], ['food', 9], ['auto', 2], ['gm', 20], ['hlth', 21], ['gas', 22], ['cloth', 23], ['furn', 15]];
  const pdEnd = maxMonth(['lfs|1|3', 'ret|1|1', 'cpi|2|2']);
  const pdet = csv(['month', ...AB.flatMap((a) => [...STORE.map(([n]) => a + '_' + n), a + '_cpi', a + '_jvr', a + '_ei', a + '_hs'])],
    range('2019-01', pdEnd).map((m) => [m, ...AB.flatMap((a, i) => [...STORE.map(([, ind]) => col(`retu|${i + 1}|${ind}`, 1, 1000, m)),
      col(`cpi|${CPG[i + 1]}|2`, 1, 0, m), col(`jv|${i + 1}|3`, 1, 0, m), col(`ei|${i + 1}`, 0, 0, m), col(`hs|${i + 1}`, 1, 0, m)])]));

  // Rates, dollar, commodities, trade, new home prices (monthly)
  const FIN = [['gov10y','fin|21',2],['usdcad','fx|25',4],['bcpi_energy','bcpi|3',1],['rmpi_crude','rmpi|3',1],
    ['exp_all','trade|2|1',2,1000],['exp_us','trade|2|2',2,1000],['imp_all','trade|1|1',2,1000],['imp_us','trade|1|2',2,1000],
    ['exp_energy','exp|14',2,1000],['exp_auto','exp|105',2,1000],['exp_metal','exp|39',2,1000],['exp_forest','exp|69',2,1000],['exp_farm','exp|2',2,1000],['exp_cons','exp|121',2,1000],
    ['nhpi','nhpi|1',1],['nhpi_tor','nhpi|20',1],['nhpi_cgy','nhpi|35',1],['nhpi_edm','nhpi|36',1],['nhpi_van','nhpi|39',1]];
  const finEnd = maxMonth(FIN.map((c) => c[1]));
  const fin = csv(['month', ...FIN.map((c) => c[0])], range('2019-01', finEnd).map((m) => [m, ...FIN.map(([n, k, d, div]) => col(k, d, div, m))]));

  // Alberta, Edmonton and Calgary (monthly)
  const ABF = [['ab_emp','lfs|10|3',1],['ab_ur','lfs|10|7',1],['edm_emp','cma|46|3',1],['edm_ur','cma|46|5',1],['cgy_emp','cma|44|3',1],['cgy_ur','cma|44|5',1],
    ['hs_edm','hscma|44',1],['hs_cgy','hscma|43',1],['cpi_ab','cpi|23|2',1],['cpi_edm','cpi|24|2',1],['cpi_cgy','cpi|25|2',1],['cpi_ca','cpi|2|2',1],['bcpi_energy','bcpi|3',1]];
  const abEnd = maxMonth(ABF.map((c) => c[1]));
  const ab = csv(['month', ...ABF.map((c) => c[0])], range('2019-01', abEnd).map((m) => [m, ...ABF.map(([n, k, d, div]) => col(k, d, div, m))]));

  // Household debt (quarterly)
  const qs = Object.keys(S['hh|11'] || {}).sort().filter((m) => m >= '2019-01');
  const hh = csv(['quarter','debt_income','dsr','dsr_mortgage'], qs.map((m) => [m.slice(0, 4) + '-Q' + (Math.floor((+m.slice(5, 7) - 1) / 3) + 1), rd(g('hh|11', m), 1), rd(g('dsr|22', m), 2), rd(g('dsr|23', m), 2)]));

  // Average two-bedroom rents (annual, CMHC October survey)
  const RC = [['edm', 148], ['cgy', 146], ['tor', 125], ['van', 184], ['mtl', 46]];
  const ys = [...new Set(RC.flatMap(([, id]) => Object.keys(S['rent|' + id] || {})))].sort().filter((m) => m >= '2015');
  const rents = csv(['year', ...RC.map(([c]) => 'rent_' + c)], ys.map((m) => [m.slice(0, 4), ...RC.map(([, id]) => rd(g('rent|' + id, m), 0))]));

  return {nat, prov, snap, fin, ab, hh, rents, pdet, errors, ends: {nat: natEnd, prov: provEnd, pdet: pdEnd, fin: finEnd, ab: abEnd}};
}

// Run in a browser tab on https://ised-isde.canada.ca (Office of the Superintendent of Bankruptcy).
// Finds the latest monthly insolvency workbook, unzips it in the browser and returns CSV text.
async function buildInsolvency() {
  const pkg = await fetch('https://open.canada.ca/data/api/action/package_show?id=746709f1-c729-44a1-ba84-7be5eadd3664').then((r) => r.json());
  const url = pkg.result.resources.map((r) => r.url).find((u) => /historical_insolvency_statistics_monthly.*\.xlsx$/i.test(u));
  const buf = new Uint8Array(await fetch(url.replace(/^https:\/\/ised-isde\.canada\.ca/, '')).then((r) => r.arrayBuffer()));
  const dv = new DataView(buf.buffer);
  let eocd = -1; for (let i = buf.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  const files = {}; let off = dv.getUint32(eocd + 16, true);
  for (let k = 0, n = dv.getUint16(eocd + 10, true); k < n; k++) {
    const fnl = dv.getUint16(off + 28, true), exl = dv.getUint16(off + 30, true), cml = dv.getUint16(off + 32, true);
    files[new TextDecoder().decode(buf.slice(off + 46, off + 46 + fnl))] = {comp: dv.getUint16(off + 10, true), cs: dv.getUint32(off + 20, true), lho: dv.getUint32(off + 42, true)};
    off += 46 + fnl + exl + cml;
  }
  const read = async (name) => {
    const f = files[name]; const l = f.lho; const s = l + 30 + dv.getUint16(l + 26, true) + dv.getUint16(l + 28, true); const data = buf.slice(s, s + f.cs);
    if (f.comp === 0) return new TextDecoder().decode(data);
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
  const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
  const strs = [...xml(await read('xl/sharedStrings.xml')).getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
  const rows = [...xml(await read('xl/worksheets/sheet1.xml')).getElementsByTagName('row')].map((r) => [...r.getElementsByTagName('c')].map((c) => { const v = c.getElementsByTagName('v')[0]; return [c.getAttribute('r'), v ? (c.getAttribute('t') === 's' ? strs[+v.textContent] : v.textContent) : '']; }));
  const colIdx = (ref) => { let n = 0; for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const label = (r) => ((r.find((c) => c[0].startsWith('B')) || ['', ''])[1] || '').trim();
  const geo = (r) => ((r.find((c) => c[0].startsWith('A')) || ['', ''])[1] || '').trim();
  const PROVS = {NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick', QC: 'Quebec', ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia'};
  const want = {Canada: {'Consumer Insolvencies': 'ins_cons', 'Consumer Bankruptcies': 'ins_cons_bk', 'Consumer Proposals': 'ins_cons_prop', 'Business Insolvencies': 'ins_bus'}};
  for (const [code, name] of Object.entries(PROVS)) want[name] = {'Consumer Insolvencies': code === 'AB' ? 'ins_cons_ab' : 'ins_cons_' + code.toLowerCase()};
  const norm = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  let region = ''; const pick = {};
  rows.forEach((r, i) => { const g0 = geo(r); if (g0) { const parts = g0.split('/').map(norm); region = Object.keys(want).find((k) => parts.includes(k)) || '_other'; } const w = want[region]; if (!w) return; const lb = label(r).split('/')[0].trim(); if (w[lb] && pick[w[lb]] == null) pick[w[lb]] = i; });
  const ser = {}; let end = '0000-00';
  for (const [k, i] of Object.entries(pick)) { ser[k] = {}; rows[i].forEach((c) => { const ci = colIdx(c[0]); if (ci < 2 || c[1] === '') return; const t = 1987 * 12 + ci - 2; if (t < 2019 * 12) return; const m = Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); ser[k][m] = +c[1]; if (m > end) end = m; }); }
  const keys = ['ins_cons', 'ins_cons_bk', 'ins_cons_prop', 'ins_bus', 'ins_cons_ab', 'ins_cons_nl', 'ins_cons_pe', 'ins_cons_ns', 'ins_cons_nb', 'ins_cons_qc', 'ins_cons_on', 'ins_cons_mb', 'ins_cons_sk', 'ins_cons_bc'];
  const out = ['month,' + keys.join(',')];
  for (let t = 2019 * 12; t <= +end.slice(0, 4) * 12 + (+end.slice(5, 7)) - 1; t++) { const m = Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); out.push([m, ...keys.map((k) => (ser[k] && ser[k][m] != null ? ser[k][m] : ''))].join(',')); }
  return {ins: out.join('\n') + '\n', source: url, end};
}

// Run in a browser tab on https://www.bankofcanada.ca (Valet API, same origin).
// Policy rate: value at month end (or latest day so far). Prime and 5-year mortgage: monthly averages.
async function buildRates() {
  const r = await fetch('/valet/observations/V39079,V80691311,V80691335/json?start_date=2019-01-01').then((x) => x.json());
  const by = {};
  r.observations.forEach((o) => {
    const m = o.d.slice(0, 7); const b = by[m] || (by[m] = {pol: null, pr: [], mo: []});
    if (o.V39079 && o.V39079.v !== '') b.pol = +o.V39079.v;
    if (o.V80691311 && o.V80691311.v !== '') b.pr.push(+o.V80691311.v);
    if (o.V80691335 && o.V80691335.v !== '') b.mo.push(+o.V80691335.v);
  });
  const avg = (a) => (a.length ? (+(a.reduce((s, v) => s + v, 0) / a.length).toFixed(2)).toString() : '');
  const rows = Object.keys(by).sort().map((m) => [m, by[m].pol == null ? '' : by[m].pol, avg(by[m].pr), avg(by[m].mo)].join(','));
  return {rates: 'month,policy,prime,mort5\n' + rows.join('\n') + '\n'};
}

// Wrap CSV text for transfer out of the browser: returns 'TRKB64:<base64 JSON>:TRKEND'.
// files is {"name.csv": "csv text"}; tracker_extract.py decodes it and checks each SHA-256.
async function packTracker(files) {
  const sha256 = {};
  for (const [k, v] of Object.entries(files)) sha256[k] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const bytes = new TextEncoder().encode(JSON.stringify({files, sha256}));
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return 'TRKB64:' + btoa(bin) + ':TRKEND';
}

// Usage in the built-in browser (paste this whole file, then one of these lines):
//   on https://www150.statcan.gc.ca :  const t = await buildTracker(); await packTracker({'canada_national_monthly.csv': t.nat, 'canada_provinces_monthly.csv': t.prov, 'canada_provinces_snapshot.csv': t.snap, 'markets_trade.csv': t.fin, 'alberta.csv': t.ab, 'household_debt.csv': t.hh, 'rents.csv': t.rents, 'provincial_detail.csv': t.pdet})
//   on https://www.bankofcanada.ca/rates/ :  await packTracker({'rates.csv': (await buildRates()).rates})
//   on https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en :  await packTracker({'insolvency.csv': (await buildInsolvency()).ins})
