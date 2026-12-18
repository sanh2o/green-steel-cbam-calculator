import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, freeAllocShare, evaluateRoute, h2BreakevenPrice } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/study.json', import.meta.url)));

test('1. Dataset loads all 5 steelmaking routes and FY26 India output = 170.15 Mt', () => {
  assert.equal(data.routes.length, 5);
  assert.equal(data.india_steel_years.at(-1).crude, 170.15);
  assert.equal(data.india_grid_co2_t_mwh, 0.71);
});

test('2. EU CBAM free allocation falls monotonically from 97.5% (2026) to 0% (2034)', () => {
  assert.equal(freeAllocShare(2026), 0.975);
  assert.equal(freeAllocShare(2030), 0.515);
  assert.equal(freeAllocShare(2034), 0.0);
  for (let y = 2026; y < 2034; y++) assert.ok(freeAllocShare(y) > freeAllocShare(y + 1));
});

test('3. BF-BOF CBAM charge is strictly higher in 2034 than 2026', () => {
  const bf = data.routes.find((r) => r.id === 'bf');
  const c26 = evaluateRoute(bf, { ...defaults(), cbam_year: 2026 });
  const c30 = evaluateRoute(bf, { ...defaults(), cbam_year: 2030 });
  const c34 = evaluateRoute(bf, { ...defaults(), cbam_year: 2034 });
  assert.ok(c26.cbamUsdT < c30.cbamUsdT && c30.cbamUsdT < c34.cbamUsdT);
});

test('4. H2 DRI-EAF pays zero CBAM through 2033 and minimal charge in 2034', () => {
  const h2 = data.routes.find((r) => r.id === 'h2');
  for (const yr of [2026, 2030, 2033]) {
    assert.equal(evaluateRoute(h2, { ...defaults(), cbam_year: yr }).cbamUsdT, 0);
  }
  const c34 = evaluateRoute(h2, { ...defaults(), cbam_year: 2034 });
  assert.ok(c34.cbamUsdT > 0 && c34.cbamUsdT < 15);
});

test('5. Raising India domestic carbon price credit lowers EU CBAM dollar-for-dollar on chargeable CO2', () => {
  const bf = data.routes.find((r) => r.id === 'bf');
  const a = evaluateRoute(bf, { ...defaults(), cbam_year: 2034, india_carbon_usd_t: 0 });
  const b = evaluateRoute(bf, { ...defaults(), cbam_year: 2034, india_carbon_usd_t: 25 });
  assert.ok(b.cbamUsdT < a.cbamUsdT);
  assert.ok(Math.abs((a.cbamUsdT - b.cbamUsdT) - bf.co2d * 25) < 1e-6);
});

test('6. Analytical h2BreakevenPrice matches BF-BOF landed EU cost within $0.05/t', () => {
  const params = { ...defaults(), cbam_year: 2034, eu_ets_eur_t: 100 };
  const be = h2BreakevenPrice(data.routes, params);
  assert.ok(be > 0.5 && be < 9.0, `got ${be} $/kg`);
  const bf = evaluateRoute(data.routes.find((r) => r.id === 'bf'), params);
  const h2 = evaluateRoute(data.routes.find((r) => r.id === 'h2'), { ...params, h2_usd_kg: be });
  assert.ok(Math.abs(bf.landedEuUsdT - h2.landedEuUsdT) < 0.05);
});

test('7. Higher EU ETS price increases green H2 breakeven price monotonically', () => {
  const be60 = h2BreakevenPrice(data.routes, { ...defaults(), cbam_year: 2034, eu_ets_eur_t: 60 });
  const be100 = h2BreakevenPrice(data.routes, { ...defaults(), cbam_year: 2034, eu_ets_eur_t: 100 });
  const be150 = h2BreakevenPrice(data.routes, { ...defaults(), cbam_year: 2034, eu_ets_eur_t: 150 });
  assert.ok(be60 < be100 && be100 < be150);
});

test('8. H2 DRI-EAF uses renewable power with lowest total scope 1+2 CO2 intensity', () => {
  const res = data.routes.map((r) => evaluateRoute(r, defaults()));
  const h2 = res.find((x) => x.id === 'h2');
  for (const r of res) assert.ok(h2.totalCo2T <= r.totalCo2T);
});

test('9. Scrap EAF has lower scope 1+2 emissions than BF-BOF and Coal DRI-IF', () => {
  const bf = evaluateRoute(data.routes.find((r) => r.id === 'bf'), defaults());
  const dri = evaluateRoute(data.routes.find((r) => r.id === 'dri-if'), defaults());
  const sc = evaluateRoute(data.routes.find((r) => r.id === 'scrap'), defaults());
  assert.ok(sc.totalCo2T < bf.totalCo2T && sc.totalCo2T < dri.totalCo2T);
});

test('10. Lower H2 price ($2 vs $5/kg) drops H2 DRI-EAF cost by exactly $150/t (50 kg/t)', () => {
  const h2 = data.routes.find((r) => r.id === 'h2');
  const p5 = evaluateRoute(h2, { ...defaults(), h2_usd_kg: 5.0 });
  const p2 = evaluateRoute(h2, { ...defaults(), h2_usd_kg: 2.0 });
  assert.ok(Math.abs((p5.exWorksUsdT - p2.exWorksUsdT) - 150) < 1e-6);
});

test('11. Coal DRI-IF carries higher total CO2 when powered by 0.71 tCO2/MWh grid', () => {
  const dri = evaluateRoute(data.routes.find((r) => r.id === 'dri-if'), defaults());
  assert.ok(dri.indirectCo2T > 0.45);
  assert.ok(dri.totalCo2T > 2.2);
});

test('12. Higher coking coal price increases BF-BOF cost and raises green H2 breakeven price', () => {
  const lo = h2BreakevenPrice(data.routes, { ...defaults(), met_coal_usd_t: 160 });
  const hi = h2BreakevenPrice(data.routes, { ...defaults(), met_coal_usd_t: 320 });
  assert.ok(hi > lo);
});
