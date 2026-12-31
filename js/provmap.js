// Province map: a map of Canada coloured by the chosen measure, with a trend chart for the selected province.
window.PM = {measure: 'spend', opt: 'tot', geo: 'AB'};
(function () {
  const NAME = {CA: 'Canada', NL: 'Newfoundland and Labrador', PE: 'Prince Edward Island', NS: 'Nova Scotia', NB: 'New Brunswick', QC: 'Quebec', ON: 'Ontario', MB: 'Manitoba', SK: 'Saskatchewan', AB: 'Alberta', BC: 'British Columbia', YT: 'Yukon', NT: 'Northwest Territories', NU: 'Nunavut'};
  const PROVS = ['NL', 'PE', 'NS', 'NB', 'QC', 'ON', 'MB', 'SK', 'AB', 'BC'];
  // [row, column]; odd rows are shifted half a hex to the right
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mlab = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const back = (m, k) => TR.sh(m, -k);
  const STORES = [['tot', 'All stores'], ['real', 'All stores, after inflation'], ['food', 'Food & beverage'], ['auto', 'Motor vehicles & parts'], ['gm', 'General merchandise'], ['hlth', 'Health & personal care'], ['gas', 'Gas stations'], ['cloth', 'Clothing & accessories'], ['furn', 'Furniture & electronics']];
  const sg = (v, d = 1) => (v > 0 ? '+' : '') + v.toFixed(d);
  // Each measure returns a value for (geo, month) or null.
  const M = {
    spend: {label: 'Consumer spending', unit: '%', dir: 1, center: 0, basis: 'compared with the same month of 2019', src: ['pdet'],
      note: 'Retail sales, % change from the same month of 2019. Statistics Canada publishes store types by province only before seasonal adjustment, so each month is compared with the same month before the pandemic. “After inflation” divides by the province\'s CPI.',
      phrase: (o) => 'retail spending (' + STORES.find((s) => s[0] === o)[1].toLowerCase() + ')',
      val: (g, m, o) => { const R = PM.rows.pdet, a = R.get(m), b = R.get('2019' + m.slice(4)); if (!a || !b) return null;
        if (o === 'real') { const x = a[g + '_tot'], y = b[g + '_tot'], c1 = a[g + '_cpi'], c0 = b[g + '_cpi']; return x != null && y && c1 && c0 ? ((x / c1) / (y / c0) - 1) * 100 : null; }
        const x = a[g + '_' + o], y = b[g + '_' + o]; return x != null && y ? (x / y - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'Statistics Canada, table 20-10-0056-01 (unadjusted) and 18-10-0004-01.'},
    emp: {label: 'Employment', unit: '%', dir: 1, center: 0, basis: 'compared with January 2020', src: ['prov', 'nat'], note: 'Labour Force Survey, seasonally adjusted, % change from January 2020.',
      phrase: () => 'employment',
      val: (g, m) => { const v = PM.lfs(g, 'emp', m), b = PM.lfs(g, 'emp', '2020-01'); return v != null && b ? (v / b - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'Statistics Canada, table 14-10-0287-01.'},
    ur: {label: 'Unemployment rate', unit: 'level', dir: -1, center: 'CA', basis: '', src: ['prov', 'nat'], note: 'Labour Force Survey, seasonally adjusted. Colours compare each province with the Canadian rate.',
      phrase: () => 'the unemployment rate', val: (g, m) => PM.lfs(g, 'ur', m), fmt: (v) => v.toFixed(1) + '%', source: 'Statistics Canada, table 14-10-0287-01.'},
    cpi: {label: 'Inflation', unit: '%', pl: true, dir: 'target', center: 2, basis: 'on a year earlier', src: ['pdet'], note: 'Consumer Price Index, % change from a year earlier. Colours show distance from the Bank of Canada\'s 2% target.',
      phrase: () => 'consumer prices',
      val: (g, m) => { const a = PM.rows.pdet.get(m), b = PM.rows.pdet.get(back(m, 12)); const x = a && a[g + '_cpi'], y = b && b[g + '_cpi']; return x != null && y ? (x / y - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'Statistics Canada, table 18-10-0004-01.'},
    jvr: {label: 'Job vacancy rate', unit: 'level', dir: 1, center: 'CA', basis: '', src: ['pdet'], note: 'Vacant jobs as a % of all jobs, seasonally adjusted. Colours compare each province with Canada. No data for April to September 2020.',
      phrase: () => 'the job vacancy rate', val: (g, m) => { const a = PM.rows.pdet.get(m); return a ? a[g + '_jvr'] : null; }, fmt: (v) => v.toFixed(1) + '%', source: 'Statistics Canada, table 14-10-0432-01.'},
    ei: {label: 'People on EI', unit: '%', dir: -1, center: 0, basis: 'compared with January 2020', src: ['pdet'], note: 'Regular Employment Insurance beneficiaries, seasonally adjusted, % change from January 2020.',
      phrase: () => 'the number of people on regular EI',
      val: (g, m) => { const a = PM.rows.pdet.get(m), b = PM.rows.pdet.get('2020-01'); const x = a && a[g + '_ei'], y = b && b[g + '_ei']; return x != null && y ? (x / y - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'Statistics Canada, table 14-10-0011-01.'},
    hs: {label: 'Housing starts', unit: '%', pl: true, dir: 1, center: 0, basis: 'compared with the 2019 average', src: ['pdet'], note: 'Seasonally adjusted annual rate, three-month average, % change from the 2019 average.',
      phrase: () => 'housing starts',
      val: (g, m) => { let s = 0; for (let k = 0; k < 3; k++) { const a = PM.rows.pdet.get(back(m, k)); const v = a && a[g + '_hs']; if (v == null) return null; s += v; }
        let b = 0, n = 0; for (let k = 1; k <= 12; k++) { const a = PM.rows.pdet.get('2019-' + String(k).padStart(2, '0')); const v = a && a[g + '_hs']; if (v != null) { b += v; n++; } }
        return n && b ? ((s / 3) / (b / n) - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'CMHC via Statistics Canada, table 34-10-0158-01.'},
    ins: {label: 'Consumer insolvencies', unit: '%', pl: true, dir: -1, center: 0, basis: 'over 12 months, compared with the 12 months before', src: ['ins'], note: 'Consumer bankruptcies and proposals filed over the last 12 months, % change from the 12 months before. Not seasonally adjusted.',
      phrase: () => 'consumer insolvencies',
      val: (g, m) => { const c = g === 'CA' ? 'ins_cons' : 'ins_cons_' + g.toLowerCase(); let s = 0, p = 0;
        for (let k = 0; k < 12; k++) { const a = PM.rows.ins.get(back(m, k)), b = PM.rows.ins.get(back(m, k + 12)); const x = a && a[c], y = b && b[c]; if (x == null || y == null) return null; s += x; p += y; }
        return p ? (s / p - 1) * 100 : null; },
      fmt: (v) => sg(v) + '%', source: 'Office of the Superintendent of Bankruptcy.'},
  };
  PM.M = M; PM.NAME = NAME;
  const ready = () => { const st = M[PM.measure].src.map((s) => dash.data(s).status); if (st.includes('error')) return 'error'; return st.every((s) => s === 'ok') ? 'ok' : 'wait'; };
  const prep = () => {
    PM.rows = PM.rows || {};
    for (const id of ['pdet', 'ins']) if (dash.data(id).status === 'ok' && !PM.rows[id]) PM.rows[id] = new Map(TR.num(id).map((r) => [r.month, r]));
    if (dash.data('prov').status === 'ok' && dash.data('nat').status === 'ok' && !PM.lfsRows) {
      PM.lfsRows = new Map(TR.num('prov').map((r) => [r.month, r]));
      const nat = new Map(TR.num('nat').map((r) => [r.month, r]));
      PM.lfs = (g, k, m) => { if (g === 'CA') { const r = nat.get(m); return r ? r[k === 'emp' ? 'emp' : 'urate'] : null; } const r = PM.lfsRows.get(m); return r ? r[g + '_' + k] : null; };
    }
  };
  const months = () => { const s = new Set(); for (const id of ['pdet', 'ins']) if (PM.rows[id]) PM.rows[id].forEach((_, m) => s.add(m)); if (PM.lfsRows) PM.lfsRows.forEach((_, m) => s.add(m)); return [...s].filter((m) => m >= '2020-01').sort(); };
  // Latest month with values for at least 8 provinces.
  PM.latest = () => { const ms = months(); const ms_ = M[PM.measure]; for (let i = ms.length - 1; i >= 0; i--) { const n = PROVS.filter((g) => ms_.val(g, ms[i], PM.opt) != null).length; if (n >= 8) return ms[i]; } return null; };
  const score = (v, ca) => { const d = M[PM.measure]; const c = d.center === 'CA' ? ca : d.center; return d.dir === 'target' ? -Math.abs(v - c) : (v - c) * d.dir; };
  const RAMP = d3.interpolateRgbBasis(['#8c2d1e', '#d9774b', '#f1d9a6', '#f4f1e4', '#a9cdbd', '#3f8f88', '#0f4c6b']);
  PM.color = (t) => RAMP((Math.max(-1, Math.min(1, t)) + 1) / 2);
  // Months with values for at least 8 provinces (the time slider's stops), cached per measure.
  PM.cache = {};
  PM.stops = () => { const k = PM.measure + '|' + PM.opt; if (PM.cache[k]) return PM.cache[k].stops; const d = M[PM.measure];
    const stops = months().filter((m) => PROVS.filter((g) => d.val(g, m, PM.opt) != null).length >= 8);
    let sp = 0; stops.forEach((m) => { const ca = d.val('CA', m, PM.opt); PROVS.forEach((g) => { const v = d.val(g, m, PM.opt); if (v != null) sp = Math.max(sp, Math.abs(score(v, ca))); }); });
    PM.cache[k] = {stops, span: sp}; return stops; };
  const state = () => {
    prep(); const d = M[PM.measure]; const stops = PM.stops(); if (!stops.length) return null;
    const m = PM.month && stops.includes(PM.month) ? PM.month : stops[stops.length - 1];
    const vals = {}; [...PROVS, 'CA'].forEach((g) => { vals[g] = d.val(g, m, PM.opt); });
    const sc = PROVS.filter((g) => vals[g] != null).map((g) => Math.abs(score(vals[g], vals.CA)));
    const span = PM.month ? Math.max(PM.cache[PM.measure + '|' + PM.opt].span * 0.6, 0.5) : Math.max(d3.max(sc) || 1, 0.5);
    return {d, m, vals, span};
  };
  PM.redraw = () => ['pmap', 'pmap-head', 'pmap-ctl', 'pmap-legend', 'pmap-chart', 'pmap-table', 'pmap-time'].forEach((n) => dash.draw(n));
  // Time machine: slider and play button that step the map through the months.
  PM.stop = () => { if (PM.timer) { clearInterval(PM.timer); PM.timer = null; } };
  dash.draw('pmap-time', (el) => {
    if (ready() !== 'ok') return; prep(); const stops = PM.stops(); if (!stops.length) { el.replaceChildren(); return; }
    const i = PM.month && stops.includes(PM.month) ? stops.indexOf(PM.month) : stops.length - 1;
    if (!el._b) {
      el._b = true; el.replaceChildren();
      const play = TR.cell('button', '▶', 'pm-play'); play.type = 'button'; play.setAttribute('aria-label', 'Play through time');
      const rng = document.createElement('input'); rng.type = 'range'; rng.className = 'pm-range'; rng.setAttribute('aria-label', 'Month shown on the map');
      const lab = TR.cell('b', '', 'pm-month'); const live = TR.cell('button', 'Latest', 'pm-latest'); live.type = 'button';
      el.append(play, rng, lab, live);
      rng.addEventListener('input', () => { PM.stop(); const st = PM.stops(); PM.month = +rng.value >= st.length - 1 ? null : st[+rng.value]; PM.redraw(); });
      live.addEventListener('click', () => { PM.stop(); PM.month = null; PM.redraw(); });
      play.addEventListener('click', () => {
        if (PM.timer) { PM.stop(); PM.redraw(); return; }
        const st = PM.stops(); let j = PM.month ? st.indexOf(PM.month) : -1; if (j < 0 || j >= st.length - 1) j = 0;
        PM.month = st[j]; PM.redraw();
        PM.timer = setInterval(() => { const st2 = PM.stops(); j++; if (j >= st2.length) { PM.stop(); PM.month = null; } else PM.month = st2[j]; ['pmap', 'pmap-head', 'pmap-legend', 'pmap-table', 'pmap-time'].forEach((n) => dash.draw(n)); if (!PM.timer) PM.redraw(); }, 280);
      });
    }
    const rng = el.querySelector('.pm-range'); rng.min = 0; rng.max = stops.length - 1; rng.value = i;
    rng.style.setProperty('--p', (stops.length > 1 ? i / (stops.length - 1) * 100 : 100) + '%');
    el.querySelector('.pm-month').textContent = mlab(stops[i]);
    el.querySelector('.pm-play').textContent = PM.timer ? '❚❚' : '▶';
    el.querySelector('.pm-play').setAttribute('aria-label', PM.timer ? 'Pause' : 'Play through time');
    el.querySelector('.pm-latest').hidden = !PM.month;
  });
  PM.pick = (g) => { PM.geo = g; PM.redraw(); };

  dash.draw('pmap-ctl', (el) => {
    el.replaceChildren();
    const grp = (title, items, cur, on) => { const box = TR.cell('div', null, 'pm-grp'); box.appendChild(TR.cell('h4', title)); const list = TR.cell('div', null, 'pm-list'); box.appendChild(list);
      items.forEach(([k, lab]) => { const b = TR.cell('button', lab, 'pm-opt'); b.type = 'button'; b.setAttribute('aria-pressed', String(k === cur)); b.addEventListener('click', () => on(k)); list.appendChild(b); }); el.appendChild(box); };
    grp('Measure', Object.entries(M).map(([k, v]) => [k, v.label]), PM.measure, (k) => { PM.stop(); PM.month = null; PM.measure = k; PM.redraw(); });
    if (PM.measure === 'spend') grp('Store type', STORES, PM.opt, (k) => { PM.stop(); PM.month = null; PM.opt = k; PM.redraw(); });
  });

  // Map shapes: Natural Earth 1:50m provinces, simplified (data/canada.topo.json).
  PM.loadShapes = () => {
    if (PM.shapes || PM.shapesLoading) return;
    PM.shapesLoading = fetch('data/canada.topo.json').then((r) => r.json()).then((t) => { PM.shapes = topojson.feature(t, t.objects.can).features; dash.draw('pmap'); })
      .catch(() => { PM.shapes = 'error'; dash.draw('pmap'); });
  };
  // Small Atlantic provinces get a label in the ocean with a leader line; offsets are in map widths.
  const CALLOUT = {PE: [0.1, -0.035], NS: [0.085, 0.03], NB: [0.005, 0.075]};
  dash.draw('pmap', (el) => {
    const r = ready(); if (r === 'wait') return;
    PM.loadShapes(); if (!PM.shapes) return;
    el.classList.remove('dash-skeleton');
    if (r === 'error' || PM.shapes === 'error') { TR.msg(el, 'The map could not load.'); return; }
    const s = state(); if (!s) { TR.msg(el, 'No recent data for this measure.'); return; }
    const W = Math.min(Math.max(el.clientWidth, 280), 620), H = Math.round(W * 0.86);
    const fc = {type: 'FeatureCollection', features: PM.shapes};
    const proj = d3.geoConicConformal().rotate([96, 0]).parallels([49, 77]).fitExtent([[4, 4], [W - Math.round(W * 0.1) - 4, H - 4]], fc);
    const path = d3.geoPath(proj);
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('viewBox', '0 0 ' + W + ' ' + H).attr('role', 'group').attr('aria-label', 'Map of Canada by province: ' + s.d.label);
    const fillOf = (g) => { const v = s.vals[g]; return v != null ? PM.color(score(v, s.vals.CA) / s.span) : null; };
    const shapes = svg.append('g');
    const order = [...PM.shapes].sort((a, b) => (a.id === PM.geo) - (b.id === PM.geo));
    order.forEach((f) => {
      const g = f.id; const v = s.vals[g]; const has = v != null;
      const gg = shapes.append('g').attr('class', 'pm-shape' + (has ? '' : ' none') + (PM.geo === g ? ' sel' : ''));
      gg.append('path').attr('d', path(f)).style('fill', has ? fillOf(g) : 'var(--color-border-line)');
      gg.append('title').text(NAME[g] + ': ' + (has ? s.d.fmt(v) : 'not covered by this survey'));
      if (has) gg.attr('tabindex', 0).attr('role', 'button').attr('aria-label', NAME[g] + ', ' + s.d.fmt(v)).attr('aria-pressed', String(PM.geo === g))
        .on('click', () => PM.pick(g)).on('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); PM.pick(g); } });
    });
    const labels = svg.append('g').attr('class', 'pm-labels');
    PM.shapes.forEach((f) => {
      const g = f.id; const has = s.vals[g] != null; let [x, y] = path.centroid(f);
      if (g === 'NU') { [x, y] = proj([-92, 66]); } if (g === 'NT') { [x, y] = proj([-120, 64]); } if (g === 'QC') { [x, y] = proj([-72, 51]); } if (g === 'ON') { [x, y] = proj([-86, 50]); } if (g === 'NL') { [x, y] = proj([-62, 53.5]); } if (g === 'BC') { [x, y] = proj([-124, 54.5]); }
      const c = CALLOUT[g];
      const lg = labels.append('g').attr('class', 'pm-lab' + (has ? '' : ' none'));
      if (c) {
        const lx = x + c[0] * W, ly = y + c[1] * W;
        lg.append('line').attr('x1', x).attr('y1', y).attr('x2', lx).attr('y2', ly);
        const dot = lg.append('circle').attr('cx', lx).attr('cy', ly).attr('r', Math.max(9, W / 42)).attr('class', 'pm-dot' + (PM.geo === g ? ' sel' : '')).style('fill', has ? fillOf(g) : 'var(--color-border-line)');
        if (has) dot.on('click', () => PM.pick(g)).append('title').text(NAME[g] + ': ' + s.d.fmt(s.vals[g]));
        x = lx; y = ly;
      }
      lg.append('text').attr('x', x).attr('y', y).attr('dy', '0.35em').attr('text-anchor', 'middle').text(g);
      if (has && !c && W >= 420) lg.append('text').attr('class', 'pm-val').attr('x', x).attr('y', y + 13).attr('dy', '0.35em').attr('text-anchor', 'middle').text(s.d.fmt(s.vals[g]));
    });
  });

  dash.draw('pmap-legend', (el) => {
    if (ready() !== 'ok') return; const s = state(); if (!s) { el.replaceChildren(); return; }
    const d = s.d; el.replaceChildren();
    const c = d.center === 'CA' ? s.vals.CA : d.center; const W = 240;
    const bar = TR.cell('div', null, 'pm-bar'); bar.style.background = 'linear-gradient(90deg,' + d3.range(0, 1.01, 0.1).map((t) => PM.color(t * 2 - 1)).join(',') + ')'; bar.style.width = W + 'px';
    const lab = TR.cell('div', null, 'pm-ticks'); lab.style.width = W + 'px';
    let lo, hi;
    if (d.dir === 'target') { lo = 'Far from ' + c + '%'; hi = 'Near ' + c + '% target'; }
    else { const a = c - s.span * d.dir, b = c + s.span * d.dir; lo = d.fmt(a); hi = d.fmt(b); }
    lab.append(TR.cell('span', 'Worse · ' + lo), TR.cell('span', d.dir === 'target' ? '' : (d.center === 'CA' ? 'Canada ' + d.fmt(c) : d.fmt(c))), TR.cell('span', hi + ' · Better'));
    el.append(bar, lab);
  });

  dash.draw('pmap-head', (el) => {
    if (ready() !== 'ok') return; const s = state(); el.classList.remove('dash-skeleton'); if (!s) { el.textContent = ''; return; }
    let g = PM.geo; if (s.vals[g] == null) { g = 'CA'; }
    const v = s.vals[g], d = s.d; el.replaceChildren();
    const vb = d.pl ? ' were' : ' was'; const flat = d.unit === '%' && Math.abs(v) < 0.05;
    el.append('In ', TR.cell('b', NAME[g]), ', as of ' + mlab(s.m) + ', ' + d.phrase(PM.opt) + vb + (flat ? ' ' : d.unit === '%' ? (v >= 0 ? ' up ' : ' down ') : ' '));
    const b = TR.cell('b', flat ? 'unchanged' : d.unit === '%' ? Math.abs(v).toFixed(1) + '%' : d.fmt(v)); b.className = 'pm-num'; b.style.color = PM.color(score(v, s.vals.CA) / s.span * 1.3); el.appendChild(b);
    el.append((d.basis ? ' ' + d.basis : '') + (g !== 'CA' && s.vals.CA != null ? ' (Canada: ' + d.fmt(s.vals.CA) + ').' : '.'));
  });

  dash.draw('pmap-chart', (el) => {
    const r = ready(); if (r === 'wait') return; el.classList.remove('dash-skeleton'); if (r === 'error') { TR.msg(el, 'This chart could not load its data.'); return; }
    prep(); const d = M[PM.measure]; const g = PM.geo; const ms = months();
    const rows = ms.map((m) => ({month: m, sel: d.val(g, m, PM.opt), ca: g === 'CA' ? null : d.val('CA', m, PM.opt)}));
    while (rows.length && rows[rows.length - 1].sel == null && rows[rows.length - 1].ca == null) rows.pop();
    const box = document.querySelector('.tr-chips[data-chart=pmap]'); if (box) { const b = box.querySelector('[data-key=sel]'); if (b) b.textContent = NAME[g]; const c = box.querySelector('[data-key=ca]'); if (c) c.hidden = g === 'CA'; }
    const note = document.getElementById('pm-note'); if (note) note.textContent = d.note;
    const src = document.getElementById('pm-src'); if (src) src.textContent = 'Source: ' + d.source;
    const ttl = document.getElementById('pm-title'); if (ttl) ttl.textContent = d.label + (PM.measure === 'spend' ? ': ' + STORES.find((x) => x[0] === PM.opt)[1].toLowerCase() : '') + ', ' + NAME[g];
    TR.chart(el, {id: 'pmap', mode: 'level', zero: d.unit === '%', ref: d.dir === 'target' ? 2 : null, fmt: (v) => (d.unit === '%' ? (v > 0 ? '+' : '') + v + '%' : v + '%'), tfmt: d.fmt, aria: d.label + ' by month', rows, series: [{k: 'sel', label: NAME[g]}, {k: 'ca', label: 'Canada'}]});
  });

  dash.draw('pmap-table', (tb) => {
    if (ready() !== 'ok') return; const s = state(); tb.replaceChildren(); if (!s) return;
    const head = document.getElementById('pm-th'); if (head) head.textContent = s.d.label + ', ' + mlab(s.m);
    const order = ['CA', ...PROVS.filter((g) => s.vals[g] != null).sort((a, b) => score(s.vals[b], s.vals.CA) - score(s.vals[a], s.vals.CA))];
    order.forEach((g, i) => { const tr = document.createElement('tr'); tr.dataset.key = g; tr.className = (g === 'CA' ? 'ca' : '') + (PM.geo === g ? ' sel' : ''); tr.style.cursor = 'pointer'; tr.addEventListener('click', () => PM.pick(g));
      tr.appendChild(TR.cell('td', g === 'CA' ? 'Canada' : i + '. ' + NAME[g]));
      const td = TR.cell('td'); const sw = TR.cell('i', null, 'pm-sw'); sw.style.background = PM.color(score(s.vals[g], s.vals.CA) / s.span); td.append(sw, s.d.fmt(s.vals[g])); tr.appendChild(td); tb.appendChild(tr); });
  });
})();
