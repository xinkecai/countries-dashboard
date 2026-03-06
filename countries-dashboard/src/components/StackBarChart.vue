<template>
  <div class="sb-container">

    <!-- Controls -->
    <div class="sb-controls">
      <div class="ctrl-group">
        <span class="ctrl-label">METRIC</span>
        <div class="seg-group">
          <button v-for="m in METRICS" :key="m.key"
            class="btn" :class="{ active: metric === m.key }"
            @click="setMetric(m.key)">{{ m.label }}</button>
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
          <button class="btn" :class="{ active: sortMode === 'value' }" @click="sortMode = 'value'">Value</button>
        </div>
      </div>
    </div>

    <!-- Chart + legend row -->
    <div class="sb-body">
      <div class="sb-chart-wrap" ref="chartWrap">
        <svg ref="svgEl"></svg>
      </div>

      <!-- Legend -->
      <div class="sb-legend">
        <div v-for="r in regions" :key="r"
          class="legend-item"
          :class="{ faded: highlighted && highlighted !== r }"
          @mouseenter="highlighted = r"
          @mouseleave="highlighted = null">
          <div class="legend-dot" :style="{ background: regionColor(r) }"></div>
          <span>{{ r }}</span>
        </div>
      </div>
    </div>

    <!-- Tooltip -->
    <div class="sb-tooltip" :class="{ show: tip.visible }"
      :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
      <div class="tip-year">{{ tip.year }}</div>
      <div class="tip-region" :style="{ color: tip.color }">{{ tip.region }}</div>
      <div class="tip-divider"></div>
      <div class="tip-row"><span>{{ currentMetric.label }}</span><span>{{ tip.value }}</span></div>
      <div class="tip-row"><span>World share</span><span>{{ tip.share }}</span></div>
      <div class="tip-row" v-if="tip.gdpPc"><span>GDP / capita</span><span>{{ tip.gdpPc }}</span></div>
      <div class="tip-row" v-if="tip.lifeExp"><span>Life expectancy</span><span>{{ tip.lifeExp }}</span></div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import * as d3 from 'd3'

// ── Props ─────────────────────────────────────────────────────────────────────
const props = defineProps({ data: { type: Object, default: null } })

