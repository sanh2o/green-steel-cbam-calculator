import { chrome, loadData, fmt, COL, clear, hBars, cbamRampSvg, h2CurveSvg, defaults, evaluateRoute, h2BreakevenPrice } from './common.js';
import { PARAMS } from './model.js';
chrome('calc');
const data = await loadData();
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const state = { p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

const host = $('params');
for (const [k, [, lo, hi, step, unit, label, kind, note]] of Object.entries(PARAMS)) {
  const d = document.createElement('div'); d.className = 'ctl';
  d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}"><div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
  host.appendChild(d);
  $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
}
$('reset').onclick = () => { state.p = defaults(); render(); };

function render() {
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    $('pv-' + k).textContent = `${fmt.n(state.p[k], state.p[k] % 1 ? 2 : 0)} ${unit}`;
  }
  history.replaceState(null, '', `?yr=${state.p.cbam_year}&ets=${state.p.eu_ets_eur_t}&h2=${state.p.h2_usd_kg}`);

  const results = data.routes.map((rt) => evaluateRoute(rt, state.p));
  const bf = results.find((x) => x.id === 'bf');
  const h2 = results.find((x) => x.id === 'h2');
  const beH2 = h2BreakevenPrice(data.routes, state.p);
  const kpis = [
    [`$${fmt.n(beH2, 2)}/kg`, 'green H₂ breakeven vs BF-BOF', beH2 >= state.p.h2_usd_kg ? 'good' : 'warn'],
    [`$${fmt.n(bf.cbamUsdT, 0)}/t`, `BF-BOF CBAM levy (${state.p.cbam_year})`, 'bad'],
    [`$${fmt.n(bf.landedEuUsdT, 0)}/t`, 'BF-BOF landed EU cost', ''],
    [`$${fmt.n(h2.landedEuUsdT, 0)}/t`, 'H₂ DRI-EAF landed EU cost', h2.landedEuUsdT <= bf.landedEuUsdT ? 'good' : ''],
    [`${fmt.n(bf.freeAllocPct, 1)}%`, 'EU CBAM free allowance share', ''],
    [`$${fmt.n(bf.landedEuUsdT - h2.landedEuUsdT, 0)}/t`, 'H₂ cost gap (+ = H₂ wins)', h2.landedEuUsdT <= bf.landedEuUsdT ? 'good' : 'bad'],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('');

  hBars(clear($('route-chart')), results.map((x) => [
    x.sn, x.landedEuUsdT, x.id === 'h2' ? COL.sage : x.id === 'scrap' ? COL.teal : x.id === 'bf' ? COL.terra : COL.ochre,
    `<b>${x.name}</b><br>Ex-works $${fmt.n(x.exWorksUsdT, 0)} + CBAM $${fmt.n(x.cbamUsdT, 0)} + Freight $${x.freightUsdT}`,
  ]), { W: 540, left: 120, unit: (v) => `$${fmt.n(v, 0)}/t` });
  cbamRampSvg(clear($('ramp-svg')), data.byId.bf, state.p);
  h2CurveSvg(clear($('be-svg')), data.routes, state.p);
}
render();
