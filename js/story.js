// "The story" — a scroll-driven tour of Canada's economy since 2020. The chart on the right
// (on top on phones) stays in place and redraws as each chapter scrolls into view.
// Every number in the text is computed from the data files, so the story stays current.
(function () {
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ml = (m) => MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = {step: 0, built: false};

  const series = () => {
    const nat = TR.num('nat'), rates = TR.num('rates'); if (!nat || !rates) return null;
    const by = new Map(nat.map((r) => [r.month, r]));
    const ur = nat.filter((r) => r.month >= '2020-01' && r.urate != null).map((r) => ({m: r.month, v: r.urate}));
    const cpi = nat.filter((r) => r.month >= '2020-01' && r.cpi != null).map((r) => { const p = by.get(TR.sh(r.month, -12)); return p && p.cpi ? {m: r.month, v: (r.cpi / p.cpi - 1) * 100} : null; }).filter(Boolean);
    const gas = nat.filter((r) => r.month >= '2020-01' && r.cpi_gas != null).map((r) => { const p = by.get(TR.sh(r.month, -12)); return p && p.cpi_gas ? {m: r.month, v: (r.cpi_gas / p.cpi_gas - 1) * 100} : null; }).filter(Boolean);
    const pol = rates.filter((r) => r.month >= '2020-01' && r.policy != null).map((r) => ({m: r.month, v: r.policy}));
    const emp = nat.filter((r) => r.month >= '2020-01' && r.emp != null); const e0 = emp[0].emp;
    const empi = emp.map((r) => ({m: r.month, v: (r.emp / e0 - 1) * 100}));
    return {ur, cpi, gas, pol, empi};
  };
  const ext = (arr, from, to, fn) => arr.filter((p) => p.m >= from && p.m <= to).reduce((best, p) => (!best || fn(p.v, best.v) ? p : best), null);
  const last = (arr) => arr[arr.length - 1];

  // Chapters: text (built from the data), which lines to show, and how far the time axis runs.
  const chapters = (D) => {
    const urPeak = ext(D.ur, '2020-02', '2020-12', (a, b) => a > b);
    const urLow = ext(D.ur, '2021-01', '2023-12', (a, b) => a < b);
    const cpiPeak = ext(D.cpi, '2021-01', '2023-12', (a, b) => a > b);
    const polPeak = ext(D.pol, '2022-01', '2024-12', (a, b) => a > b);
    const polLow = ext(D.pol, '2024-06', '2026-06', (a, b) => a < b);
    const gasPeak = ext(D.gas, '2026-01', '2026-12', (a, b) => a > b);
    const cpi26 = ext(D.cpi, '2026-01', '2026-12', (a, b) => a > b);
    const L = {ur: last(D.ur), cpi: last(D.cpi), pol: last(D.pol), emp: last(D.empi)};
    const f1 = (v) => v.toFixed(1) + '%', f2 = (v) => v.toFixed(2) + '%';
    return [
      {k: 'Before', t: 'A calm start', end: '2020-02', show: ['ur'],
        p: `In February 2020 the unemployment rate was ${f1(D.ur.find((x) => x.m === '2020-02').v)}. Jobs were plentiful, inflation sat near 2% and the Bank of Canada's rate was ${f2(D.pol[0].v)}.`},
      {k: 'The shock', t: 'Three million jobs, gone in weeks', end: '2020-06', show: ['ur'], mark: urPeak,
        p: `COVID shut the country down. Unemployment hit ${f1(urPeak.v)} in ${ml(urPeak.m)}, the highest on modern record, and the Bank cut its rate to ${f2(D.pol.find((x) => x.m === '2020-04').v)}.`},
      {k: 'Recovery', t: 'The fastest bounce-back in memory', end: urLow.m, show: ['ur'], mark: urLow,
        p: `Reopening, government support and cheap money brought workers back. By ${ml(urLow.m)} unemployment was down to ${f1(urLow.v)}, a record low.`},
      {k: 'Inflation', t: 'Then prices took off', end: cpiPeak.m, show: ['cpi'], mark: cpiPeak,
        p: `Supply snarls, strong demand and the war in Ukraine pushed inflation to ${f1(cpiPeak.v)} in ${ml(cpiPeak.m)}, the fastest in about 40 years. Groceries, gas and rent all jumped.`},
      {k: 'Rate hikes', t: 'The Bank slammed on the brakes', end: polPeak.m, show: ['cpi', 'pol'], mark: polPeak, markOn: 'pol',
        p: `The Bank raised its rate ten times, to ${f2(polPeak.v)} by ${ml(polPeak.m)}. Mortgage payments soared, spending cooled and inflation began to fall.`},
      {k: 'Rate cuts', t: 'Easing off', end: polLow.m, show: ['cpi', 'pol'], mark: polLow, markOn: 'pol',
        p: `With inflation back near target, the Bank cut from June 2024, reaching ${f2(polLow.v)} by ${ml(polLow.m)}. Unemployment drifted up as hiring slowed.`},
      {k: '2026', t: 'A fuel shock', from: '2025-01', end: last(D.pol).m, show: ['cpi', 'gas', 'pol'], mark: gasPeak, markOn: 'gas',
        p: `In 2026 the Middle East war sent gasoline up ${f1(gasPeak.v)} on a year by ${ml(gasPeak.m)}. Inflation climbed back to ${f1(cpi26.v)}, and the Bank started raising rates again.`},
      {k: 'Now', t: 'Where we stand', from: '2024-01', end: L.cpi.m > L.ur.m ? L.cpi.m : L.ur.m, show: ['cpi', 'pol', 'ur'],
        p: `As of ${ml(L.cpi.m)}, inflation is ${f1(L.cpi.v)}, unemployment ${f1(L.ur.v)} and the policy rate ${f2(L.pol.v)}. Employment is ${(L.emp.v > 0 ? '+' : '') + L.emp.v.toFixed(1)}% above January 2020. Explore every indicator in the tabs below.`},
    ];
  };

  const LINES = {ur: ['Unemployment rate', '#d9774b'], cpi: ['Inflation (CPI, y/y)', '#3f7fd0'], gas: ['Gasoline prices (y/y)', '#c8a02c'], pol: ['Policy rate', '#2e9d6a']};

  const drawChart = (box, D, ch, i) => {
    const c = ch[i];
    const W = Math.max(280, box.clientWidth), H = Math.max(260, Math.min(460, box.clientHeight || 400));
    let svg = d3.select(box).select('svg');
    if (svg.empty()) {
      svg = d3.select(box).append('svg').attr('class', 'st-svg');
      svg.append('g').attr('class', 'st-grid'); svg.append('g').attr('class', 'st-x tr-axis'); svg.append('g').attr('class', 'st-y tr-axis');
      svg.append('line').attr('class', 'st-zero'); svg.append('g').attr('class', 'st-lines'); svg.append('g').attr('class', 'st-mark');
    }
    svg.attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', c.t + ': ' + c.show.map((k) => LINES[k][0]).join(', '));
    const m = {l: 42, r: 16, t: 16, b: 28};
    const lastM = d3.max(Object.values(D).map((a) => last(a).m));
    const from = c.from || '2020-01';
    const x = d3.scaleUtc().domain([TR.P(from), TR.P(lastM)]).range([m.l, W - m.r]);
    const vis = c.show.flatMap((k) => D[k].filter((p) => p.m >= from && p.m <= c.end).map((p) => p.v));
    let lo = Math.min(0, d3.min(vis)), hi = d3.max(vis); hi = hi + (hi - lo) * 0.12;
    const y = d3.scaleLinear().domain([lo, hi]).nice().range([H - m.b, m.t]);
    const T = svg.transition().duration(reduce ? 0 : 900).ease(d3.easeCubicInOut);
    svg.select('.st-x').attr('transform', `translate(0,${H - m.b})`).transition(T).call(c.from ? d3.axisBottom(x).ticks(W < 500 ? 3 : 5).tickFormat(d3.utcFormat("%b '%y")).tickSizeOuter(0) : d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat('%Y')).tickSizeOuter(0));
    svg.select('.st-y').attr('transform', `translate(${m.l},0)`).transition(T).call(d3.axisLeft(y).ticks(5).tickFormat((v) => v + '%').tickSize(0)).on('end', function () { d3.select(this).select('.domain').remove(); });
    svg.select('.st-grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).transition(T).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    svg.select('.st-zero').attr('x1', m.l).attr('x2', W - m.r).transition(T).attr('y1', y(0)).attr('y2', y(0));
    const line = d3.line().x((p) => x(TR.P(p.m))).y((p) => y(p.v)).curve(d3.curveMonotoneX);
    const data = Object.keys(LINES).map((k) => ({k, on: c.show.includes(k), pts: D[k].filter((p) => p.m >= from && p.m <= c.end)}));
    // Keep end labels from overlapping: sort by height and push apart.
    const labs = data.filter((d) => d.on && d.pts.length).map((d) => ({k: d.k, y: y(last(d.pts).v) - 10})).sort((a, b) => a.y - b.y);
    for (let j = 1; j < labs.length; j++) if (labs[j].y - labs[j - 1].y < 15) labs[j].y = labs[j - 1].y + 15;
    const labY = Object.fromEntries(labs.map((l) => [l.k, l.y]));
    const g = svg.select('.st-lines').selectAll('g.st-l').data(data, (d) => d.k).join((e) => { const gg = e.append('g').attr('class', 'st-l'); gg.append('path').attr('class', 'st-path'); gg.append('circle').attr('r', 4.5); gg.append('text').attr('class', 'st-lab'); return gg; });
    g.each(function (d) {
      const gg = d3.select(this); const col = LINES[d.k][1];
      const path = gg.select('path').style('stroke', col);
      if (!d.on || !d.pts.length) { gg.transition(T).style('opacity', 0); return; }
      const prevLen = path.node().getTotalLength ? path.node().getTotalLength() : 0;
      path.attr('d', line(d.pts));
      const len = path.node().getTotalLength();
      gg.transition(T).style('opacity', 1);
      if (!reduce && len > prevLen) path.attr('stroke-dasharray', len + ' ' + len).attr('stroke-dashoffset', len - prevLen).transition(T).attr('stroke-dashoffset', 0).on('end', () => path.attr('stroke-dasharray', null));
      const e = last(d.pts);
      gg.select('circle').style('fill', col).transition(T).attr('cx', x(TR.P(e.m))).attr('cy', y(e.v));
      gg.select('text').style('fill', col).text(LINES[d.k][0].split(' (')[0] + ' ' + e.v.toFixed(d.k === 'pol' ? 2 : 1) + '%').attr('text-anchor', 'end').transition(T).attr('x', x(TR.P(e.m)) - 8).attr('y', labY[d.k]);
    });
    // Highlight marker for the chapter's key moment
    const mk = svg.select('.st-mark').selectAll('g').data(c.mark ? [c] : [], () => i).join((e) => { const gg = e.append('g').style('opacity', 0); gg.append('circle').attr('r', 14).attr('class', 'st-ring'); gg.append('circle').attr('r', 5).attr('class', 'st-dot'); return gg; }, (u) => u, (x0) => x0.remove());
    if (c.mark) { const k = c.markOn || c.show[0]; mk.attr('transform', `translate(${x(TR.P(c.mark.m))},${y(c.mark.v)})`).select('.st-dot').style('fill', LINES[k][1]); mk.select('.st-ring').style('stroke', LINES[k][1]); mk.transition(T).delay(reduce ? 0 : 500).style('opacity', 1); }
    // Legend
    const leg = d3.select(box.parentNode).select('.st-legend');
    leg.selectAll('span').data(c.show).join('span').html((k) => `<i style="background:${LINES[k][1]}"></i>${LINES[k][0]}`);
  };

  dash.draw('story', (root) => {
    const D = series(); if (!D) return;
    root.classList.remove('dash-skeleton');
    const ch = chapters(D);
    if (!S.built || root._n !== ch.length) {
      S.built = true; root._n = ch.length; root.replaceChildren();
      const wrap = TR.cell('div', null, 'st-wrap');
      const steps = TR.cell('div', null, 'st-steps');
      const stick = TR.cell('div', null, 'st-stick');
      const fig = TR.cell('div', null, 'st-fig'); const head = TR.cell('div', null, 'st-head');
      head.append(TR.cell('span', '', 'st-kicker'), TR.cell('span', '', 'st-count'));
      const chart = TR.cell('div', null, 'st-chart'); const leg = TR.cell('div', null, 'st-legend');
      fig.append(head, chart, leg); stick.appendChild(fig);
      const rail = TR.cell('nav', null, 'st-rail'); rail.setAttribute('aria-label', 'Story chapters');
      ch.forEach((c, i) => {
        const s = TR.cell('section', null, 'st-step'); s.dataset.i = i;
        s.append(TR.cell('span', String(i + 1).padStart(2, '0') + ' · ' + c.k, 'st-num'), TR.cell('h3', c.t), TR.cell('p', c.p));
        steps.appendChild(s);
        const dot = TR.cell('button', null, 'st-dot-btn'); dot.type = 'button'; dot.title = c.k; dot.setAttribute('aria-label', 'Chapter ' + (i + 1) + ': ' + c.k);
        dot.addEventListener('click', () => s.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'center'}));
        rail.appendChild(dot);
      });
      const end = TR.cell('div', null, 'st-end'); const go = TR.cell('button', 'Explore the data →', 'st-go'); go.type = 'button';
      go.addEventListener('click', () => NB.goTab && NB.goTab('briefing')); end.appendChild(go); steps.appendChild(end);
      wrap.append(stick, steps); root.append(wrap, rail);
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { S.step = +e.target.dataset.i; update(root, D, ch); } }), {rootMargin: window.innerWidth < 900 ? '-62% 0px -25% 0px' : '-45% 0px -45% 0px'});
      root.querySelectorAll('.st-step').forEach((s) => io.observe(s));
      // Show the rail only while the story is on screen
      const io2 = new IntersectionObserver((es) => es.forEach((e) => rail.classList.toggle('on', e.isIntersecting)), {rootMargin: '-20% 0px -20% 0px'});
      io2.observe(wrap);
    }
    update(root, D, ch);
  });
  const update = (root, D, ch) => {
    const i = Math.min(S.step, ch.length - 1);
    root.querySelectorAll('.st-step').forEach((s, j) => s.classList.toggle('on', j === i));
    root.querySelectorAll('.st-dot-btn').forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('done', j < i); });
    root.querySelector('.st-kicker').textContent = ch[i].k;
    root.querySelector('.st-count').textContent = (i + 1) + ' / ' + ch.length;
    drawChart(root.querySelector('.st-chart'), D, ch, i);
  };

  // Reading progress bar along the top of the window
  const bar = document.getElementById('nb-progress');
  if (bar) { const upd = () => { const h = document.documentElement; const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); bar.style.transform = `scaleX(${p})`; }; window.addEventListener('scroll', upd, {passive: true}); upd(); }

  // Hero glow follows the pointer
  const hero = document.querySelector('.nb-hero');
  if (hero && !reduce) hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%'); hero.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%'); });
})();
