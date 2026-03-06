/**
 * prepare-stackedbar.mjs
 * 
 * Builds JSON for a stacked bar chart:
 *   X-axis  = Year (14 snapshots, 1960–2023)
 *   Stacks  = World Region
 *   Metrics = GDP (absolute), Population, GDP per capita (weighted avg)
 *             + normalised (%) variants of GDP and Population
 * 
 * Run:   node scripts/prepare-stackedbar.mjs
 * Out:   public/data/stackedbar.json
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ROOT  = path.join(__dir, '..');
const OUT   = path.join(ROOT, 'public', 'data');

fs.mkdirSync(OUT, { recursive: true });

const scatter = JSON.parse(
  fs.readFileSync(path.join(OUT, 'scatter_all_years.json'), 'utf8')
);

const REGIONS = [
  'East Asia & Pacific',
  'Europe & Central Asia',
  'Latin America & Caribbean',
  'Middle East & North Africa',
  'North America',
  'South Asia',
  'Sub-Saharan Africa',
];

const YEARS = [...new Set(scatter.map(d => d.year))].sort((a, b) => a - b);

// Build one row per year
const rows = YEARS.map(year => {
  const yearRows = scatter.filter(d => d.year === year && d.region);

  const row = { year };

  let worldGdp = 0, worldPop = 0;

  REGIONS.forEach(region => {
    const rRows = yearRows.filter(d => d.region === region);

    const gdp = rRows.reduce((s, d) => s + (d.gdp || 0), 0);
    const pop = rRows.reduce((s, d) => s + (d.population || 0), 0);

    // Weighted avg GDP per capita
    let gdpPcNum = 0, gdpPcDen = 0;
    rRows.forEach(d => {
      if (d.gdpPerCapita && d.population) {
        gdpPcNum += d.gdpPerCapita * d.population;
        gdpPcDen += d.population;
      }
    });
    const gdpPerCapita = gdpPcDen > 0 ? gdpPcNum / gdpPcDen : null;

    // Weighted avg life expectancy
    let leNum = 0, leDen = 0;
    rRows.forEach(d => {
      if (d.lifeExp && d.population) { leNum += d.lifeExp * d.population; leDen += d.population; }
    });
    const lifeExp = leDen > 0 ? leNum / leDen : null;

    row[region] = {
      gdp:          gdp > 0 ? Math.round(gdp) : null,
      population:   pop > 0 ? Math.round(pop) : null,
      gdpPerCapita: gdpPerCapita ? Math.round(gdpPerCapita) : null,
      lifeExp:      lifeExp ? +lifeExp.toFixed(1) : null,
      countryCount: rRows.length,
    };

    if (gdp) worldGdp += gdp;
    if (pop) worldPop += pop;
  });

  // Add share columns
  REGIONS.forEach(region => {
    if (row[region]) {
      row[region].gdpShare  = worldGdp > 0 ? +(row[region].gdp  / worldGdp * 100).toFixed(2) : null;
      row[region].popShare  = worldPop > 0 ? +(row[region].population / worldPop * 100).toFixed(2) : null;
    }
  });

  row._worldGdp = Math.round(worldGdp);
  row._worldPop = Math.round(worldPop);

  return row;
});

const output = { years: YEARS, regions: REGIONS, rows };
const outPath = path.join(OUT, 'stackedbar.json');
fs.writeFileSync(outPath, JSON.stringify(output));

console.log(`✅  stackedbar.json  (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);
console.log(`    ${YEARS.length} years × ${REGIONS.length} regions`);
console.log('    Sample 2020 GDP totals:');
const r2020 = rows.find(r => r.year === 2020);
REGIONS.forEach(region => {
  const v = r2020[region];
  if (v) console.log(`      ${region}: $${(v.gdp/1e12).toFixed(2)}T (${v.gdpShare}%)`);
});

// ── Also export country-level data for major countries ────────────────────────
const MAJOR_COUNTRIES = [
  'USA','CHN','JPN','DEU','GBR','FRA','ITA','IND','CAN','BRA',
  'KOR','RUS','AUS','ESP','MEX','IDN','NLD','SAU','TUR','POL',
  'NGA','THA','ZAF','ARG','EGY'
];

const countryRows = YEARS.map(year => {
  const out = { year };
  MAJOR_COUNTRIES.forEach(code => {
    const row = scatter.find(d => d.year === year && d.code === code);
    out[code] = row ? {
      name:         row.name,
      region:       row.region,
      income:       row.income,
      gdp:          row.gdp          ? Math.round(row.gdp)          : null,
      population:   row.population   ? Math.round(row.population)   : null,
      gdpPerCapita: row.gdpPerCapita ? Math.round(row.gdpPerCapita) : null,
      lifeExp:      row.lifeExp      ? +row.lifeExp.toFixed(1)       : null,
    } : null;
  });
  // world totals (reuse from rows)
  const r = rows.find(r => r.year === year);
  out._worldGdp = r._worldGdp;
  out._worldPop = r._worldPop;
  return out;
});

output.countries = MAJOR_COUNTRIES;
output.countryRows = countryRows;
output.countryMeta = Object.fromEntries(
  MAJOR_COUNTRIES.map(code => {
    const row = scatter.find(d => d.code === code && d.gdp);
    return [code, { name: row?.name || code, region: row?.region || '', income: row?.income || '' }];
  })
);

fs.writeFileSync(outPath, JSON.stringify(output));
console.log(`✅  Updated with ${MAJOR_COUNTRIES.length} major countries`);
