import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { defaults, evaluateRoute, h2BreakevenPrice } from '../web/js/model.js';

const root = new URL('..', import.meta.url);
const data = JSON.parse(readFileSync(new URL('web/data/study.json', root)));
const base = defaults();
const be30 = h2BreakevenPrice(data.routes, base);
const be34 = h2BreakevenPrice(data.routes, { ...base, cbam_year: 2034 });

const rows = data.routes.map((rt) => {
  const r30 = evaluateRoute(rt, base);
  const r34 = evaluateRoute(rt, { ...base, cbam_year: 2034 });
  return {
    id: rt.id,
    route: rt.sn,
    direct_co2_t: r30.directCo2T.toFixed(2),
    total_co2_t: r30.totalCo2T.toFixed(2),
    exworks_usd_t: Math.round(r30.exWorksUsdT),
    cbam_2030_usd_t: Math.round(r30.cbamUsdT),
    landed_2030_usd_t: Math.round(r30.landedEuUsdT),
    cbam_2034_usd_t: Math.round(r34.cbamUsdT),
    landed_2034_usd_t: Math.round(r34.landedEuUsdT),
  };
});

mkdirSync(new URL('results/', root), { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync(new URL('results/results.csv', root), [keys.join(','), ...rows.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n');
let md = `# Reference Results — Green Steel & EU CBAM Calculator\n\n- **Green H₂ breakeven (2030 CBAM, €85/t ETS):** $${be30.toFixed(2)}/kg\n- **Green H₂ breakeven (2034 full CBAM, €85/t ETS):** $${be34.toFixed(2)}/kg\n\n| Route | Direct CO₂ | Scope 1+2 CO₂ | Ex-works $/t | CBAM 2030 | Landed 2030 | CBAM 2034 | Landed 2034 |\n|---|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const r of rows) {
  md += `| ${r.route} | ${r.direct_co2_t} t | ${r.total_co2_t} t | $${r.exworks_usd_t} | $${r.cbam_2030_usd_t} | $${r.landed_2030_usd_t} | $${r.cbam_2034_usd_t} | $${r.landed_2034_usd_t} |\n`;
}
writeFileSync(new URL('results/RESULTS.md', root), md);
console.log(`wrote ${rows.length} rows`);
