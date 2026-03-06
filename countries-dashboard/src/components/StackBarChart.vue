<template>
  <div class="sb-container">

    <!-- Controls -->
    <div class="sb-controls">

      <div class="ctrl-group">
        <span class="ctrl-label">GROUP BY</span>
        <div class="seg-group">
          <button class="btn" :class="{ active: groupBy === 'region'  }" @click="setGroupBy('region')">Continent</button>
          <button class="btn" :class="{ active: groupBy === 'country' }" @click="setGroupBy('country')">Countries</button>
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">METRIC</span>
        <div class="seg-group">
          <button v-for="m in METRICS" :key="m.key"
            class="btn" :class="{ active: metric === m.key }"
            @click="metric = m.key">{{ m.label }}</button>
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">VIEW</span>
        <div class="seg-group">
          <button class="btn" :class="{ active: !normalised }" @click="normalised = false">Absolute</button>
          <button class="btn" :class="{ active:  normalised }" @click="normalised = true">100%</button>
        </div>
      </div>

      <div class="ctrl-group">
        <span class="ctrl-label">SORT</span>
        <div class="seg-group">
          <button class="btn" :class="{ active: sortMode === 'year'  }" @click="sortMode = 'year'">Year</button>
          <button class="btn" :class="{ active: sortMode === 'value' }" @click="sortMode = 'value'">Value ↓</button>
        </div>
      </div>

    </div>

    <!-- Chart + legend -->
    <div class="sb-body">
      <div class="sb-chart-wrap" ref="chartWrap">
        <svg ref="svgEl"></svg>
      </div>

      <!-- Scrollable legend -->
      <div class="sb-legend">
        <div
          v-for="key in legendKeys" :key="key"
          class="legend-item"
          :class="{ faded: highlighted && highlighted !== key }"
          @mouseenter="highlighted = key"
          @mouseleave="highlighted = null"
        >
          <div class="legend-dot" :style="{ background: itemColor(key) }"></div>
          <span>{{ itemLabel(key) }}</span>
        </div>
      </div>
    </div>

    <!-- Tooltip -->
    <div class="sb-tooltip" :class="{ show: tip.visible }"
      :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
      <div class="tip-year">{{ tip.year }}</div>
      <div class="tip-name" :style="{ color: tip.color }">{{ tip.name }}</div>
      <div v-if="tip.region && groupBy === 'country'" class="tip-sub">{{ tip.region }}</div>
      <div class="tip-divider"></div>
      <div class="tip-row"><span>{{ currentMetric.label }}</span><span>{{ tip.value }}</span></div>
      <div class="tip-row"><span>World share</span><span>{{ tip.share }}</span></div>
      <div class="tip-row" v-if="tip.gdpPc"><span>GDP / capita</span><span>{{ tip.gdpPc }}</span></div>
      <div class="tip-row" v-if="tip.lifeExp"><span>Life expectancy</span><span>{{ tip.lifeExp }}</span></div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import * as d3 from 'd3'

// ── Props ─────────────────────────────────────────────────────────────────────
const props = defineProps({ data: { type: Object, default: null } })

// ── Constants ─────────────────────────────────────────────────────────────────
const METRICS = [
  { key: 'gdp',        label: 'GDP',
    fmt: v => v >= 1e12 ? '$'+(v/1e12).toFixed(1)+'T' : v >= 1e9 ? '$'+(v/1e9).toFixed(0)+'B' : '$'+(v/1e6).toFixed(0)+'M' },
  { key: 'population', label: 'Population',
    fmt: v => v >= 1e9 ? (v/1e9).toFixed(2)+'B' : (v/1e6).toFixed(0)+'M' },
]

const REGION_COLORS = {
  'East Asia & Pacific':        '#3b82f6',
  'Europe & Central Asia':      '#8b5cf6',
  'Latin America & Caribbean':  '#f59e0b',
  'Middle East & North Africa': '#ec4899',
  'North America':              '#10b981',
  'South Asia':                 '#ef4444',
  'Sub-Saharan Africa':         '#f97316',
}

