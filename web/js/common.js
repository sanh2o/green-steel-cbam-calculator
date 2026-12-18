import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, evaluateRoute, h2BreakevenPrice } from './model.js';

export const REPO = 'https://github.com/sanh2o/green-steel-cbam-calculator';
export async function loadData() {
  const d = await (await fetch('data/study.json')).json();
  d.byId = Object.fromEntries(d.routes.map((r) => [r.id, r]));
  return d;
}
export function chrome(active) {
  renderChrome({
    brandMain: 'Green Steel & CBAM', brandSub: '· India → EU', repo: REPO,
    tabs: [['index', 'index.html', 'Routes'], ['calc', 'calculator.html', 'Calculator'], ['methods', 'methods.html', 'Methods &amp; sources']],
    active,
    footerHtml: `Independent industrial decarbonization study under <a href="https://sanh2o.github.io/">sanh2o / ManufacturingAtlas</a>. Model in <a href="${REPO}/blob/main/web/js/model.js">model.js</a>.`,
  });
}
export function h2CurveSvg(host, routes, params, { W = 540, H = 220 } = {}) {
  const etsVals = [40, 60, 85, 110, 140, 175];
  const p30 = etsVals.map((e) => ({ e, be: h2BreakevenPrice(routes, { ...params, eu_ets_eur_t: e, cbam_year: 2030 }) }));
  const p34 = etsVals.map((e) => ({ e, be: h2BreakevenPrice(routes, { ...params, eu_ets_eur_t: e, cbam_year: 2034 }) }));
  const L = 50, R = 18, T = 20, B = 30;
  const maxY = Math.max(8.5, ...p34.map((x) => x.be)) * 1.1;
  const xS = scale(40, 175, L, W - R), yS = scale(0, maxY, H - B, T);
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  svg('polyline', { points: p30.map((x) => `${xS(x.e)},${yS(Math.max(0, x.be))}`).join(' '), fill: 'none', stroke: COL.ochre, 'stroke-width': 2.2 }, el);
  svg('polyline', { points: p34.map((x) => `${xS(x.e)},${yS(Math.max(0, x.be))}`).join(' '), fill: 'none', stroke: COL.sage, 'stroke-width': 2.6 }, el);
  p34.forEach((x, i) => {
    const c = svg('circle', { cx: xS(x.e), cy: yS(Math.max(0, x.be)), r: 3.4, fill: COL.sage }, el);
    hover(c, `<b>EU ETS €${x.e}/t</b><br>2034 H₂ BE: $${fmt.n(x.be, 2)}/kg<br>2030 H₂ BE: $${fmt.n(p30[i].be, 2)}/kg`);
    text(el, xS(x.e), H - 10, `€${x.e}`, { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(el, L, T, 'Green H₂ breakeven ($/kg) vs EU ETS (Green=2034 · Ochre=2030)', { class: 'lbl' });
  host.appendChild(el);
}
export function cbamRampSvg(host, bfRoute, params, { W = 540, H = 220 } = {}) {
  const yrs = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034];
  const pts = yrs.map((y) => ({ y, r: evaluateRoute(bfRoute, { ...params, cbam_year: y }) }));
  const L = 50, R = 18, T = 20, B = 30;
  const maxC = Math.max(120, ...pts.map((x) => x.r.cbamUsdT)) * 1.1;
  const xS = scale(2026, 2034, L, W - R), yS = scale(0, maxC, H - B, T);
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart' });
  svg('polyline', { points: pts.map((x) => `${xS(x.y)},${yS(x.r.cbamUsdT)}`).join(' '), fill: 'none', stroke: COL.terra, 'stroke-width': 2.6 }, el);
  pts.forEach((x) => {
    const c = svg('circle', { cx: xS(x.y), cy: yS(x.r.cbamUsdT), r: x.y === Math.round(params.cbam_year) ? 5.5 : 3.2, fill: COL.terra }, el);
    hover(c, `<b>${x.y}</b> (${fmt.n(x.r.freeAllocPct, 1)}% free alloc)<br>BF-BOF CBAM: $${fmt.n(x.r.cbamUsdT, 0)}/t`);
    if (x.y % 2 === 0) text(el, xS(x.y), H - 10, `${x.y}`, { 'text-anchor': 'middle', class: 'lbl' });
  });
  text(el, L, T, 'BF-BOF EU CBAM border levy ($/t crude steel)', { class: 'lbl' });
  host.appendChild(el);
}
export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluateRoute, h2BreakevenPrice };
