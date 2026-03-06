/**
 * prepare-sunburst.mjs
 * 
 * Builds a zoomable sunburst JSON for a selected year.
 * Hierarchy: World → Region → Income Group → Country
 * Size metric: GDP (current US$)
 * Colour metric stored per node: gdpPerCapita, lifeExp, fertility, population
 * 
 * Run: node scripts/prepare-sunburst.mjs
 * Output: public/data/sunburst.json
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dir  = path.dirname(fileURLToPath(import.meta.url));
const ROOT   = path.join(__dir, '..');
const OUT    = path.join(ROOT, 'public', 'data');

fs.mkdirSync(OUT, { recursive: true });

// ── Load scatter (already has all merged metrics) ─────────────────────────────
const scatter = JSON.parse(
  fs.readFileSync(path.join(OUT, 'scatter_all_years.json'), 'utf8')
);

// ── We output ALL snapshot years so the Vue component can animate/switch ──────
const YEARS = [...new Set(scatter.map(d => d.year))].sort((a, b) => a - b);

// Aggregate helper
function avg(arr, key) {
  const vals = arr.map(d => d[key]).filter(v => v !== null && v !== undefined && isFinite(v));
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}
function sum(arr, key) {
  const vals = arr.map(d => d[key]).filter(v => v !== null && v !== undefined && isFinite(v));
  return vals.length ? vals.reduce((s, v) => s + v, 0) : null;
}
function wavg(arr, valueKey, weightKey) {
  // weighted average of valueKey, weighted by weightKey
  let num = 0, den = 0;
  arr.forEach(d => {
    const v = d[valueKey], w = d[weightKey];
    if (v !== null && w !== null && isFinite(v) && isFinite(w) && w > 0) {
      num += v * w; den += w;
    }
  });
  return den > 0 ? num / den : null;
}

function buildTree(year) {
  const rows = scatter.filter(d =>
    d.year === year &&
    d.region && d.region.trim() !== '' &&
    d.income && d.income.trim() !== '' &&
    d.gdp    !== null                        // size = GDP; skip if missing
  );

  // Group: region → income → countries
  const regionMap = {};
  for (const row of rows) {
    if (!regionMap[row.region]) regionMap[row.region] = {};
    if (!regionMap[row.region][row.income]) regionMap[row.region][row.income] = [];
    regionMap[row.region][row.income].push(row);
  }

  // Build hierarchy
  const regionChildren = [];

  for (const [region, incomeMap] of Object.entries(regionMap)) {
    const allInRegion = Object.values(incomeMap).flat();

    const incomeChildren = [];
    for (const [income, countries] of Object.entries(incomeMap)) {
      // Sort countries by GDP desc for stable arcs
      countries.sort((a, b) => (b.gdp ?? 0) - (a.gdp ?? 0));

      const countryNodes = countries.map(c => ({
        name:         c.name,
        code:         c.code,
        value:        Math.round(c.gdp),           // arc size = GDP
        population:   c.population ? Math.round(c.population) : null,
        gdpPerCapita: c.gdpPerCapita ? Math.round(c.gdpPerCapita) : null,
        lifeExp:      c.lifeExp     !== null ? +c.lifeExp.toFixed(1)     : null,
        fertility:    c.fertility   !== null ? +c.fertility.toFixed(2)   : null,
        region,
        income:       c.income
      }));

      // Income group aggregate node
      const incomeGdp = sum(countries, 'gdp');
      incomeChildren.push({
        name:         income,
        value:        null,                         // internal node — D3 sums children
        gdp:          incomeGdp ? Math.round(incomeGdp) : null,
        population:   sum(countries, 'population') ? Math.round(sum(countries, 'population')) : null,
        gdpPerCapita: wavg(countries, 'gdpPerCapita', 'population') ? Math.round(wavg(countries, 'gdpPerCapita', 'population')) : null,
        lifeExp:      wavg(countries, 'lifeExp', 'population')  !== null ? +wavg(countries, 'lifeExp', 'population').toFixed(1)  : null,
        fertility:    wavg(countries, 'fertility', 'population')!== null ? +wavg(countries, 'fertility', 'population').toFixed(2) : null,
        region,
        income,
        children:     countryNodes
      });
    }

    // Region aggregate node
    regionChildren.push({
      name:         region,
      value:        null,
      gdp:          sum(allInRegion, 'gdp') ? Math.round(sum(allInRegion, 'gdp')) : null,
      population:   sum(allInRegion, 'population') ? Math.round(sum(allInRegion, 'population')) : null,
      gdpPerCapita: wavg(allInRegion, 'gdpPerCapita', 'population') ? Math.round(wavg(allInRegion, 'gdpPerCapita', 'population')) : null,
      lifeExp:      wavg(allInRegion, 'lifeExp', 'population') !== null ? +wavg(allInRegion, 'lifeExp', 'population').toFixed(1)  : null,
      fertility:    wavg(allInRegion, 'fertility', 'population')!== null ? +wavg(allInRegion, 'fertility', 'population').toFixed(2) : null,
      region,
      children:     incomeChildren
    });
  }

  // World root
  const allRows = Object.values(regionMap).flatMap(im => Object.values(im).flat());
  return {
    name:         'World',
    value:        null,
    gdp:          sum(allRows, 'gdp') ? Math.round(sum(allRows, 'gdp')) : null,
    population:   sum(allRows, 'population') ? Math.round(sum(allRows, 'population')) : null,
    gdpPerCapita: wavg(allRows, 'gdpPerCapita', 'population') ? Math.round(wavg(allRows, 'gdpPerCapita', 'population')) : null,
    lifeExp:      wavg(allRows, 'lifeExp', 'population') !== null ? +wavg(allRows, 'lifeExp', 'population').toFixed(1) : null,
    fertility:    wavg(allRows, 'fertility', 'population') !== null ? +wavg(allRows, 'fertility', 'population').toFixed(2) : null,
    children:     regionChildren.sort((a, b) => a.name.localeCompare(b.name))
  };
}

console.log('📂  Building sunburst for years:', YEARS);

const output = { years: YEARS, byYear: {} };
for (const y of YEARS) {
  output.byYear[y] = buildTree(y);
  const nodeCount = JSON.stringify(output.byYear[y]).split('"name"').length - 1;
  console.log(`   ${y}: ${nodeCount} nodes`);
}

const outPath = path.join(OUT, 'sunburst.json');
fs.writeFileSync(outPath, JSON.stringify(output));
console.log(`✅  sunburst.json  (${(fs.statSync(outPath).size/1024).toFixed(0)} KB)`);
