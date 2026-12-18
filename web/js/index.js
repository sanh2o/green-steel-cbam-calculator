import { chrome, loadData, fmt, COL, hBars, h2CurveSvg, defaults, evaluateRoute, h2BreakevenPrice } from './common.js';
chrome('index');
const data = await loadData();
const base = defaults();
const rows = data.routes.map((rt) => ({ rt, r30: evaluateRoute(rt, base), r34: evaluateRoute(rt, { ...base, cbam_year: 2034 }) }));
const be34 = h2BreakevenPrice(data.routes, { ...base, cbam_year: 2034 });

hBars(document.getElementById('cost-chart'), rows.map(({ rt, r34 }) => [
  rt.sn, r34.landedEuUsdT, rt.id === 'h2' ? COL.sage : rt.id === 'scrap' ? COL.teal : rt.id === 'bf' ? COL.terra : COL.ochre,
  `<b>${rt.n}</b> (2034 full CBAM)<br>Ex-works $${fmt.n(r34.exWorksUsdT, 0)} + CBAM $${fmt.n(r34.cbamUsdT, 0)} + Freight $55 = $${fmt.n(r34.landedEuUsdT, 0)}/t`,
]), { W: 540, left: 120, unit: (v) => `$${fmt.n(v, 0)}/t` });

h2CurveSvg(document.getElementById('h2-chart'), data.routes, base);

document.getElementById('route-rows').innerHTML = rows.map(({ rt, r30, r34 }) => `<tr>
  <td><strong>${rt.sn}</strong><div class="small">${rt.n}</div></td>
  <td class="n">${fmt.n(r30.directCo2T, 2)} t</td>
  <td class="n">${fmt.n(r30.totalCo2T, 2)} t</td>
  <td class="n">$${fmt.n(r30.exWorksUsdT, 0)}</td>
  <td class="n">$${fmt.n(r30.cbamUsdT, 0)}</td>
  <td class="n">$${fmt.n(r30.landedEuUsdT, 0)}</td>
  <td class="n">$${fmt.n(r34.cbamUsdT, 0)}</td>
  <td class="n"><strong>$${fmt.n(r34.landedEuUsdT, 0)}</strong></td>
</tr>`).join('');

document.getElementById('findings').innerHTML = [
  [`1. Full 2034 CBAM makes H₂ competitive near $${fmt.n(be34, 2)}/kg`, 'At €85/t EU ETS and full CBAM phase-in (0% free allowance), avoiding $232/t of BF-BOF border levies pushes green H₂ breakeven to ~' + `$${fmt.n(be34, 2)}/kg` + '—making $4.50/kg H₂ DRI-EAF cheaper landed in Europe.'],
  ['2. India’s coal-grid power penalizes electric routes', 'At 0.71 tCO₂/MWh, Coal DRI-IF and grid-fed EAF emit ~0.32–0.53 tCO₂/t indirectly. Clean PPAs are essential even when direct emissions drop.'],
  ['3. Domestic carbon prices keep the revenue at home', 'Any carbon levy paid in India offsets EU CBAM certificates dollar-for-dollar up to the EU allowance benchmark, shifting border taxes into domestic transition funds.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
