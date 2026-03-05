/**
 * prepare-data.mjs
 * 
 * Processes all raw CSV files into optimised JSON files for D3 charts.
 * Uses only Node.js built-ins — no npm packages needed.
 * 
 * Run from the project root:
 *   node scripts/prepare-data.mjs
 * 
 * Outputs to public/data/:
 *   treemap_population.json   — animated treemap (continent or income grouping)
 *   multiline_gdp.json        — multi-line GDP chart
 *   scatter_all_years.json    — parallel coords / scatter (GDP, life exp, fertility, pop)
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dir   = path.dirname(fileURLToPath(import.meta.url));
const ROOT    = path.join(__dir, '..');
const RAW     = './data';          // your uploaded files
const OUT     = path.join(ROOT, 'public', 'data');

fs.mkdirSync(OUT, { recursive: true });

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Parse a CSV string → array of objects. Handles quoted fields & BOM. */
function parseCsv(text) {
  // Strip BOM
  text = text.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  const headers = splitCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = splitCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => { obj[h.trim()] = (cols[idx] ?? '').trim(); });
    rows.push(obj);
  }
  return rows;
}

/** Split one CSV line, respecting double-quoted fields. */
function splitCsvLine(line) {
  const result = [];
  let cur = '', inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuote && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuote = !inQuote;
    } else if (ch === ',' && !inQuote) {
      result.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function num(v) {
  if (v === '' || v == null) return null;
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
}

// ─── load all files ───────────────────────────────────────────────────────────

console.log('📂  Loading source files...');

const metaRows  = parseCsv(fs.readFileSync(path.join(RAW, 'country_metadata.csv'),  'utf8'));
const gdpRows   = parseCsv(fs.readFileSync(path.join(RAW, 'gdp.csv'),               'utf8'));
const popRows   = parseCsv(fs.readFileSync(path.join(RAW, 'population.csv'),        'utf8'));
const lifeRows  = parseCsv(fs.readFileSync(path.join(RAW, 'life_expectancy.csv'),   'utf8'));
const fertRows  = parseCsv(fs.readFileSync(path.join(RAW, 'fertility_rate.csv'),     'utf8'));

// ─── 1. metadata: code → {name, region, income} ───────────────────────────────

const AGGREGATE_CODES = new Set([
  'AFE','AFW','ARB','CEB','CSS','EAP','EAR','EAS','ECA','ECS','EMU','EUU','FCS',
  'HIC','HPC','IBD','IBT','IDA','IDB','IDX','LAC','LCN','LDC','LIC','LMC','LMY',
  'LTE','MEA','MIC','MNA','NAC','OED','OSS','PRE','PSS','PST','SAS','SSA','SSF',
  'SST','TEA','TEC','TLA','TMN','TSA','TSS','UMC','WLD','INX','XKX'
]);

const meta = {};   // code → { name, region, income }
for (const r of metaRows) {
  const code   = r['Country Code']?.trim();
  const region = r['Region']?.trim()      || '';
  const income = r['IncomeGroup']?.trim() || '';
  const name   = r['TableName']?.trim()   || code;
  if (!code) continue;
  // Only keep rows that have a real region (blank region = aggregate/group)
  if (region) {
    meta[code] = { name, region, income };
  }
}

console.log(`   metadata: ${Object.keys(meta).length} real countries`);

// ─── 2. population: code → year → value (1960-2023 only) ─────────────────────

const popByCodeYear = {};   // code → { year: population }

for (const r of popRows) {
  const code = r['Code']?.trim();
  const year = parseInt(r['Year']);
  const val  = num(r['Population']);
  if (!code || !isFinite(year) || val === null) continue;
  if (year < 1960 || year > 2023)               continue;
  if (AGGREGATE_CODES.has(code))                continue;
  if (!popByCodeYear[code]) popByCodeYear[code] = {};
  popByCodeYear[code][year] = val;
}

console.log(`   population: ${Object.keys(popByCodeYear).length} countries with data 1960-2023`);

// ─── 3. GDP wide → { code → { year: gdp } } ──────────────────────────────────

const gdpByCodeYear = {};
const gdpYearCols   = Object.keys(gdpRows[0] || {}).filter(k => /^\d{4}$/.test(k)).map(Number);

for (const r of gdpRows) {
  const code = r['Country Code']?.trim();
  if (!code || AGGREGATE_CODES.has(code)) continue;
  gdpByCodeYear[code] = {};
  for (const y of gdpYearCols) {
    const v = num(r[String(y)]);
    if (v !== null) gdpByCodeYear[code][y] = v;
  }
}

console.log(`   gdp: ${Object.keys(gdpByCodeYear).length} countries`);

// ─── 4. Life expectancy tall → { code → { year: value } } ────────────────────

const lifeByCodeYear = {};

for (const r of lifeRows) {
  const code = r['Code']?.trim();
  const year = parseInt(r['Year']);
  const val  = num(r['Life expectancy']);
  if (!code || !isFinite(year) || val === null) continue;
  if (year < 1960 || year > 2023)               continue;
  if (!lifeByCodeYear[code]) lifeByCodeYear[code] = {};
  lifeByCodeYear[code][year] = val;
}

console.log(`   life expectancy: ${Object.keys(lifeByCodeYear).length} entities`);

// ─── 5. Fertility wide (complex header) → { code → { year: value } } ─────────

const fertByCodeYear = {};
const fertYearCols   = Object.keys(fertRows[0] || {}).filter(k => /^\d{4}$/.test(k)).map(Number);

for (const r of fertRows) {
  const code = r['REF_AREA']?.trim();
  if (!code) continue;
  fertByCodeYear[code] = {};
  for (const y of fertYearCols) {
    const v = num(r[String(y)]);
    if (v !== null) fertByCodeYear[code][y] = v;
  }
}

console.log(`   fertility: ${Object.keys(fertByCodeYear).length} countries`);

// ─── 6. Build treemap JSON ────────────────────────────────────────────────────
// Every 5 years 1960-2020, plus 2023
// Groups: byContinent (region) + byIncome (income group)

const TREEMAP_YEARS = [];
for (let y = 1960; y <= 2020; y += 5) TREEMAP_YEARS.push(y);
TREEMAP_YEARS.push(2023);

function buildHierarchy(groupFn, year) {
  const groups = {};
  for (const code of Object.keys(meta)) {
    const m    = meta[code];
    const pop  = (popByCodeYear[code] || {})[year];
    if (!pop || pop <= 0) continue;
    const key  = groupFn(m);
    if (!key) continue;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ name: m.name, code, value: Math.round(pop), region: m.region, income: m.income });
  }
  return {
    name: 'root',
    children: Object.entries(groups)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([groupName, children]) => ({
        name: groupName,
        children: children.sort((a, b) => b.value - a.value)
      }))
  };
}

