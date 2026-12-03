document.querySelectorAll('.tr-chips').forEach((box) => {
  const set = new Set();
  TR.state[box.dataset.chart] = set;
  box.querySelectorAll('.tr-chip').forEach((b, i) => {
    b.style.setProperty('--chip', dash.colors[i % dash.colors.length]);
    if (b.getAttribute('aria-pressed') === 'true') set.add(b.dataset.key);
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      if (on) set.add(b.dataset.key); else set.delete(b.dataset.key);
      dash.draw(box.dataset.redraw);
    });
  });
});
document.querySelectorAll('#tr-range').forEach((s) => s.addEventListener('change', () => { TR.range = s.value; TR.charts.forEach((n) => dash.draw(n)); }));
document.querySelectorAll('#tr-pm').forEach((s) => s.addEventListener('change', () => { TR.pm = s.value; dash.draw('c-prov'); }));
document.querySelectorAll('#tr-mapm').forEach((s) => s.addEventListener('change', () => { TR.pmap = s.value; dash.draw('provmap'); }));
const tabs = [...document.querySelectorAll('.tr-tab')];
const secs = [...document.querySelectorAll('.tr-sec')];
let current = null;
function showTab(id) {
  if (!secs.some((s) => s.id === id)) id = secs.length ? secs[0].id : null;
  current = id;
  secs.forEach((s) => { s.hidden = s.id !== id; });
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
  dash.redrawVisible();
}
tabs.forEach((t) => t.addEventListener('click', () => { showTab(t.dataset.tab); dash.setLink(t.dataset.tab); }));
document.querySelectorAll('[data-goto]').forEach((t) => t.addEventListener('click', () => {
  showTab(t.dataset.goto); dash.setLink(t.dataset.goto);
  const bar = document.querySelector('.tr-bar'); if (bar) bar.scrollIntoView({behavior: 'smooth', block: 'start'});
}));
showTab((location.hash || '').slice(1));
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== current) showTab(h); });
window.addEventListener('beforeprint', () => secs.forEach((s) => { s.hidden = false; }));
window.addEventListener('afterprint', () => showTab(current));
