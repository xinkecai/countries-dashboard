/**
 * prepare-difference.mjs
 * Builds a compact JSON for the difference chart.
 * All countries × all years × all metrics.
 * Run:  node scripts/prepare-difference.mjs
 * Out:  public/data/difference.json
 */

import fs   from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dir = path.dirname(fileURLToPath(import.meta.url))
const ROOT  = path.join(__dir, '..')
const OUT   = path.join(ROOT, 'public', 'data')
fs.mkdirSync(OUT, { recursive: true })

const scatter = JSON.parse(fs.readFileSync(path.join(OUT, 'scatter_all_years.json'), 'utf8'))

const YEARS   = [...new Set(scatter.map(d => d.year))].sort((a, b) => a - b)
const METRICS = ['gdp', 'gdpPerCapita', 'population', 'lifeExp', 'fertility']

// Some countries have code as name in source data — override with correct names
const NAME_FIX = {
  CHN: 'China',
  EGY: 'Egypt',
  MMR: 'Myanmar',
  ZWE: 'Zimbabwe',
  AFG: 'Afghanistan',
}

// Build country list with metadata
const byCode = {}
scatter.forEach(d => {
  if (!byCode[d.code]) {
    const name = NAME_FIX[d.code] || d.name
    byCode[d.code] = { code: d.code, name, region: d.region, income: d.income, series: {} }
  }
  const row = {}
  METRICS.forEach(m => { row[m] = d[m] ?? null })
  byCode[d.code].series[d.year] = row
})

const countries = Object.values(byCode)
  .sort((a, b) => {
    // Sort by 2020 GDP descending, then by name
    const ga = a.series[2020]?.gdp ?? 0
    const gb = b.series[2020]?.gdp ?? 0
    return gb - ga || a.name.localeCompare(b.name)
  })
  .map(({ code, name, region, income, series }) => ({ code, name, region, income, series }))

const output = { years: YEARS, metrics: METRICS, countries }

const outPath = path.join(OUT, 'difference.json')
fs.writeFileSync(outPath, JSON.stringify(output))
console.log(`✅  difference.json  (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`)
console.log(`    ${countries.length} countries × ${YEARS.length} years × ${METRICS.length} metrics`)
console.log('    Top 5 by 2020 GDP:', countries.slice(0,5).map(c => c.code).join(', '))