const treemap = {
  years: TREEMAP_YEARS,
  byContinent: {},
  byIncome:    {}
};

for (const y of TREEMAP_YEARS) {
  treemap.byContinent[y] = buildHierarchy(m => m.region, y);
  treemap.byIncome[y]    = buildHierarchy(m => m.income || 'Not classified', y);
}

// Quick sanity check
const sample = treemap.byContinent[2000];
const totalPop2000 = sample.children.reduce((s, g) => s + g.children.reduce((ss, c) => ss + c.value, 0), 0);
console.log(`   treemap 2000 total pop: ${(totalPop2000/1e9).toFixed(2)}B across ${sample.children.length} regions`);

fs.writeFileSync(path.join(OUT, 'treemap_population.json'), JSON.stringify(treemap));
console.log(`✅  treemap_population.json`);

// ─── 7. Build multiline GDP JSON ──────────────────────────────────────────────
// All countries with >20 years of GDP data, include metadata for color grouping

const multilineGdp = [];

for (const code of Object.keys(gdpByCodeYear)) {
  if (!meta[code]) continue;
  const years = Object.keys(gdpByCodeYear[code]).map(Number).sort((a,b)=>a-b);
  if (years.length < 20) continue;
  multilineGdp.push({
    code,
    name:   meta[code].name,
    region: meta[code].region,
    income: meta[code].income,
    values: years.map(y => ({ year: y, gdp: gdpByCodeYear[code][y] }))
  });
}

multilineGdp.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(OUT, 'multiline_gdp.json'), JSON.stringify(multilineGdp));
console.log(`✅  multiline_gdp.json  (${multilineGdp.length} countries)`);

// ─── 8. Build scatter / parallel-coords JSON ──────────────────────────────────
// One record per country per year (1960-2023 every 5 years)
// Fields: code, name, region, income, year, gdp, gdpPerCapita, population, lifeExp, fertility

const SCATTER_YEARS = [];
for (let y = 1960; y <= 2020; y += 5) SCATTER_YEARS.push(y);
SCATTER_YEARS.push(2023);

const scatter = [];

for (const code of Object.keys(meta)) {
  const m = meta[code];
  for (const year of SCATTER_YEARS) {
    const pop     = (popByCodeYear[code]  || {})[year] ?? null;
    const gdp     = (gdpByCodeYear[code]  || {})[year] ?? null;
    const lifeExp = (lifeByCodeYear[code] || {})[year] ?? null;
    const fert    = (fertByCodeYear[code] || {})[year] ?? null;
    // Only include if at least 2 metrics exist
    const count   = [pop, gdp, lifeExp, fert].filter(v => v !== null).length;
    if (count < 2) continue;
    scatter.push({
      code, year,
      name:         m.name,
      region:       m.region,
      income:       m.income,
      population:   pop   ? Math.round(pop) : null,
      gdp:          gdp   ? Math.round(gdp) : null,
      gdpPerCapita: (gdp && pop && pop > 0) ? Math.round(gdp / pop) : null,
      lifeExp,
      fertility:    fert
    });
  }
}

fs.writeFileSync(path.join(OUT, 'scatter_all_years.json'), JSON.stringify(scatter));
console.log(`✅  scatter_all_years.json  (${scatter.length} records)`);

console.log('\n🎉  All data files written to public/data/');
console.log('    Next: open vanilla-js/treemap.html in Live Server');