// ── Constants ─────────────────────────────────────────────────────────────────
const METRICS = [
  { key: 'gdp',        label: 'GDP',        fmt: v => v >= 1e12 ? '$'+(v/1e12).toFixed(1)+'T' : '$'+(v/1e9).toFixed(0)+'B' },
  { key: 'population', label: 'Population', fmt: v => v >= 1e9  ? (v/1e9).toFixed(2)+'B' : (v/1e6).toFixed(0)+'M' },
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

const MARGIN = { top: 20, right: 20, bottom: 52, left: 72 }

// ── Refs ──────────────────────────────────────────────────────────────────────
const chartWrap  = ref(null)
const svgEl      = ref(null)
const appData    = ref(null)
const metric     = ref('gdp')
const normalised = ref(false)
const sortMode   = ref('year')
const highlighted = ref(null)
const tip = ref({ visible: false, x: 0, y: 0, year: '', region: '', color: '', value: '', share: '', gdpPc: '', lifeExp: '' })

// D3 state
let svgSel, gBars, gXAxis, gYAxis, gGrid

// ── Computed ──────────────────────────────────────────────────────────────────
const regions = computed(() => appData.value?.regions ?? [])

const currentMetric = computed(() => METRICS.find(m => m.key === metric.value) || METRICS[0])

// Build the stacked data for current settings
const stackedData = computed(() => {
  if (!appData.value) return null

  let rows = [...appData.value.rows]

  if (sortMode.value === 'value') {
    rows = rows.sort((a, b) => {
      const sumA = regions.value.reduce((s, r) => s + (a[r]?.[metric.value] || 0), 0)
      const sumB = regions.value.reduce((s, r) => s + (b[r]?.[metric.value] || 0), 0)
      return sumB - sumA
    })
  }

  // Build flat rows for d3.stack
  const flat = rows.map(row => {
    const out = { year: row.year, _total: 0 }
    let total = 0
    regions.value.forEach(r => {
      const v = row[r]?.[metric.value] || 0
      out[r] = v
      total += v
    })
    out._total = total
    return out
  })

  // Normalise if needed
  if (normalised.value) {
    flat.forEach(row => {
      regions.value.forEach(r => {
        row[r] = row._total > 0 ? (row[r] / row._total) * 100 : 0
      })
      row._total = 100
    })
  }

  // d3.stack
  const stack = d3.stack()
    .keys(regions.value)
    .order(d3.stackOrderNone)
    .offset(d3.stackOffsetNone)

  const series = stack(flat)
  return { series, flat, rows }
})

// ── Color ─────────────────────────────────────────────────────────────────────
function regionColor(name) {
  return REGION_COLORS[name] || '#6b7280'
}

// ── Formatting ────────────────────────────────────────────────────────────────
function fmtValue(v, norm) {
  if (v == null) return '—'
  if (norm) return v.toFixed(1) + '%'
  return currentMetric.value.fmt(v)
}

function fmtGdpPc(v) {
  if (!v) return null
  return '$' + v.toLocaleString()
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function draw(animate = true) {
  if (!stackedData.value || !chartWrap.value) return

  const { series, flat } = stackedData.value
  const rect   = chartWrap.value.getBoundingClientRect()
  const W      = Math.max(rect.width,  500)
  const H      = Math.max(rect.height, 380)
  const innerW = W - MARGIN.left - MARGIN.right
  const innerH = H - MARGIN.top  - MARGIN.bottom

  // ── Scales ─────────────────────────────────────────────────────────────────
  const xScale = d3.scaleBand()
    .domain(flat.map(d => String(d.year)))
    .range([0, innerW])
    .padding(0.18)

  const yMax = normalised.value ? 100 : d3.max(flat, d => d._total)
  const yScale = d3.scaleLinear()
    .domain([0, yMax * 1.02])
    .range([innerH, 0])
    .nice()

  // ── SVG resize ─────────────────────────────────────────────────────────────
  svgSel.attr('width', W).attr('height', H)
  svgSel.select('.chart-g').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`)

  const t = d3.transition().duration(animate ? 500 : 0).ease(d3.easeCubicInOut)

  // ── Grid lines ─────────────────────────────────────────────────────────────
  gGrid.transition(t)
    .call(d3.axisLeft(yScale)
      .ticks(6)
      .tickSize(-innerW)
      .tickFormat(''))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('.tick line')
      .attr('stroke', '#1f2330')
      .attr('stroke-dasharray', '3,3'))

  // ── Axes ───────────────────────────────────────────────────────────────────
  gXAxis.attr('transform', `translate(0,${innerH})`)
    .transition(t)
    .call(d3.axisBottom(xScale).tickSizeOuter(0))
    .call(g => {
      g.select('.domain').attr('stroke', '#1f2330')
      g.selectAll('.tick line').attr('stroke', '#1f2330')
      g.selectAll('.tick text')
        .attr('fill', '#64748b')
        .attr('font-family', 'monospace')
        .attr('font-size', '11px')
        .attr('dy', '1.2em')
    })

  const yFmt = normalised.value
    ? v => v + '%'
    : metric.value === 'gdp'
      ? v => v >= 1e12 ? '$'+(v/1e12).toFixed(0)+'T' : v >= 1e9 ? '$'+(v/1e9).toFixed(0)+'B' : ''
      : v => v >= 1e9 ? (v/1e9).toFixed(1)+'B' : v >= 1e6 ? (v/1e6).toFixed(0)+'M' : ''

  gYAxis.transition(t)
    .call(d3.axisLeft(yScale).ticks(6).tickFormat(yFmt))
    .call(g => {
      g.select('.domain').remove()
      g.selectAll('.tick line').attr('stroke', '#1f2330')
      g.selectAll('.tick text')
        .attr('fill', '#64748b')
        .attr('font-family', 'monospace')
        .attr('font-size', '11px')
    })

  // ── Stacked bars ───────────────────────────────────────────────────────────
  // One <g> per series (region), one <rect> per year inside
  const seriesSel = gBars.selectAll('.series')
    .data(series, d => d.key)

  const seriesEnter = seriesSel.enter().append('g')
    .attr('class', 'series')

  const seriesMerge = seriesEnter.merge(seriesSel)
    .attr('fill', d => regionColor(d.key))
    .attr('opacity', d => highlighted.value ? (highlighted.value === d.key ? 1 : 0.25) : 0.9)

  // Bars within each series
  const barSel = seriesMerge.selectAll('rect')
    .data(d => d, d => d.data.year)

  barSel.enter().append('rect')
    .attr('x',      d => xScale(String(d.data.year)))
    .attr('width',  xScale.bandwidth())
    .attr('y',      innerH)
    .attr('height', 0)
    .attr('rx',     2)
    .on('mousemove',  onBarHover)
    .on('mouseleave', () => { tip.value.visible = false })
    .merge(barSel)
    .transition(t)
    .attr('x',      d => xScale(String(d.data.year)))
    .attr('width',  xScale.bandwidth())
    .attr('y',      d => yScale(d[1]))
    .attr('height', d => Math.max(0, yScale(d[0]) - yScale(d[1])))
    .attr('rx', 2)

  barSel.exit().transition(t).attr('height', 0).attr('y', innerH).remove()
  seriesSel.exit().remove()

  // ── Value labels on bars (only if tall enough) ─────────────────────────────
  const labelSel = seriesMerge.selectAll('.bar-label')
    .data(d => d, d => d.data.year)

  labelSel.enter().append('text').attr('class', 'bar-label')
    .attr('text-anchor', 'middle')
    .attr('font-family', 'monospace')
    .attr('fill', 'rgba(255,255,255,0.85)')
    .attr('pointer-events', 'none')
    .merge(labelSel)
    .transition(t)
    .attr('x',        d => xScale(String(d.data.year)) + xScale.bandwidth() / 2)
    .attr('y',        d => yScale(d[1]) + (yScale(d[0]) - yScale(d[1])) / 2 + 4)
    .attr('font-size', d => {
      const barH = yScale(d[0]) - yScale(d[1])
      return barH > 18 ? '9px' : '0px'
    })
    .text(d => {
      const barH = yScale(d[0]) - yScale(d[1])
      if (barH < 18) return ''
      const raw = d[1] - d[0]
      return normalised.value ? raw.toFixed(0) + '%' : ''
    })

  labelSel.exit().remove()
}

// ── Hover ─────────────────────────────────────────────────────────────────────
function onBarHover(event, d) {
  const seriesKey = d3.select(event.target.parentNode).datum().key
  const row = appData.value.rows.find(r => r.year === d.data.year)
  const meta = row?.[seriesKey]
  const rawVal  = d[1] - d[0]
  const worldTotal = d.data._total
  const share = normalised.value
    ? rawVal.toFixed(1) + '%'
    : worldTotal > 0 ? (rawVal / worldTotal * 100).toFixed(1) + '%' : '—'

  tip.value = {
    visible: true,
    x: event.clientX + 14,
    y: event.clientY - 10,
    year:    d.data.year,
    region:  seriesKey,
    color:   regionColor(seriesKey),
    value:   fmtValue(rawVal, normalised.value),
    share,
    gdpPc:   metric.value !== 'gdp' ? fmtGdpPc(meta?.gdpPerCapita) : null,
    lifeExp: meta?.lifeExp ? meta.lifeExp + ' yrs' : null,
  }
}

// ── Watchers ─────────────────────────────────────────────────────────────────
watch(stackedData, () => draw(true))
watch(highlighted, () => {
  if (!gBars) return
  gBars.selectAll('.series')
    .attr('opacity', d => highlighted.value ? (highlighted.value === d.key ? 1 : 0.25) : 0.9)
})

function setMetric(key) { metric.value = key }

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(async () => {
  // Build SVG skeleton once
  svgSel = d3.select(svgEl.value)
  const g = svgSel.append('g').attr('class', 'chart-g')

  gGrid   = g.append('g').attr('class', 'grid')
  gBars   = g.append('g').attr('class', 'bars')
  gXAxis  = g.append('g').attr('class', 'x-axis')
  gYAxis  = g.append('g').attr('class', 'y-axis')

  // X-axis label
  g.append('text').attr('class', 'x-label')
    .attr('text-anchor', 'middle')
    .attr('font-family', 'monospace')
    .attr('font-size', '10px')
    .attr('fill', '#475569')
    .text('YEAR')

  // Load data
  if (props.data) {
    appData.value = props.data
  } else {
    try {
      const res = await fetch('/data/stackedbar.json')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      appData.value = await res.json()
    } catch (e) {
      console.error('StackedBarChart: failed to load data', e)
      return
    }
  }

  draw(false)
  window.addEventListener('resize', onResize)
})

onUnmounted(() => window.removeEventListener('resize', onResize))
watch(() => props.data, val => { if (val) { appData.value = val; draw(false) } })

function onResize() { draw(false) }
</script>

<style scoped>
.sb-container {
  display: flex; flex-direction: column;
  gap: 12px; height: 100%; font-family: monospace;
  position: relative;
}

.sb-controls {
  display: flex; gap: 14px; align-items: center; flex-wrap: wrap;
}
.ctrl-group { display: flex; align-items: center; gap: 8px; }
.ctrl-label { font-size: 0.68rem; color: #64748b; white-space: nowrap; }

.seg-group {
  display: flex; border: 1px solid #1f2330; border-radius: 4px; overflow: hidden;
}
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

.sb-body {
  flex: 1; display: flex; gap: 16px; min-height: 0;
}

.sb-chart-wrap {
  flex: 1; min-height: 340px; position: relative;
}
.sb-chart-wrap svg { width: 100%; height: 100%; display: block; }

/* D3-rendered rects */
:deep(.series rect) { cursor: pointer; }
:deep(.series rect:hover) { filter: brightness(1.15); }

.sb-legend {
  display: flex; flex-direction: column; justify-content: center;
  gap: 7px; padding: 8px 0;
}
.legend-item {
  display: flex; align-items: center; gap: 8px;
  font-size: 0.70rem; color: #94a3b8; cursor: pointer;
  transition: opacity 0.15s;
  white-space: nowrap;
}
.legend-item.faded { opacity: 0.35; }
.legend-dot {
  width: 10px; height: 10px; border-radius: 2px; flex-shrink: 0;
}

/* Tooltip */
.sb-tooltip {
  position: fixed; background: rgba(10,11,16,0.97);
  border: 1px solid #1f2330; border-radius: 6px;
  padding: 10px 14px; font-size: 0.74rem; font-family: monospace;
  pointer-events: none; opacity: 0; transition: opacity 0.1s;
  z-index: 1000; min-width: 190px; color: #e2e8f0;
}
.sb-tooltip.show { opacity: 1; }
.tip-year   { font-size: 0.8rem; font-weight: 800; color: #f0c040; margin-bottom: 2px; }
.tip-region { font-size: 0.75rem; font-weight: 700; margin-bottom: 6px; }
.tip-divider { border: none; border-top: 1px solid #1f2330; margin: 5px 0; }
.tip-row {
  display: flex; justify-content: space-between; gap: 14px;
  color: #64748b; margin-top: 3px;
}
.tip-row span:last-child { color: #e2e8f0; font-weight: 600; }
</style>