// Per-country color: tint the region base color
const COUNTRY_COLORS = {}
function buildCountryColors(data) {
  if (!data?.countryMeta) return
  const byRegion = {}
  data.countries.forEach(code => {
    const r = data.countryMeta[code]?.region || 'Other'
    if (!byRegion[r]) byRegion[r] = []
    byRegion[r].push(code)
  })
  Object.entries(byRegion).forEach(([region, codes]) => {
    const base = REGION_COLORS[region] || '#6b7280'
    codes.forEach((code, i) => {
      // Spread lightness from barely-dark (t=0) to quite-dark (t=1)
      const t = codes.length === 1 ? 0.4 : i / (codes.length - 1)
      const darken = 0.15 + t * 0.50
      const c = base.replace('#','')
      const r2 = Math.max(0, Math.round(parseInt(c.slice(0,2),16) * (1-darken)))
      const g2 = Math.max(0, Math.round(parseInt(c.slice(2,4),16) * (1-darken)))
      const b2 = Math.max(0, Math.round(parseInt(c.slice(4,6),16) * (1-darken)))
      COUNTRY_COLORS[code] = `rgb(${r2},${g2},${b2})`
    })
  })
}

const MARGIN = { top: 20, right: 16, bottom: 52, left: 72 }

// ── Refs ──────────────────────────────────────────────────────────────────────
const chartWrap   = ref(null)
const svgEl       = ref(null)
const appData     = ref(null)
const groupBy     = ref('region')
const metric      = ref('gdp')
const normalised  = ref(false)
const sortMode    = ref('year')
const highlighted = ref(null)
const tip = ref({
  visible: false, x: 0, y: 0,
  year: '', name: '', region: '', color: '',
  value: '', share: '', gdpPc: null, lifeExp: null
})

let svgSel, gBars, gXAxis, gYAxis, gGrid
// Keep a stable reference to the last computed series for label resolution
let lastSeries = []

// ── Computed ──────────────────────────────────────────────────────────────────
const currentMetric = computed(() => METRICS.find(m => m.key === metric.value) || METRICS[0])

const activeKeys = computed(() => {
  if (!appData.value) return []
  return groupBy.value === 'region' ? appData.value.regions : appData.value.countries
})

const legendKeys = computed(() => activeKeys.value)

function itemColor(key) {
  return groupBy.value === 'region'
    ? (REGION_COLORS[key] || '#6b7280')
    : (COUNTRY_COLORS[key] || '#6b7280')
}
function itemLabel(key) {
  return groupBy.value === 'region'
    ? key
    : (appData.value?.countryMeta?.[key]?.name || key)
}

// ── Stacked data ──────────────────────────────────────────────────────────────
const stackedData = computed(() => {
  if (!appData.value) return null
  const keys       = activeKeys.value
  const sourceRows = groupBy.value === 'region' ? appData.value.rows : appData.value.countryRows

  let rows = [...sourceRows]
  if (sortMode.value === 'value') {
    rows.sort((a, b) => {
      const sa = keys.reduce((s, k) => s + (a[k]?.[metric.value] || 0), 0)
      const sb = keys.reduce((s, k) => s + (b[k]?.[metric.value] || 0), 0)
      return sb - sa
    })
  }

  const flat = rows.map(row => {
    const out = { year: row.year, _worldGdp: row._worldGdp, _worldPop: row._worldPop, _total: 0 }
    let total = 0
    keys.forEach(k => { const v = row[k]?.[metric.value] || 0; out[k] = v; total += v })
    out._total = total
    return out
  })

  if (normalised.value) {
    flat.forEach(row => {
      keys.forEach(k => { row[k] = row._total > 0 ? row[k] / row._total * 100 : 0 })
      row._total = 100
    })
  }

  const series = d3.stack().keys(keys).order(d3.stackOrderNone).offset(d3.stackOffsetNone)(flat)
  lastSeries = series
  return { series, flat }
})

