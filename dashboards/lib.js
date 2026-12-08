(function () {
  const UI = {};
  UI.num = (v) => (v == null || isNaN(v) ? '—' : d3.format(',.0f')(v));
  UI.short = (v) => {
    if (v == null || isNaN(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e6) return d3.format('.2f')(v / 1e6) + 'M';
    if (a >= 1e3) return d3.format('.1f')(v / 1e3) + 'K';
    return d3.format(',.0f')(v);
  };
  UI.sar = (v) => UI.short(v) + ' ر.س';
  UI.pct = (v) => (v == null || isNaN(v) ? '—' : d3.format('.1%')(v));
  UI.ready = (el, ...sets) => {
    const st = sets.map((s) => s.status);
    if (st.includes('loading')) { el.classList.add('dash-skeleton'); return false; }
    el.classList.remove('dash-skeleton');
    if (st.includes('error')) { el.textContent = 'تعذّر تحميل البيانات'; return false; }
    if (!st.every((s) => s === 'ok')) { el.textContent = '—'; return false; }
    return true;
  };
  UI.text = (el, set, field, f) => {
    if (!UI.ready(el, set)) return;
    const r = Array.isArray(set.data) ? set.data[0] : null;
    el.textContent = r ? (f || String)(r[field]) : '—';
  };
  UI.tip = (el) => {
    const t = document.createElement('div');
    t.className = 'pf-tip';
    t.hidden = true;
    el.appendChild(t);
    return {
      node: t,
      show(ev, lines) {
        t.replaceChildren(...lines.map((l, i) => { const d = document.createElement('div'); d.textContent = l; if (i === 0) d.className = 'pf-tip-h'; return d; }));
        t.hidden = false;
        const b = el.getBoundingClientRect();
        let x = ev.clientX - b.left + 12, y = ev.clientY - b.top + 12;
        if (x + t.offsetWidth > b.width) x = Math.max(0, ev.clientX - b.left - t.offsetWidth - 12);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide() { t.hidden = true; },
    };
  };
  const measure = (svg, texts) => {
    const g = svg.append('g').attr('class', 'pf-ax');
    let m = 0;
    texts.forEach((s) => { const n = g.append('text').text(s); m = Math.max(m, n.node().getComputedTextLength()); });
    g.remove();
    return m;
  };
  UI.hbar = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, bh = 26, gap = 8;
    const H = rows.length * (bh + gap) + 6;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const lw = Math.min(W * 0.42, measure(svg, rows.map((d) => d[o.label])) + 10);
    const vw = measure(svg, rows.map((d) => o.fmt(d[o.value]))) + 8;
    const max = d3.max(rows, (d) => d[o.value]) || 1;
    const x = d3.scaleLinear().domain([0, Math.max(max, o.ref || 0)]).range([0, Math.max(10, W - lw - vw - 4)]);
    const tip = UI.tip(el);
    const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r').attr('transform', (d, i) => `translate(0,${i * (bh + gap)})`);
    g.append('text').attr('class', 'pf-lbl').attr('x', W).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'start').attr('direction', 'rtl').text((d) => d[o.label]);
    g.append('rect').attr('x', (d) => W - lw - x(d[o.value])).attr('width', (d) => Math.max(1, x(d[o.value]))).attr('height', bh).attr('rx', 3)
      .style('fill', (d, i) => (o.color ? o.color(d, i) : dash.colors[0]))
      .on('pointermove', (ev, d) => tip.show(ev, [d[o.label], o.fmt(d[o.value]), ...(o.extra ? o.extra(d) : [])]))
      .on('pointerleave', () => tip.hide());
    g.append('text').attr('class', 'pf-val').attr('x', (d) => W - lw - x(d[o.value]) - 6).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((d) => o.fmt(d[o.value]));
    if (o.ref != null) {
      const rx = W - lw - x(o.ref);
      svg.append('line').attr('x1', rx).attr('x2', rx).attr('y1', 0).attr('y2', H).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '4 3').style('stroke-width', 1.5);
    }
  };
  UI.line = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, H = o.height || 240;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.y) * 1.08 || 1]).nice();
    const yt = y.ticks(4);
    const ml = measure(svg, yt.map(o.fmt)) + 10, mr = 14, mt = 10, mb = 26;
    y.range([H - mb, mt]);
    const x = d3.scaleTime().domain(d3.extent(rows, (d) => d.x)).range([ml, W - mr]);
    svg.append('g').attr('class', 'pf-grid').selectAll('line').data(yt).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
    svg.append('g').attr('class', 'pf-ax').selectAll('text').data(yt).join('text').attr('x', ml - 6).attr('y', y).attr('dy', '0.35em').attr('text-anchor', 'end').text(o.fmt);
    const nt = Math.max(2, Math.min(o.ticks || 6, Math.floor((W - ml) / 70)));
    svg.append('g').attr('class', 'pf-ax').attr('transform', `translate(0,${H - mb})`).call(d3.axisBottom(x).ticks(nt).tickFormat(o.xfmt).tickSize(0).tickPadding(10)).call((g) => g.select('.domain').remove());
    const series = o.series || [null];
    const by = d3.group(rows, (d) => d.s ?? null);
    series.forEach((s, i) => {
      const r = (by.get(s) || []).slice().sort((a, b) => a.x - b.x);
      svg.append('path').datum(r).attr('fill', 'none').style('stroke', dash.colors[i % dash.colors.length]).attr('stroke-width', 2.2).attr('d', d3.line().x((d) => x(d.x)).y((d) => y(d.y)));
      if (r.length <= 24) svg.append('g').selectAll('circle').data(r).join('circle').attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.y)).attr('r', 3).style('fill', dash.colors[i % dash.colors.length]);
    });
    const tip = UI.tip(el);
    const xs = Array.from(new Set(rows.map((d) => +d.x))).sort((a, b) => a - b);
    const guide = svg.append('line').attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--cds-chart-axis)').attr('visibility', 'hidden');
    svg.append('rect').attr('x', ml).attr('y', mt).attr('width', Math.max(0, W - ml - mr)).attr('height', H - mt - mb).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [px] = d3.pointer(ev);
        const t = +x.invert(px);
        const k = xs[d3.minIndex(xs, (v) => Math.abs(v - t))];
        guide.attr('x1', x(k)).attr('x2', x(k)).attr('visibility', 'visible');
        const at = rows.filter((d) => +d.x === k);
        tip.show(ev, [o.tipfmt ? o.tipfmt(new Date(k)) : o.xfmt(new Date(k)), ...series.map((s) => { const r = at.find((d) => (d.s ?? null) === s); return (s ? s + ': ' : '') + (r ? o.fmt(r.y) : '—'); })]);
      })
      .on('pointerleave', () => { tip.hide(); guide.attr('visibility', 'hidden'); });
  };
  UI.cols = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, H = o.height || 220, mt = 22, mb = 28;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const x = d3.scaleBand().domain(rows.map((d) => d.label)).range([W, 0]).padding(0.25);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.value) || 1]).range([H - mb, mt]);
    const tip = UI.tip(el);
    const g = svg.selectAll('g.c').data(rows).join('g').attr('class', 'c');
    g.append('rect').attr('x', (d) => x(d.label)).attr('width', x.bandwidth()).attr('y', (d) => y(d.value)).attr('height', (d) => y(0) - y(d.value)).attr('rx', 3)
      .style('fill', (d, i) => (o.color ? o.color(d, i) : dash.colors[0]))
      .on('pointermove', (ev, d) => tip.show(ev, [d.label, o.fmt(d.value), ...(o.extra ? o.extra(d) : [])])).on('pointerleave', () => tip.hide());
    if (x.bandwidth() > 26) g.append('text').attr('class', 'pf-val').attr('x', (d) => x(d.label) + x.bandwidth() / 2).attr('y', (d) => y(d.value) - 6).attr('text-anchor', 'middle').text((d) => o.fmt(d.value));
    g.append('text').attr('class', 'pf-ax-t').attr('x', (d) => x(d.label) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').text((d) => d.label);
  };
  UI.share = (el, rows, o) => {
    el.replaceChildren();
    const tot = d3.sum(rows, (d) => d.value) || 1;
    const bar = document.createElement('div'); bar.className = 'pf-share';
    const tip = UI.tip(el);
    rows.forEach((d, i) => {
      const s = document.createElement('span');
      s.style.width = (100 * d.value / tot) + '%';
      s.style.background = dash.colors[i % dash.colors.length];
      s.addEventListener('pointermove', (ev) => tip.show(ev, [d.label, o.fmt(d.value), UI.pct(d.value / tot)]));
      s.addEventListener('pointerleave', () => tip.hide());
      bar.appendChild(s);
    });
    const leg = document.createElement('ul'); leg.className = 'pf-leg';
    rows.forEach((d, i) => {
      const li = document.createElement('li');
      const sw = document.createElement('i'); sw.style.background = dash.colors[i % dash.colors.length];
      const a = document.createElement('span'); a.textContent = d.label;
      const b = document.createElement('b'); b.textContent = UI.pct(d.value / tot) + ' · ' + o.fmt(d.value);
      li.append(sw, a, b); leg.appendChild(li);
    });
    el.append(bar, leg);
  };

  UI.accent = () => {
    document.querySelectorAll('.pf').forEach((r) => {
      r.style.setProperty('--pf-a1', dash.colors[0]);
      r.style.setProperty('--pf-a2', dash.colors[1] || dash.colors[0]);
    });
    document.querySelectorAll('[data-swatch]').forEach((i) => { i.style.background = dash.colors[+i.dataset.swatch % dash.colors.length]; });
  };
  UI.spark = (el, vals, o = {}) => {
    el.replaceChildren();
    const W = el.clientWidth || 160, H = el.clientHeight || 38;
    if (!vals.length) return;
    const x = d3.scaleLinear().domain([0, vals.length - 1]).range([4, W - 4]);
    const y = d3.scaleLinear().domain([d3.min(vals) * 0.95, d3.max(vals) * 1.02]).range([H - 3, 3]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('aria-hidden', 'true').style('overflow', 'visible');
    svg.append('path').datum(vals).attr('fill', 'none').style('stroke', o.color || dash.colors[0]).attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('d', d3.line().x((d, i) => x(i)).y((d) => y(d)));
    const i = d3.maxIndex(vals);
    svg.append('circle').attr('cx', x(i)).attr('cy', y(vals[i])).attr('r', 3.5).style('fill', o.color || dash.colors[0]).style('stroke', 'var(--color-panel)').attr('stroke-width', 2);
  };
  UI.radial = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, S = Math.min(W, o.max || 420), H = S;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const g = svg.append('g').attr('transform', `translate(${W / 2},${H / 2})`);
    const R = S / 2 - 34, r0 = R * 0.38;
    const a = d3.scaleBand().domain(rows.map((d) => d.label)).range([0, 2 * Math.PI]).padding(0.12);
    const r = d3.scaleRadial().domain([0, d3.max(rows, (d) => d.value)]).range([r0, R]);
    [0.5, 1].forEach((k) => g.append('circle').attr('r', r(d3.max(rows, (d) => d.value) * k)).attr('fill', 'none').style('stroke', 'var(--cds-chart-grid)'));
    const tip = UI.tip(el);
    const center = g.append('text').attr('class', 'pf-note').attr('text-anchor', 'middle').attr('dy', '-0.2em');
    const center2 = g.append('text').attr('class', 'pf-val').attr('text-anchor', 'middle').attr('dy', '1.2em');
    const reset = () => { center.text(o.centerTitle || ''); center2.text(o.centerSub || ''); };
    reset();
    g.selectAll('path.b').data(rows).join('path').attr('class', 'b')
      .attr('d', d3.arc().innerRadius(r0).outerRadius((d) => r(d.value)).startAngle((d) => a(d.label)).endAngle((d) => a(d.label) + a.bandwidth()).padAngle(0.01).cornerRadius(4))
      .style('fill', (d) => (d.note ? dash.colors[0] : 'color-mix(in oklab, ' + dash.colors[0] + ' 45%, var(--color-panel))'))
      .on('pointermove', (ev, d) => { tip.show(ev, [d.label, o.fmt(d.value), ...(d.note ? [d.note] : [])]); center.text(d.label); center2.text(o.fmt(d.value)); })
      .on('pointerleave', () => { tip.hide(); reset(); });
    g.selectAll('text.m').data(rows).join('text').attr('class', 'pf-ax-t m').attr('text-anchor', 'middle').attr('dy', '0.35em')
      .attr('transform', (d) => { const t = a(d.label) + a.bandwidth() / 2; const rr = R + 16; return `translate(${Math.sin(t) * rr},${-Math.cos(t) * rr})`; })
      .text((d) => d.short || d.label);
  };
  UI.treemap = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, H = o.height || 260;
    const root = d3.hierarchy({ children: rows }).sum((d) => d.value || 0).sort((a, b) => b.value - a.value);
    d3.treemap().size([W, H]).paddingInner(3).round(true)(root);
    const tip = UI.tip(el);
    const box = document.createElement('div'); box.style.position = 'relative'; box.style.height = H + 'px';
    root.leaves().forEach((n) => {
      const t = document.createElement('div');
      Object.assign(t.style, { position: 'absolute', left: (W - n.x1) + 'px', top: n.y0 + 'px', width: (n.x1 - n.x0) + 'px', height: (n.y1 - n.y0) + 'px', borderRadius: '8px', padding: '8px 10px', boxSizing: 'border-box', overflow: 'hidden',
        background: 'color-mix(in oklab, ' + n.data.color + ' 22%, var(--color-panel))', boxShadow: 'inset 0 0 0 1.5px ' + n.data.color });
      const a = document.createElement('div'); a.textContent = n.data.label; a.style.fontWeight = '600'; a.style.fontSize = '13px';
      const b = document.createElement('div'); b.textContent = o.fmt(n.data.value); b.style.fontSize = '12px'; b.style.color = 'var(--color-fg-muted)'; b.style.direction = 'ltr'; b.style.textAlign = 'right';
      if ((n.x1 - n.x0) > 70 && (n.y1 - n.y0) > 44) t.append(a, b); else if ((n.x1 - n.x0) > 50 && (n.y1 - n.y0) > 24) t.append(a);
      t.addEventListener('pointermove', (ev) => tip.show(ev, [n.data.label, o.fmt(n.data.value), ...(o.extra ? o.extra(n.data) : [])]));
      t.addEventListener('pointerleave', () => tip.hide());
      box.appendChild(t);
    });
    el.appendChild(box);
    el.appendChild(tip.node || document.createElement('span'));
  };
  UI.calendar = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300;
    const first = d3.min(rows, (d) => d.date);
    const wk = (d) => Math.floor((d3.timeDay.count(d3.timeWeek.floor(first), d)) / 7);
    const nW = d3.max(rows, (d) => wk(d.date)) + 1;
    const lab = 52, cell = Math.max(10, Math.min(30, Math.floor((W - lab) / nW) - 3)), gap = 3;
    const H = 7 * (cell + gap) + 24;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const c = d3.scaleLinear().domain(d3.extent(rows, (d) => d.value)).range([0.12, 1]);
    const tip = UI.tip(el);
    const X = (d) => W - lab - (wk(d.date) + 1) * (cell + gap);
    o.days.forEach((n, i) => { if (i % 1 === 0) svg.append('text').attr('class', 'pf-ax-t').attr('x', W).attr('y', i * (cell + gap) + cell / 2 + 20).attr('dy', '0.35em').attr('text-anchor', 'start').attr('direction', 'rtl').text(n); });
    const months = d3.timeMonths(d3.timeMonth.ceil(first), d3.max(rows, (d) => d.date));
    [first, ...months].forEach((m) => svg.append('text').attr('class', 'pf-ax-t').attr('x', X({ date: m }) + cell).attr('y', 10).attr('text-anchor', 'end').text(o.month(m)));
    svg.append('g').attr('transform', 'translate(0,20)').selectAll('rect').data(rows).join('rect')
      .attr('x', X).attr('y', (d) => d.date.getDay() * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 4)
      .style('fill', dash.colors[0]).style('fill-opacity', (d) => c(d.value))
      .style('stroke', (d) => (d.mark ? 'var(--color-fg)' : 'none')).attr('stroke-width', 2)
      .on('pointermove', (ev, d) => tip.show(ev, [o.dfmt(d.date), o.fmt(d.value), ...(d.mark ? [d.mark] : [])])).on('pointerleave', () => tip.hide());
    const lg = document.createElement('div'); lg.className = 'pf-legend'; lg.style.marginTop = '8px';
    const s1 = document.createElement('span'); s1.textContent = 'أقل';
    const bar = document.createElement('span'); Object.assign(bar.style, { display: 'inline-block', width: '90px', height: '10px', borderRadius: '3px', background: 'linear-gradient(to left, color-mix(in oklab, ' + dash.colors[0] + ' 12%, transparent), ' + dash.colors[0] + ')' });
    const s2 = document.createElement('span'); s2.textContent = 'أعلى';
    lg.append(s1, bar, s2); el.appendChild(lg);
  };
  UI.bullet = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, bh = 14, row = 46;
    const H = rows.length * row;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const max = d3.max(rows, (d) => Math.max(d.value, d.target)) * 1.15;
    const x = d3.scaleLinear().domain([0, max]).range([0, W]);
    const tip = UI.tip(el);
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * row})`);
    g.append('text').attr('class', 'pf-lbl').attr('x', W).attr('y', 12).attr('text-anchor', 'start').attr('direction', 'rtl').text((d) => d.label);
    g.append('text').attr('class', 'pf-val').attr('x', 0).attr('y', 12).attr('text-anchor', 'start').attr('direction', 'ltr').text((d) => o.fmt(d.value));
    g.append('rect').attr('x', 0).attr('y', 20).attr('width', W).attr('height', bh).attr('rx', 4).style('fill', 'var(--cds-chart-grid)');
    g.append('rect').attr('x', (d) => W - x(d.value)).attr('y', 20).attr('width', (d) => x(d.value)).attr('height', bh).attr('rx', 4)
      .style('fill', (d) => ((o.lower ? d.value > d.target : d.value < d.target) ? 'var(--cds-chart-status-critical)' : 'var(--cds-chart-muted)'))
      .on('pointermove', (ev, d) => tip.show(ev, [d.label, o.fmt(d.value), 'المستهدف: ' + o.fmt(d.target)])).on('pointerleave', () => tip.hide());
    g.append('line').attr('x1', (d) => W - x(d.target)).attr('x2', (d) => W - x(d.target)).attr('y1', 16).attr('y2', 38).style('stroke', 'var(--color-fg)').attr('stroke-width', 2);
  };
  UI.waffles = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300;
    const cols = Math.min(rows.length, W > 620 ? 3 : 2), gapX = 18, cw = (W - gapX * (cols - 1)) / cols;
    const cell = Math.min(o.maxCell || 16, Math.floor((cw - 9 * 3) / 10)), gap = 3, side = 10 * cell + 9 * gap;
    const bh = side + 46, H = Math.ceil(rows.length / cols) * bh;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const tip = UI.tip(el);
    rows.forEach((d, k) => {
      const cx = W - (k % cols) * (cw + gapX) - cw, cy = Math.floor(k / cols) * bh;
      const g = svg.append('g').attr('transform', `translate(${cx + (cw - side) / 2},${cy})`);
      g.append('text').attr('class', 'pf-lbl').attr('x', side).attr('y', 12).attr('text-anchor', 'start').attr('direction', 'rtl').text(d.label);
      g.append('text').attr('class', 'pf-note').attr('x', 0).attr('y', 12).attr('text-anchor', 'start').attr('direction', 'ltr').text(UI.pct(d.share));
      const n = Math.round(d.share * 100), t = Math.round(o.target * 100);
      const cells = d3.range(100).map((i) => ({ i, on: i < n, gap: i >= n && i < t }));
      g.append('g').attr('transform', 'translate(0,22)').selectAll('rect').data(cells).join('rect')
        .attr('x', (c) => side - (c.i % 10 + 1) * (cell + gap) + gap).attr('y', (c) => (9 - Math.floor(c.i / 10)) * (cell + gap)).attr('width', cell).attr('height', cell).attr('rx', 3)
        .style('fill', (c) => (c.on ? dash.colors[0] : c.gap ? 'transparent' : 'var(--cds-chart-grid)'))
        .style('stroke', (c) => (c.gap ? 'var(--cds-chart-status-critical)' : 'none')).attr('stroke-width', 1.5)
        .on('pointermove', (ev) => tip.show(ev, [d.label, o.l1 + ': ' + UI.pct(d.share), 'المستهدف: ' + UI.pct(o.target), ...(o.extra ? o.extra(d) : [])])).on('pointerleave', () => tip.hide());
    });
  };
  UI.diverge = (el, rows, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, H = o.height || 240, mt = 18, mb = 26;
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    const m = d3.max(rows, (d) => Math.max(d.up, d.down)) || 1;
    const y = d3.scaleLinear().domain([-m, m]).range([H - mb, mt]);
    const x = d3.scaleBand().domain(rows.map((d) => d.label)).range([W, 0]).padding(0.3);
    const tip = UI.tip(el);
    svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-axis)');
    const g = svg.selectAll('g.c').data(rows).join('g').attr('class', 'c');
    g.append('rect').attr('x', (d) => x(d.label)).attr('width', x.bandwidth()).attr('y', (d) => y(d.up)).attr('height', (d) => y(0) - y(d.up)).attr('rx', 3).style('fill', dash.colors[0]);
    g.append('rect').attr('x', (d) => x(d.label)).attr('width', x.bandwidth()).attr('y', y(0) + 2).attr('height', (d) => Math.max(0, y(-d.down) - y(0) - 2)).attr('rx', 3).style('fill', dash.colors[1]);
    g.append('rect').attr('x', (d) => x(d.label) - 4).attr('width', x.bandwidth() + 8).attr('y', mt).attr('height', H - mt - mb).attr('fill', 'transparent')
      .on('pointermove', (ev, d) => tip.show(ev, [d.full || d.label, o.upLabel + ': ' + d.up, o.downLabel + ': ' + d.down, 'الصافي: ' + (d.up - d.down >= 0 ? '+' : '') + (d.up - d.down)])).on('pointerleave', () => tip.hide());
    g.append('text').attr('class', 'pf-ax-t').attr('x', (d) => x(d.label) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').text((d) => d.label);
  };
  UI.dotmap = (el, outline, pts, o) => {
    el.replaceChildren();
    const W = el.clientWidth || 300, H = Math.min(o.height || 340, W * 0.95);
    const proj = d3.geoMercator().fitExtent([[16, 16], [W - 16, H - 16]], { type: 'MultiPoint', coordinates: outline });
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', o.aria || '').attr('direction', 'ltr');
    svg.append('path').datum(outline.map((p) => proj(p))).attr('d', d3.line().curve(d3.curveLinearClosed))
      .style('fill', 'color-mix(in oklab, ' + dash.colors[0] + ' 7%, var(--color-panel))').style('stroke', 'var(--cds-chart-axis)').attr('stroke-dasharray', '3 4');
    const r = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.value)]).range([0, Math.min(W, H) / 9]);
    const tip = UI.tip(el);
    const sorted = pts.slice().sort((a, b) => b.value - a.value);
    svg.selectAll('circle').data(sorted).join('circle').attr('cx', (d) => proj([d.lon, d.lat])[0]).attr('cy', (d) => proj([d.lon, d.lat])[1]).attr('r', (d) => r(d.value))
      .style('fill', (d) => (d.dim ? 'var(--cds-chart-muted)' : dash.colors[0])).style('fill-opacity', 0.85).style('stroke', 'var(--color-panel)').attr('stroke-width', 2)
      .on('pointermove', (ev, d) => tip.show(ev, [d.label, o.fmt(d.value), ...(o.extra ? o.extra(d) : [])])).on('pointerleave', () => tip.hide());
    const lab = svg.selectAll('g.l').data(pts).join('g').attr('class', 'l').attr('transform', (d) => { const [x, y] = proj([d.lon, d.lat]); return `translate(${x + (d.dx || 0) * (r(d.value) + 6)},${y + (d.dy || 0) * (r(d.value) + 8)})`; });
    lab.append('text').attr('class', 'pf-note').attr('text-anchor', (d) => (d.dx > 0 ? 'start' : d.dx < 0 ? 'end' : 'middle')).attr('direction', 'ltr').attr('dy', '0.35em').text((d) => d.label);
  };
  window.UI = UI;
})();
