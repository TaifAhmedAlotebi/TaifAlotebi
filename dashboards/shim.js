/* A small stand-in for the dashboard runtime: loads one CSV, runs calcs, redraws on filter or resize. */
(function () {
  const src = window.DASH_SRC;
  const calcs = {}, draws = {}, onData = [];
  let rows = null, status = 'loading', message = '', P = {}, cache = {};
  const data = (id) => {
    if (id === src.id) return { status, data: rows || [], message };
    const c = calcs[id];
    if (!c) return { status: 'missing', data: [] };
    if (status !== 'ok') return { status, data: null, message };
    if (!(id in cache)) {
      try { cache[id] = c.fn(...c.inputs.map((i) => data(i).data)); } catch (e) { console.error(id, e); cache[id] = null; }
    }
    return { status: cache[id] == null ? 'error' : 'ok', data: cache[id] };
  };
  const runAll = () => {
    onData.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    document.querySelectorAll('[data-draw]').forEach((el) => { const f = draws[el.dataset.draw]; if (f) { try { f(el); } catch (e) { console.error(el.dataset.draw, e); } } });
  };
  window.dash = {
    colors: ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'],
    calc: (id, o) => { calcs[id] = o; }, loader: () => {},
    draw: (n, f) => { draws[n] = f; }, onData: (f) => onData.push(f), data,
    params: () => P,
    setParams: (o) => { P = { ...P }; for (const k in o) { if (o[k] == null) delete P[k]; else P[k] = o[k]; } cache = {}; requestAnimationFrame(runAll); },
    resetParams: () => { P = {}; cache = {}; requestAnimationFrame(runAll); }, setLink: () => {}, refresh: () => {},
  };
  let w = window.innerWidth, t;
  window.addEventListener('resize', () => { if (window.innerWidth === w) return; w = window.innerWidth; clearTimeout(t); t = setTimeout(runAll, 150); });
  const start = () => {
    runAll();
    fetch(src.url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((txt) => { rows = d3.csvParse(txt).map((r) => { const o = {}; for (const k in r) o[k] = r[k] === '' ? null : r[k]; return o; }); status = 'ok'; })
      .catch((e) => { status = 'error'; message = String(e); })
      .then(() => { cache = {}; runAll(); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start);
})();
