// Five-Route Crude Steel Cost & EU CBAM Calculator (grounded in ManufacturingAtlas steel.js)

export const FREE_ALLOC = {
  2026: 0.975,
  2027: 0.950,
  2028: 0.900,
  2029: 0.775,
  2030: 0.515,
  2031: 0.390,
  2032: 0.265,
  2033: 0.140,
  2034: 0.000,
};

export const DEFAULTS = {
  h2_usd_kg: 4.5,
  eu_ets_eur_t: 85,
  cbam_year: 2030,
  india_carbon_usd_t: 0,
  met_coal_usd_t: 220,
  scrap_usd_t: 390,
  gas_usd_mmbtu: 11.0,
  grid_usd_mwh: 85,
  re_usd_mwh: 50,
  grid_co2_t_mwh: 0.71,
  ore_usd_t: 85,
  eur_usd: 1.16,
  freight_eu_usd_t: 55,
};

export const PARAMS = {
  h2_usd_kg: [4.5, 1.0, 8.0, 0.25, '$/kg', 'Green H₂ price', 'cost', 'Electrolytic hydrogen delivered to DRI shaft furnace (50 kg/t steel)'],
  eu_ets_eur_t: [85, 40, 180, 5, '€/t', 'EU ETS carbon price', 'input', 'European allowance benchmark governing CBAM certificates'],
  cbam_year: [2030, 2026, 2034, 1, 'year', 'EU CBAM phase-in year', 'input', 'Free-allocation phase-out (97.5% free in 2026 → 0% free in 2034)'],
  india_carbon_usd_t: [0, 0, 80, 5, '$/t', 'Domestic carbon price credit', 'input', 'Carbon price effectively paid in exporting country (deducted from CBAM)'],
  met_coal_usd_t: [220, 140, 340, 10, '$/t', 'Coking coal price', 'cost', 'Imported metallurgical coal landed India for BF-BOF'],
  scrap_usd_t: [390, 260, 550, 10, '$/t', 'Steel scrap price', 'cost', 'Delivered shredded/HMS scrap cost'],
  gas_usd_mmbtu: [11.0, 3.0, 18.0, 0.5, '$/MMBtu', 'Natural gas price', 'cost', 'Delivered LNG/pipeline gas for Midrex gas DRI-EAF'],
  grid_usd_mwh: [85, 45, 140, 5, '$/MWh', 'Grid electricity price', 'cost', 'Industrial tariff for non-RE furnace power'],
  re_usd_mwh: [50, 25, 95, 5, '$/MWh', 'Renewable power PPA', 'cost', 'Dedicated solar+wind+storage PPA for green H₂ EAF'],
};

const EU_BENCHMARK_TCO2 = 1.328;
const NON_COKING_COAL_USD_T = 80;
const STEEL_CRF = 0.11;

export function defaults() {
  return { ...DEFAULTS };
}

export function freeAllocShare(year) {
  const y = Math.max(2026, Math.min(2034, Math.round(year)));
  return FREE_ALLOC[y] ?? 0.515;
}

export function evaluateRoute(route, params = {}) {
  const p = { ...DEFAULTS, ...params };
  const oreCost = (route.ore || 0) * p.ore_usd_t * (route.oreX || 1);
  const coalCost = (route.mc || 0) * p.met_coal_usd_t + (route.tc || 0) * NON_COKING_COAL_USD_T;
  const scrapCost = (route.scrap || 0) * p.scrap_usd_t;
  const gasCost = (route.gas || 0) * p.gas_usd_mmbtu;
  const h2Cost = (route.h2 || 0) * p.h2_usd_kg;
  const elecCost = (route.mwh || 0) * p.grid_usd_mwh + (route.re || 0) * p.re_usd_mwh;
  const capexAnnualUsdT = (route.capex || 0) * STEEL_CRF;
  const exWorksUsdT = oreCost + coalCost + scrapCost + gasCost + h2Cost + elecCost + (route.other || 0) + (route.lab || 0) + capexAnnualUsdT;

  const directCo2T = route.co2d || 0;
  const indirectCo2T = (route.mwh || 0) * p.grid_co2_t_mwh;
  const totalCo2T = directCo2T + indirectCo2T;

  const freePct = freeAllocShare(p.cbam_year);
  const chargeableCo2T = Math.max(0, directCo2T - EU_BENCHMARK_TCO2 * freePct);
  const effCbamRateUsdT = Math.max(0, p.eu_ets_eur_t * p.eur_usd - p.india_carbon_usd_t);
  const cbamUsdT = chargeableCo2T * effCbamRateUsdT;

  const domesticCarbonUsdT = directCo2T * p.india_carbon_usd_t;
  const landedEuUsdT = exWorksUsdT + domesticCarbonUsdT + p.freight_eu_usd_t + cbamUsdT;

  return {
    id: route.id,
    sn: route.sn,
    name: route.n,
    exWorksUsdT,
    h2CostUsdT: h2Cost,
    cbamUsdT,
    domesticCarbonUsdT,
    freightUsdT: p.freight_eu_usd_t,
    landedEuUsdT,
    directCo2T,
    indirectCo2T,
    totalCo2T,
    chargeableCo2T,
    freeAllocPct: freePct * 100,
  };
}

export function h2BreakevenPrice(routes, params = {}) {
  const bf = routes.find((r) => r.id === 'bf');
  const h2 = routes.find((r) => r.id === 'h2');
  const rBf = evaluateRoute(bf, params);
  const rH2Zero = evaluateRoute(h2, { ...params, h2_usd_kg: 0 });
  return (rBf.landedEuUsdT - rH2Zero.landedEuUsdT) / (h2.h2 || 50);
}
