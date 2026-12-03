// Northbound Economics: briefing, scorecard, calendar, credit risk, downloads.
const PS = (k, label, v) => ({k, label, v});
const ppc = (v) => v + '%';
const ppc2 = (v) => v.toFixed(2) + '%';
const PRO = {
  stress: {draw: 'c-stress', srcs: ['stress'], cfg: () => ({mode: 'level', ref: 0, fmt: (v) => (v > 0 ? '+' : '') + v, tfmt: (v) => (v > 0 ? '+' : '') + v.toFixed(2), aria: 'Household credit stress index, standard deviations from normal', rows: dash.data('stress').data, series: [PS('index', 'Credit stress index'), PS('c_ins', 'Insolvencies'), PS('c_ur', 'Unemployment change'), PS('c_ei', 'People on EI'), PS('c_mort', 'Mortgage rate'), PS('c_dsr', 'Debt service ratio'), PS('c_wage', 'Real wages (inverted)')]})},
  shock: {draw: 'c-shock', srcs: ['shock'], cfg: () => ({mode: 'level', zero: true, fmt: (v) => (v > 0 ? '+' : '') + v + '%', tfmt: (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%', aria: 'Change in monthly payment at renewal for a 5-year fixed mortgage taken five years earlier', rows: dash.data('shock').data, series: [PS('change_pct', 'Payment change at renewal')]})},
  shockrates: {draw: 'c-shockrates', srcs: ['shock'], cfg: () => ({mode: 'level', zero: true, fmt: ppc, tfmt: ppc2, aria: 'Posted 5-year mortgage rate now and five years earlier', rows: dash.data('shock').data, series: [PS('rate_now', 'Rate at renewal (now)'), PS('rate_then', 'Rate five years earlier')]})},
};
Object.entries(PRO).forEach(([id, c]) => {
  TR.charts.push(c.draw);
  dash.draw(c.draw, (el) => {
    const st = c.srcs.map((s) => dash.data(s).status);
    if (st.includes('error')) { el.classList.remove('dash-skeleton'); TR.msg(el, 'This chart could not load its data.'); return; }
    if (st.some((s) => s !== 'ok')) return;
    el.classList.remove('dash-skeleton');
    TR.chart(el, {...c.cfg(), id});
  });
});

TR.cell = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
TR.loadMsg = (el, id, what) => { const s = dash.data(id).status; if (s === 'error') { el.classList.remove('dash-skeleton'); TR.msg(el, what + ' could not load.'); return true; } return s !== 'ok'; };

dash.draw('brand-date', (el) => {
  const h = dash.data('headline'); if (h.status !== 'ok') return;
  const r = h.data.find((x) => x.metric === 'emp'); el.textContent = r ? r.latest_month_label : '—';
});

dash.draw('note', (el) => {
  if (TR.loadMsg(el, 'view', 'The note')) return;
  const v = dash.data('view').data; el.classList.remove('dash-skeleton');
  el.replaceChildren();
  el.appendChild(TR.cell('p', 'Chief economist\'s view · ' + (v.author || '') + ' · as of ' + (v.as_of || ''), 'nb-eyebrow'));
  el.appendChild(TR.cell('h2', v.headline, 'nb-headline'));
  el.appendChild(TR.cell('p', v.summary, 'nb-summary'));
  const grid = TR.cell('div', null, 'nb-sections');
  (v.sections || []).forEach((s) => { const d = TR.cell('div', null, 'nb-sec'); d.appendChild(TR.cell('h4', s.title)); d.appendChild(TR.cell('p', s.text)); grid.appendChild(d); });
  el.appendChild(grid);
  const a = TR.cell('a', 'Download the one-page briefing (PDF' + (v.pdf_date ? ', ' + v.pdf_date : '') + ')', 'nb-pdf'); a.href = 'data/briefing.pdf'; a.target = '_blank'; a.rel = 'noopener'; el.appendChild(a);
  el.appendChild(TR.cell('p', v.disclaimer || '', 'nb-disc'));
});

dash.draw('calls', (el) => {
  if (TR.loadMsg(el, 'view', 'The calls')) return;
  const v = dash.data('view').data; el.classList.remove('dash-skeleton'); el.replaceChildren();
  (v.calls || []).forEach((c) => { const d = TR.cell('div', null, 'nb-call'); d.appendChild(TR.cell('span', c.label, 'nb-call-l')); d.appendChild(TR.cell('b', c.view, 'nb-call-v')); d.appendChild(TR.cell('p', c.why)); el.appendChild(d); });
});

dash.draw('fcst', (tb) => {
  const d = dash.data('fcst'); if (d.status === 'error') { tb.replaceChildren(); return; } if (d.status !== 'ok') return;
  tb.replaceChildren();
  d.data.forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.id;
    const td0 = TR.cell('td', r.indicator); td0.appendChild(TR.cell('span', ' ' + r.basis, 'nb-basis')); tr.appendChild(td0);
    ['y2025', 'y2026', 'y2027', 'y2028'].forEach((k, i) => tr.appendChild(TR.cell('td', r[k], i ? 'nb-f' : '')));
    tb.appendChild(tr);
  });
});

dash.draw('heat', (el) => {
  if (TR.loadMsg(el, 'scorecard', 'The scorecard')) return;
  const rows = dash.data('scorecard').data; el.classList.remove('dash-skeleton'); el.replaceChildren();
  const ids = [...new Set(rows.map((r) => r.id))];
  const months = [...new Set(rows.map((r) => r.month))].sort().slice(-12);
  const narrow = el.clientWidth < 620; const show = narrow ? months.slice(-6) : months;
  const t = TR.cell('table', null, 'nb-heat');
  const head = document.createElement('tr'); head.appendChild(TR.cell('th', 'Indicator')); show.forEach((m) => head.appendChild(TR.cell('th', NB.MON[+m.slice(5, 7) - 1].slice(0, 3) + ' ' + m.slice(2, 4)))); head.appendChild(TR.cell('th', 'Latest'));
  const th = document.createElement('thead'); th.appendChild(head); t.appendChild(th);
  const tb = document.createElement('tbody'); let group = null;
  ids.forEach((id) => {
    const rs = rows.filter((r) => r.id === id); const r0 = rs[0];
    if (r0.group !== group) { group = r0.group; const g = document.createElement('tr'); const c = TR.cell('td', group, 'nb-group'); c.colSpan = show.length + 2; g.appendChild(c); tb.appendChild(g); }
    const tr = document.createElement('tr'); tr.appendChild(TR.cell('td', r0.label, 'nb-lab'));
    show.forEach((m) => {
      const r = rs.find((x) => x.month === m); const td = TR.cell('td', '', 'nb-hc');
      if (r) { const s = r.score; const col = r.dir === 0 ? 'var(--color-fg)' : (s >= 0 ? 'var(--color-ok)' : 'var(--color-bad)'); const k = r.dir === 0 ? Math.min(1, Math.abs(r.z) / 2.5) * 0.35 : Math.min(1, Math.abs(s) / 2) * 0.7; td.style.background = 'color-mix(in srgb, ' + col + ' ' + Math.round(6 + k * 100) + '%, var(--color-panel))'; td.title = r0.label + ', ' + r.month_label + ': ' + r.value_label; td.setAttribute('aria-label', td.title); }
      tr.appendChild(td);
    });
    const last = rs.find((x) => x.latest) || rs[rs.length - 1]; tr.appendChild(TR.cell('td', last ? last.value_label : '', 'nb-latest'));
    tb.appendChild(tr);
  });
  t.appendChild(tb); el.appendChild(t);
});

dash.draw('cal', (tb) => {
  const d = dash.data('calendar'); if (d.status === 'error') { tb.replaceChildren(); return; } if (d.status !== 'ok') return;
  tb.replaceChildren();
  const up = d.data.filter((r) => r.status !== 'released').slice(0, 8); const done = d.data.filter((r) => r.status === 'released').slice(-4).reverse();
  [...up, ...done].forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.id; if (r.status === 'released') tr.className = 'nb-done';
    tr.appendChild(TR.cell('td', r.date_label)); tr.appendChild(TR.cell('td', r.time_et + ' ET', 'nb-muted')); tr.appendChild(TR.cell('td', r.release));
    tr.appendChild(TR.cell('td', r.ref_label, 'nb-muted')); tr.appendChild(TR.cell('td', r.measure, 'nb-muted')); tr.appendChild(TR.cell('td', r.previous_label)); tr.appendChild(TR.cell('td', r.actual_label || (r.status === 'today' ? 'today' : r.status === 'awaiting data' ? 'pending update' : '—')));
    tb.appendChild(tr);
  });
});

