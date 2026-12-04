// Small runtime for the Northbound Economics site: loads the data files,
// runs the calculations and redraws the page parts that depend on them.
(function () {
  const FILES = {
    nat: 'canada_national_monthly.csv', prov: 'canada_provinces_monthly.csv', snap: 'canada_provinces_snapshot.csv',
    mkt: 'markets_trade.csv', ab: 'alberta.csv', hh: 'household_debt.csv', rents: 'rents.csv',
    rates: 'rates.csv', ins: 'insolvency.csv', pdet: 'provincial_detail.csv', view: 'view.json', fcst: 'forecast.csv', cal: 'calendar.csv',
  };
  const store = {};
  const calcs = {};
  const draws = {};
  const render = (name) => {
    const fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.closest('[hidden]')) return;
      try { fn(el); } catch (e) { console.error('draw ' + name, e); }
    });
  };
  window.dash = {
    colors: ['#1d4e89', '#c8742c', '#2a9d8f', '#8e5ea2', '#d1495b', '#6c8a2b', '#4f6d8f', '#b5838d', '#c99700', '#3f8fb5'],
    data: (id) => store[id] || {status: 'loading', data: null},
    calc: (id, spec) => { calcs[id] = spec; },
    draw: (name, fn) => { if (fn) draws[name] = fn; else render(name); },
    setLink: (tab) => { history.replaceState(null, '', '#' + tab); },
    redrawVisible: () => Object.keys(draws).forEach(render),
  };
  const runCalcs = () => {
    let progress = true;
    while (progress) {
      progress = false;
      for (const [id, spec] of Object.entries(calcs)) {
        if (store[id]) continue;
        const st = spec.inputs.map((i) => dash.data(i).status);
        if (st.includes('error')) { store[id] = {status: 'error', data: null}; progress = true; continue; }
        if (st.every((s) => s === 'ok')) {
          try { store[id] = {status: 'ok', data: spec.fn(...spec.inputs.map((i) => dash.data(i).data))}; }
          catch (e) { console.error('calc ' + id, e); store[id] = {status: 'error', data: null}; }
          progress = true;
        }
      }
    }
  };
  const start = async () => {
    let stamp = '';
    try { const m = await (await fetch('data/manifest.json', {cache: 'no-cache'})).json(); stamp = m.updated || ''; dash.manifest = m; } catch (e) { /* optional */ }
    const q = stamp ? '?v=' + encodeURIComponent(stamp) : '';
    await Promise.all(Object.entries(FILES).map(async ([id, file]) => {
      try {
        const r = await fetch('data/' + file + q); if (!r.ok) throw new Error(r.status);
        const text = await r.text();
        store[id] = {status: 'ok', data: file.endsWith('.json') ? JSON.parse(text) : d3.csvParse(text)};
      } catch (e) { console.error('load ' + file, e); store[id] = {status: 'error', data: null}; }
    }));
    runCalcs();
    dash.redrawVisible();
    if (dash.manifest && dash.manifest.updated) {
      const d = new Date(dash.manifest.updated);
      document.querySelectorAll('[data-updated]').forEach((el) => { el.textContent = d.toLocaleString('en-CA', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Edmonton'}) + ' MT'; });
    }
  };
  let t = null; let w = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === w) return; w = window.innerWidth; clearTimeout(t); t = setTimeout(dash.redrawVisible, 200); });
  window.addEventListener('load', start);
})();