// ── Draw ──────────────────────────────────────────────────────────────────────
function draw(animate = true) {
  if (!stackedData.value || !chartWrap.value || !svgSel) return

  const { series, flat } = stackedData.value
  const rect   = chartWrap.value.getBoundingClientRect()
  const W      = Math.max(rect.width, 480)
  const H      = Math.max(rect.height, 360)
  const innerW = W - MARGIN.left - MARGIN.right
  const innerH = H - MARGIN.top  - MARGIN.bottom

  const xScale = d3.scaleBand().domain(flat.map(d => String(d.year))).range([0, innerW]).padding(0.18)
  const yMax   = normalised.value ? 100 : d3.max(flat, d => d._total)
  const yScale = d3.scaleLinear().domain([0, yMax * 1.02]).range([innerH, 0]).nice()

  svgSel.attr('width', W).attr('height', H)
  svgSel.select('.chart-g').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`)

  const tr = d3.transition().duration(animate ? 500 : 0).ease(d3.easeCubicInOut)

  // Grid
  gGrid.transition(tr)
    .call(d3.axisLeft(yScale).ticks(6).tickSize(-innerW).tickFormat(''))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('.tick line').attr('stroke', '#1f2330').attr('stroke-dasharray', '3,3'))

  // X axis
  gXAxis.attr('transform', `translate(0,${innerH})`).transition(tr)
    .call(d3.axisBottom(xScale).tickSizeOuter(0))
    .call(g => {
      g.select('.domain').attr('stroke', '#1f2330')
      g.selectAll('.tick line').attr('stroke', '#1f2330')
      g.selectAll('.tick text').attr('fill','#64748b').attr('font-family','monospace').attr('font-size','11px').attr('dy','1.2em')
    })

  // Y axis
  const yFmt = normalised.value ? v => v + '%'
    : metric.value === 'gdp'
      ? v => v >= 1e12 ? '$'+(v/1e12).toFixed(0)+'T' : v >= 1e9 ? '$'+(v/1e9).toFixed(0)+'B' : ''
      : v => v >= 1e9 ? (v/1e9).toFixed(1)+'B' : v >= 1e6 ? (v/1e6).toFixed(0)+'M' : ''

  gYAxis.transition(tr)
    .call(d3.axisLeft(yScale).ticks(6).tickFormat(yFmt))
    .call(g => {
      g.select('.domain').remove()
      g.selectAll('.tick line').attr('stroke','#1f2330')
      g.selectAll('.tick text').attr('fill','#64748b').attr('font-family','monospace').attr('font-size','11px')
    })

  // Stacked bars
  const seriesSel = gBars.selectAll('.series').data(series, d => d.key)
  const seriesMerge = seriesSel.enter().append('g').attr('class','series')
    .merge(seriesSel)
    .attr('fill',    d => itemColor(d.key))
    .attr('opacity', d => highlighted.value ? (highlighted.value === d.key ? 1 : 0.18) : 0.92)

  const barSel = seriesMerge.selectAll('rect').data(d => d, d => d.data.year)
  barSel.enter().append('rect')
    .attr('x', d => xScale(String(d.data.year))).attr('width', xScale.bandwidth())
    .attr('y', innerH).attr('height', 0).attr('rx', 2)
    .on('mousemove',  onBarHover)
    .on('mouseleave', () => { tip.value.visible = false })
    .merge(barSel).transition(tr)
    .attr('x',      d => xScale(String(d.data.year)))
    .attr('width',  xScale.bandwidth())
    .attr('y',      d => yScale(d[1]))
    .attr('height', d => Math.max(0, yScale(d[0]) - yScale(d[1])))
    .attr('rx', 2)
  barSel.exit().transition(tr).attr('height', 0).attr('y', innerH).remove()
  seriesSel.exit().remove()

  // In-bar country code labels
  const lblSel = seriesMerge.selectAll('.bar-lbl').data(d => d, d => d.data.year)
  lblSel.enter().append('text').attr('class','bar-lbl')
    .attr('text-anchor','middle').attr('dominant-baseline','middle')
    .attr('font-family','monospace').attr('fill','rgba(255,255,255,0.88)')
    .attr('pointer-events','none')
    .merge(lblSel).transition(tr)
    .attr('x', d => xScale(String(d.data.year)) + xScale.bandwidth() / 2)
    .attr('y', d => yScale(d[1]) + (yScale(d[0]) - yScale(d[1])) / 2)
    .each(function(d) {
      const bh      = yScale(d[0]) - yScale(d[1])
      const key     = d3.select(this.parentNode).datum().key
      const isCtry  = groupBy.value === 'country'
      if (bh < 13) { d3.select(this).attr('font-size','0px').text(''); return }
      if (isCtry) {
        d3.select(this).attr('font-size', bh > 18 ? '9px' : '8px').text(key)
      } else if (normalised.value && bh > 20) {
        const v = (d[1] - d[0]).toFixed(0)
        d3.select(this).attr('font-size','9px').text(v + '%')
      } else {
        d3.select(this).attr('font-size','0px').text('')
      }
    })
  lblSel.exit().remove()
}

// ── Hover ─────────────────────────────────────────────────────────────────────
function onBarHover(event, d) {
  const key     = d3.select(event.target.parentNode).datum().key
  const rawVal  = d[1] - d[0]
  const worldV  = metric.value === 'gdp' ? d.data._worldGdp : d.data._worldPop
  const share   = normalised.value
    ? rawVal.toFixed(1) + '%'
    : worldV > 0 ? (rawVal / worldV * 100).toFixed(1) + '%' : '—'

  let name = key, region = '', gdpPc = null, lifeExp = null

  if (groupBy.value === 'region') {
    const row  = appData.value.rows.find(r => r.year === d.data.year)
    const meta = row?.[key]
    gdpPc  = meta?.gdpPerCapita ? '$' + meta.gdpPerCapita.toLocaleString() : null
    lifeExp = meta?.lifeExp ? meta.lifeExp + ' yrs' : null
  } else {
    name   = appData.value.countryMeta?.[key]?.name || key
    region = appData.value.countryMeta?.[key]?.region || ''
    const row  = appData.value.countryRows.find(r => r.year === d.data.year)
    const cm   = row?.[key]
    gdpPc  = cm?.gdpPerCapita ? '$' + cm.gdpPerCapita.toLocaleString() : null
    lifeExp = cm?.lifeExp ? cm.lifeExp + ' yrs' : null
  }

  tip.value = {
    visible: true,
    x: event.clientX + 14, y: event.clientY - 10,
    year: d.data.year, name, region,
    color: itemColor(key),
    value: normalised.value ? rawVal.toFixed(1) + '%' : currentMetric.value.fmt(rawVal),
    share, gdpPc, lifeExp,
  }
}

// ── Controls ──────────────────────────────────────────────────────────────────
function setGroupBy(mode) {
  highlighted.value = null
  tip.value.visible = false
  groupBy.value = mode
}

// ── Watchers ─────────────────────────────────────────────────────────────────
watch(stackedData,  () => draw(true))
watch(highlighted,  () => {
  if (!gBars) return
  gBars.selectAll('.series')
    .attr('opacity', d => highlighted.value ? (highlighted.value === d.key ? 1 : 0.18) : 0.92)
})

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(async () => {
  svgSel = d3.select(svgEl.value)
  const g = svgSel.append('g').attr('class', 'chart-g')
  gGrid  = g.append('g').attr('class', 'grid')
  gBars  = g.append('g').attr('class', 'bars')
  gXAxis = g.append('g').attr('class', 'x-axis')
  gYAxis = g.append('g').attr('class', 'y-axis')

  if (props.data) {
    appData.value = props.data
  } else {
    try {
      const res = await fetch('/data/stackedbar.json')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      appData.value = await res.json()
    } catch(e) { console.error('StackedBarChart:', e); return }
  }

  buildCountryColors(appData.value)
  await nextTick()
  draw(false)
  window.addEventListener('resize', onResize)
})

onUnmounted(() => window.removeEventListener('resize', onResize))
watch(() => props.data, val => {
  if (val) { appData.value = val; buildCountryColors(val); draw(false) }
})
function onResize() { draw(false) }
</script>

<style scoped>
.sb-container {
  display: flex; flex-direction: column;
  gap: 12px; height: 100%;
  position: relative; font-family: monospace;
}

.sb-controls { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; }
.ctrl-group  { display: flex; align-items: center; gap: 8px; }
.ctrl-label  { font-size: 0.68rem; color: #64748b; white-space: nowrap; }

.seg-group { display: flex; border: 1px solid #1f2330; border-radius: 4px; overflow: hidden; }
.seg-group .btn { border: none; border-radius: 0; border-right: 1px solid #1f2330; }
.seg-group .btn:last-child { border-right: none; }

.btn {
  background: #13151c; border: 1px solid #1f2330; color: #e2e8f0;
  padding: 5px 13px; border-radius: 4px; cursor: pointer;
  font-family: monospace; font-size: 0.72rem; letter-spacing: 0.04em;
  transition: background 0.12s;
}
.btn:hover  { background: #1f2330; }
.btn.active { background: #f0c040; color: #000; border-color: #f0c040; }

.sb-body       { flex: 1; display: flex; gap: 16px; min-height: 0; }
.sb-chart-wrap { flex: 1; min-height: 340px; }
.sb-chart-wrap svg { width: 100%; height: 100%; display: block; }

:deep(.series rect)       { cursor: pointer; }
:deep(.series rect:hover) { filter: brightness(1.2); }

.sb-legend {
  width: 180px; flex-shrink: 0;
  display: flex; flex-direction: column;
  gap: 4px; padding: 4px 0;
  overflow-y: auto; max-height: 100%;
}
.sb-legend::-webkit-scrollbar       { width: 3px; }
.sb-legend::-webkit-scrollbar-track { background: transparent; }
.sb-legend::-webkit-scrollbar-thumb { background: #1f2330; border-radius: 2px; }

.legend-item {
  display: flex; align-items: center; gap: 7px;
  font-size: 0.69rem; color: #94a3b8;
  cursor: pointer; transition: opacity 0.15s;
  padding: 2px 4px; border-radius: 3px; white-space: nowrap;
}
.legend-item:hover  { background: #1f2330; color: #e2e8f0; }
.legend-item.faded  { opacity: 0.25; }
.legend-dot { width: 10px; height: 10px; border-radius: 2px; flex-shrink: 0; }

.sb-tooltip {
  position: fixed; background: rgba(10,11,16,0.97);
  border: 1px solid #1f2330; border-radius: 6px;
  padding: 10px 14px; font-size: 0.74rem; font-family: monospace;
  pointer-events: none; opacity: 0; transition: opacity 0.1s;
  z-index: 1000; min-width: 200px; color: #e2e8f0;
}
.sb-tooltip.show { opacity: 1; }
.tip-year    { font-size: 0.82rem; font-weight: 800; color: #f0c040; margin-bottom: 1px; }
.tip-name    { font-size: 0.78rem; font-weight: 700; margin-bottom: 2px; }
.tip-sub     { font-size: 0.68rem; color: #64748b; margin-bottom: 4px; }
.tip-divider { border: none; border-top: 1px solid #1f2330; margin: 6px 0; }
.tip-row     { display: flex; justify-content: space-between; gap: 16px; color: #64748b; margin-top: 3px; }
.tip-row span:last-child { color: #e2e8f0; font-weight: 600; }
</style>