dash.draw('insprov', (tb) => {
  const d = dash.data('insprov'); if (d.status === 'error') { tb.replaceChildren(); return; } if (d.status !== 'ok') return;
  tb.replaceChildren(); const max = d3.max(d.data, (r) => r.per1000) || 1;
  [...d.data].sort((a, b) => (a.geo === 'CA' ? -1 : b.geo === 'CA' ? 1 : b.per1000 - a.per1000)).forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.geo; if (r.geo === 'CA') tr.className = 'ca';
    tr.appendChild(TR.cell('td', r.province));
    const td = document.createElement('td'); const w = TR.cell('span', null, 'tr-cb'); const i = document.createElement('i'); i.className = 'neg'; i.style.width = Math.round(r.per1000 / max * 80) + 'px'; w.append(i, TR.cell('span', r.per1000.toFixed(2))); td.appendChild(w); tr.appendChild(td);
    tr.appendChild(TR.cell('td', d3.format(',')(r.ins12)));
    tr.appendChild(TR.cell('td', (r.yoy > 0 ? '+' : '') + r.yoy.toFixed(1) + '%', r.yoy > 0 ? 'tr-bad' : r.yoy < 0 ? 'tr-good' : ''));
    tb.appendChild(tr);
  });
});

dash.draw('cr', (el) => {
  const d = dash.data('credit'); if (d.status === 'error') { el.classList.remove('dash-skeleton'); el.textContent = '—'; return; } if (d.status !== 'ok') return;
  const r = d.data[0]; const f = el.dataset.field; const v = r[f]; el.classList.remove('dash-skeleton');
  if (v == null) { el.textContent = '—'; return; }
  el.textContent = f === 'stress' || f === 'stress_year_ago' ? (v > 0 ? '+' : '') + v.toFixed(2) : f === 'shock' || f === 'ins_yoy' ? (v > 0 ? '+' : '') + v.toFixed(1) + '%' : f.startsWith('pay') ? '$' + d3.format(',')(v) : f.startsWith('rate') ? v.toFixed(2) + '%' : f === 'ins_per1000' || f === 'top_per1000' ? v.toFixed(2) : String(v);
  if (el.classList.contains('tr-col')) { el.classList.toggle('tr-bad', v > 0); el.classList.toggle('tr-good', v < 0); }
});

// Downloads: PNG of a chart (with title and source) and CSV of what it plots.
TR.slug = (s) => String(s || 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
TR.save = (filename, data) => { const blob = data instanceof Blob ? data : new Blob([data], {type: 'text/csv'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
TR.saveCSV = (id, title) => {
  const L = TR.last && TR.last[id]; if (!L) return;
  const months = [...new Set(L.series.flatMap((s) => s.pts.map((p) => p[0])))].sort();
  const q = (x) => '"' + String(x).replace(/"/g, '""') + '"';
  const lines = [['month', ...L.series.map((s) => q(s.label + (L.mode === 'index' ? ' (% vs Jan 2020)' : L.mode === 'yoy' ? ' (% y/y)' : '')))].join(',')];
  months.forEach((m) => lines.push([m, ...L.series.map((s) => { const p = s.pts.find((x) => x[0] === m); return p && p[1] != null ? Math.round(p[1] * 1000) / 1000 : ''; })].join(',')));
  TR.save('northbound-' + TR.slug(title) + '.csv', lines.join('\n') + '\n');
};
TR.savePNG = async (card, title, source) => {
  const svg = card.querySelector('.tr-chart svg'); if (!svg) return;
  const W = +svg.getAttribute('width'), H = +svg.getAttribute('height');
  const clone = svg.cloneNode(true); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const a = [svg, ...svg.querySelectorAll('*')], b = [clone, ...clone.querySelectorAll('*')];
  a.forEach((n, i) => { const cs = getComputedStyle(n); ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-size', 'font-family', 'font-weight', 'visibility'].forEach((p) => b[i].style.setProperty(p, cs.getPropertyValue(p))); });
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const cs = getComputedStyle(card); const s = 2, top = 54, bot = 30, pad = 20;
  const c = document.createElement('canvas'); c.width = (W + pad * 2) * s; c.height = (H + top + bot) * s; const x = c.getContext('2d'); x.scale(s, s);
  x.fillStyle = cs.backgroundColor || '#fff'; x.fillRect(0, 0, W + pad * 2, H + top + bot);
  x.fillStyle = cs.color || '#111'; x.font = '600 15px ' + cs.fontFamily; x.fillText(title, pad, 24);
  x.globalAlpha = 0.65; x.font = '11px ' + cs.fontFamily; x.fillText('Northbound Economics · Canadian Economic Tracker', pad, 42); x.globalAlpha = 1;
  x.drawImage(img, pad, top, W, H);
  x.globalAlpha = 0.65; x.font = '11px ' + cs.fontFamily; x.fillText(source, pad, top + H + 20);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  TR.save('northbound-' + TR.slug(title) + '.png', blob);
};
document.querySelectorAll('.nb-dl').forEach((b) => { b.hidden = false; b.addEventListener('click', () => {
  const card = b.closest('.tr-card'); if (!card) return;
  const title = (card.querySelector('h3') || {}).textContent || 'chart';
  const src = (card.querySelector('.nb-src') || {}).textContent || '';
  const chart = card.querySelector('.tr-chips'); const id = chart ? chart.dataset.chart : null;
  if (b.dataset.fmt === 'csv' && id) TR.saveCSV(id, title); else TR.savePNG(card, title, src).catch(() => {});
}); });
