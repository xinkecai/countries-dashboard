<template>
  <div class="dc-container">

    <!-- Controls row -->
    <div class="dc-controls">

      <!-- Country A picker -->
      <div class="country-picker picker-a">
        <div class="picker-label" :style="{ color: COLOR_A }">COUNTRY A</div>
        <div class="picker-input-wrap">
          <input
            v-model="searchA" @focus="dropA = true" @blur="hideDropA"
            :placeholder="countryA?.name || 'Search country…'"
            class="picker-input" autocomplete="off" spellcheck="false"
          />
          <div v-if="dropA && filteredA.length" class="picker-dropdown">
            <div v-for="c in filteredA" :key="c.code"
              class="picker-option"
              @mousedown.prevent="selectA(c)">
              <span class="opt-code">{{ c.code }}</span>
              <span class="opt-name">{{ c.name }}</span>
              <span class="opt-region">{{ shortRegion(c.region) }}</span>
            </div>
          </div>
        </div>
        <div class="picker-chip" :style="{ background: COLOR_A + '22', borderColor: COLOR_A }">
          {{ countryA ? countryA.name : '—' }}
        </div>
      </div>

      <!-- Swap button -->
      <button class="btn swap-btn" @click="swapCountries" title="Swap countries">⇄</button>

      <!-- Country B picker -->
      <div class="country-picker picker-b">
        <div class="picker-label" :style="{ color: COLOR_B }">COUNTRY B</div>
        <div class="picker-input-wrap">
          <input
            v-model="searchB" @focus="dropB = true" @blur="hideDropB"
            :placeholder="countryB?.name || 'Search country…'"
            class="picker-input" autocomplete="off" spellcheck="false"
          />
          <div v-if="dropB && filteredB.length" class="picker-dropdown">
            <div v-for="c in filteredB" :key="c.code"
              class="picker-option"
              @mousedown.prevent="selectB(c)">
              <span class="opt-code">{{ c.code }}</span>
              <span class="opt-name">{{ c.name }}</span>
              <span class="opt-region">{{ shortRegion(c.region) }}</span>
            </div>
          </div>
        </div>
        <div class="picker-chip" :style="{ background: COLOR_B + '22', borderColor: COLOR_B }">
          {{ countryB ? countryB.name : '—' }}
        </div>
      </div>

      <!-- Metric selector -->
      <div class="ctrl-group">
        <span class="ctrl-label">METRIC</span>
        <div class="seg-group">
          <button v-for="m in METRIC_DEFS" :key="m.key"
            class="btn" :class="{ active: metric === m.key }"
            @click="metric = m.key">{{ m.label }}</button>
        </div>
      </div>

    </div>

    <!-- Subtitle showing what's being compared -->
    <div class="dc-subtitle" v-if="countryA && countryB">
      <span :style="{ color: COLOR_A }">{{ countryA.name }}</span>
      <span class="vs-sep"> vs </span>
      <span :style="{ color: COLOR_B }">{{ countryB.name }}</span>
      <span class="metric-name"> · {{ currentMetric.label }} · {{ currentMetric.unit }}</span>
    </div>

    <!-- Chart area -->
    <div class="dc-chart-wrap" ref="chartWrap">
      <svg ref="svgEl" style="overflow:visible"></svg>
      <div v-if="!countryA || !countryB" class="dc-empty">
        Select two countries above to compare
      </div>
    </div>

    <!-- Stats bar -->
    <div class="dc-stats" v-if="countryA && countryB && seriesData">
      <div class="stat-card" v-for="s in statCards" :key="s.label">
        <div class="stat-label">{{ s.label }}</div>
        <div class="stat-value" :style="{ color: s.color }">{{ s.value }}</div>
        <div class="stat-sub">{{ s.sub }}</div>
      </div>
    </div>

    <!-- Tooltip -->
    <div class="dc-tooltip" :class="{ show: tip.visible }"
      :style="{ left: tip.x + 'px', top: tip.y + 'px' }">
      <div class="tip-year">{{ tip.year }}</div>
      <div class="tip-divider"></div>
      <div class="tip-row">
        <span class="tip-dot" :style="{ background: COLOR_A }"></span>
        <span>{{ countryA?.name }}</span>
        <span class="tip-val">{{ tip.valA }}</span>
      </div>
      <div class="tip-row">
        <span class="tip-dot" :style="{ background: COLOR_B }"></span>
        <span>{{ countryB?.name }}</span>
        <span class="tip-val">{{ tip.valB }}</span>
      </div>
      <div class="tip-divider"></div>
      <div class="tip-diff" :style="{ color: tip.diffColor }">
        {{ tip.diffLabel }}&nbsp;{{ tip.diff }}
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import * as d3 from 'd3'

// ── Props ─────────────────────────────────────────────────────────────────────
const props = defineProps({ data: { type: Object, default: null } })

// ── Constants ─────────────────────────────────────────────────────────────────
const COLOR_A = '#38bdf8'   // sky blue  — Country A
const COLOR_B = '#f97316'   // orange    — Country B
const COLOR_A_FILL = 'rgba(56,189,248,0.35)'
const COLOR_B_FILL = 'rgba(249,115,22,0.35)'

const METRIC_DEFS = [
  { key: 'gdpPerCapita', label: 'GDP/cap',    unit: 'USD',      fmt: v => '$' + Math.round(v).toLocaleString() },
  { key: 'gdp',          label: 'GDP',         unit: 'USD',      fmt: v => v >= 1e12 ? '$'+(v/1e12).toFixed(2)+'T' : '$'+(v/1e9).toFixed(1)+'B' },
  { key: 'population',   label: 'Population',  unit: 'people',   fmt: v => v >= 1e9 ? (v/1e9).toFixed(2)+'B' : v >= 1e6 ? (v/1e6).toFixed(1)+'M' : (v/1e3).toFixed(0)+'K' },
  { key: 'lifeExp',      label: 'Life Exp.',   unit: 'years',    fmt: v => v.toFixed(1) + ' yrs' },
  { key: 'fertility',    label: 'Fertility',   unit: 'births/w', fmt: v => v.toFixed(2) },
]

const MARGIN = { top: 24, right: 24, bottom: 44, left: 80 }

// ── Refs ──────────────────────────────────────────────────────────────────────
const chartWrap = ref(null)
const svgEl     = ref(null)
const appData   = ref(null)

const codeA = ref('USA')
const codeB = ref('CHN')

const searchA = ref('')
const searchB = ref('')
const dropA   = ref(false)
const dropB   = ref(false)

const metric = ref('gdpPerCapita')

const tip = ref({ visible: false, x: 0, y: 0, year: '', valA: '', valB: '', diff: '', diffLabel: '', diffColor: '' })

// D3 handles
let svgSel, gArea, gLines, gAxis, gGrid, gMarker, gCrosshair

// ── Computed ──────────────────────────────────────────────────────────────────
const allCountries = computed(() => appData.value?.countries ?? [])
const years        = computed(() => appData.value?.years ?? [])

const countryA = computed(() => allCountries.value.find(c => c.code === codeA.value) ?? null)
const countryB = computed(() => allCountries.value.find(c => c.code === codeB.value) ?? null)

const currentMetric = computed(() => METRIC_DEFS.find(m => m.key === metric.value) || METRIC_DEFS[0])

// Search-filtered country lists
const filteredA = computed(() => {
  const q = searchA.value.toLowerCase()
  if (!q) return allCountries.value.slice(0, 60)
  return allCountries.value
    .filter(c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
    .slice(0, 40)
})
const filteredB = computed(() => {
  const q = searchB.value.toLowerCase()
  if (!q) return allCountries.value.slice(0, 60)
  return allCountries.value
    .filter(c => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
    .slice(0, 40)
})

// Paired series: [{year, a, b, diff}]
const seriesData = computed(() => {
  if (!countryA.value || !countryB.value || !years.value.length) return null
  const m   = metric.value
  const pts = years.value.map(y => {
    const a = countryA.value.series[y]?.[m] ?? null
    const b = countryB.value.series[y]?.[m] ?? null
    return { year: y, a, b, diff: (a !== null && b !== null) ? a - b : null }
  }).filter(d => d.a !== null && d.b !== null)
  return pts.length >= 2 ? pts : null
})

// Summary stat cards
const statCards = computed(() => {
  if (!seriesData.value) return []
  const fmt  = currentMetric.value.fmt
  const pts  = seriesData.value
  const last = pts[pts.length - 1]
  const first = pts[0]

  const pctChange = (series, key) => {
    const v0 = series[0][key], vN = series[series.length-1][key]
    if (!v0) return null
    return ((vN - v0) / Math.abs(v0) * 100).toFixed(1) + '%'
  }

  const aLatest = last.a, bLatest = last.b
  const diff    = aLatest - bLatest
  const ratio   = bLatest !== 0 ? (aLatest / bLatest) : null

  return [
    {
      label: countryA.value.name + ' (' + last.year + ')',
      value: fmt(aLatest),
      sub: 'Since ' + first.year + ': ' + (pctChange(pts, 'a') || '—'),
      color: COLOR_A,
    },
    {
      label: countryB.value.name + ' (' + last.year + ')',
      value: fmt(bLatest),
      sub: 'Since ' + first.year + ': ' + (pctChange(pts, 'b') || '—'),
      color: COLOR_B,
    },
    {
      label: 'Difference (A − B)',
      value: (diff > 0 ? '+' : '') + fmt(diff),
      sub: ratio ? 'A is ' + (ratio > 1 ? ratio.toFixed(2) + '× larger' : (1/ratio).toFixed(2) + '× smaller') : '',
      color: diff >= 0 ? COLOR_A : COLOR_B,
    },
    {
      label: 'Crossovers',
      value: crossoverCount(seriesData.value),
      sub: 'times lead changed',
      color: '#94a3b8',
    },
  ]
})

function crossoverCount(pts) {
  if (!pts) return '—'
  let count = 0
  for (let i = 1; i < pts.length; i++) {
    if (Math.sign(pts[i].diff) !== Math.sign(pts[i-1].diff) && pts[i].diff !== 0) count++
  }
  return String(count)
}

// ── Formatters ────────────────────────────────────────────────────────────────
function shortRegion(r) {
  if (!r) return ''
  const map = {
    'East Asia & Pacific': 'EAP',
    'Europe & Central Asia': 'ECA',
    'Latin America & Caribbean': 'LAC',
    'Middle East & North Africa': 'MENA',
    'North America': 'NAM',
    'South Asia': 'SAS',
    'Sub-Saharan Africa': 'SSA',
  }
  return map[r] || r.slice(0,3)
}

// ── Country pickers ───────────────────────────────────────────────────────────
function selectA(c) { codeA.value = c.code; searchA.value = ''; dropA.value = false }
function selectB(c) { codeB.value = c.code; searchB.value = ''; dropB.value = false }
function hideDropA() { setTimeout(() => { dropA.value = false }, 150) }
function hideDropB() { setTimeout(() => { dropB.value = false }, 150) }
function swapCountries() {
  const tmp = codeA.value; codeA.value = codeB.value; codeB.value = tmp
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function draw(animate = true) {
  if (!seriesData.value || !chartWrap.value || !svgSel) return

  const pts    = seriesData.value
  const rect   = chartWrap.value.getBoundingClientRect()
  const W      = Math.max(rect.width,  500)
  const H      = Math.max(rect.height, 300)
  const iW     = W - MARGIN.left - MARGIN.right
  const iH     = H - MARGIN.top  - MARGIN.bottom

  svgSel.attr('width', W).attr('height', H)
  svgSel.select('.chart-g').attr('transform', `translate(${MARGIN.left},${MARGIN.top})`)

  const tr = d3.transition().duration(animate ? 600 : 0).ease(d3.easeCubicInOut)
  const fmt = currentMetric.value.fmt

  // ── Scales ──────────────────────────────────────────────────────────────────
  const xScale = d3.scalePoint()
    .domain(pts.map(d => d.year))
    .range([0, iW])
    .padding(0.1)

  const allVals = pts.flatMap(d => [d.a, d.b]).filter(v => v !== null)
  const [yMin, yMax] = d3.extent(allVals)
  const pad    = (yMax - yMin) * 0.12
  const yScale = d3.scaleLinear()
    .domain([Math.max(0, yMin - pad), yMax + pad])
    .range([iH, 0]).nice()

  // ── Grid ────────────────────────────────────────────────────────────────────
  gGrid.transition(tr)
    .call(d3.axisLeft(yScale).ticks(6).tickSize(-iW).tickFormat(''))
    .call(g => g.select('.domain').remove())
    .call(g => g.selectAll('.tick line').attr('stroke', '#1e2435').attr('stroke-dasharray', '3,3'))

  // ── Axes ────────────────────────────────────────────────────────────────────
  gAxis.select('.x-axis')
    .attr('transform', `translate(0,${iH})`).transition(tr)
    .call(d3.axisBottom(xScale).tickSizeOuter(0))
    .call(g => {
      g.select('.domain').attr('stroke', '#1f2330')
      g.selectAll('.tick line').attr('stroke', '#1f2330')
      g.selectAll('.tick text').attr('fill','#64748b').attr('font-family','monospace').attr('font-size','11px').attr('dy','1.4em')
    })

  const yFmt = currentMetric.value.fmt
  const yTickFmt = v => {
    const s = yFmt(v)
    // Keep it short for axis
    return s.length > 9 ? s.replace('$','').replace(' ','') : s
  }

  gAxis.select('.y-axis').transition(tr)
    .call(d3.axisLeft(yScale).ticks(6).tickFormat(yTickFmt))
    .call(g => {
      g.select('.domain').remove()
      g.selectAll('.tick line').attr('stroke', '#1f2330')
      g.selectAll('.tick text').attr('fill','#64748b').attr('font-family','monospace').attr('font-size','11px')
    })

  // ── Difference areas ────────────────────────────────────────────────────────
  // Split into A>B segments (color A) and B>A segments (color B)
  // Clip to intersection for accurate fills using SVG clipPath approach
  const areaFn = d3.area()
    .x(d => xScale(d.year))
    .y0(d => yScale(d.b))
    .y1(d => yScale(d.a))
    .curve(d3.curveMonotoneX)
    .defined(d => d.a !== null && d.b !== null)

  // We draw two overlapping area fills clipped to positive/negative halves
  // Positive (A > B): clip above the B line
  // Negative (B > A): clip above the A line
  const clipW = iW + 4, clipH = iH + 4

  // Update/create clip paths
  let defs = svgSel.select('defs')
  if (defs.empty()) defs = svgSel.insert('defs', ':first-child')

  // Clip for A>B (above B): rect from top to B line
  const areaAbovePath = d3.area()
    .x(d => xScale(d.year)).y0(0).y1(d => yScale(d.b))
    .curve(d3.curveMonotoneX).defined(d => d.b !== null)

  // Clip for B>A (above A): rect from top to A line
  const areaBelowPath = d3.area()
    .x(d => xScale(d.year)).y0(0).y1(d => yScale(d.a))
    .curve(d3.curveMonotoneX).defined(d => d.a !== null)

  upsertClip(defs, 'clip-above-b', areaAbovePath(pts))
  upsertClip(defs, 'clip-above-a', areaBelowPath(pts))

  // Full area A fill, clipped to "above B" → shows A>B regions in A color
  upsertPath(gArea, 'fill-a-above-b', areaFn(pts))
    .attr('fill', COLOR_A_FILL)
    .attr('clip-path', 'url(#clip-above-b)')

  // Full area B fill clipped to "above A" → shows B>A regions in B color
  upsertPath(gArea, 'fill-b-above-a', areaFn(pts))
    .attr('fill', COLOR_B_FILL)
    .attr('clip-path', 'url(#clip-above-a)')

  // ── Lines ────────────────────────────────────────────────────────────────────
  const lineFn = d3.line().x(d => xScale(d.year)).y(d => d.v !== null ? yScale(d.v) : null)
    .defined(d => d.v !== null).curve(d3.curveMonotoneX)

  const ptsA = pts.map(d => ({ year: d.year, v: d.a }))
  const ptsB = pts.map(d => ({ year: d.year, v: d.b }))

  upsertPath(gLines, 'line-a', lineFn(ptsA))
    .attr('fill', 'none').attr('stroke', COLOR_A).attr('stroke-width', 2.5)
    .attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round')

  upsertPath(gLines, 'line-b', lineFn(ptsB))
    .attr('fill', 'none').attr('stroke', COLOR_B).attr('stroke-width', 2.5)
    .attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round')

  // ── Data point dots ──────────────────────────────────────────────────────────
  const dotA = gLines.selectAll('.dot-a').data(ptsA.filter(d => d.v !== null))
  dotA.enter().append('circle').attr('class','dot-a')
    .attr('r', 3.5).attr('fill', COLOR_A).attr('stroke', '#0d0f14').attr('stroke-width', 1.5)
    .merge(dotA).transition(tr)
    .attr('cx', d => xScale(d.year)).attr('cy', d => yScale(d.v))
  dotA.exit().remove()

  const dotB = gLines.selectAll('.dot-b').data(ptsB.filter(d => d.v !== null))
  dotB.enter().append('circle').attr('class','dot-b')
    .attr('r', 3.5).attr('fill', COLOR_B).attr('stroke', '#0d0f14').attr('stroke-width', 1.5)
    .merge(dotB).transition(tr)
    .attr('cx', d => xScale(d.year)).attr('cy', d => yScale(d.v))
  dotB.exit().remove()

  // ── End-of-line labels ───────────────────────────────────────────────────────
  const lastPt = pts[pts.length - 1]
  const lx = xScale(lastPt.year) + 8

  upsertText(gLines, 'end-label-a')
    .attr('x', lx).attr('y', yScale(lastPt.a) + 4)
    .attr('fill', COLOR_A).attr('font-size', '11px').attr('font-family', 'monospace').attr('font-weight', '700')
    .text(countryA.value?.code || '')

  upsertText(gLines, 'end-label-b')
    .attr('x', lx).attr('y', yScale(lastPt.b) + 4)
    .attr('fill', COLOR_B).attr('font-size', '11px').attr('font-family', 'monospace').attr('font-weight', '700')
    .text(countryB.value?.code || '')

  // ── Crosshair overlay ────────────────────────────────────────────────────────
  // Transparent rect for mouse events
  gCrosshair.selectAll('.mouse-rect').data([null])
    .join('rect').attr('class','mouse-rect')
    .attr('width', iW).attr('height', iH)
    .attr('fill', 'transparent')
    .on('mousemove', (event) => onMouseMove(event, pts, xScale, yScale, iH, fmt))
    .on('mouseleave', () => {
      tip.value.visible = false
      gMarker.selectAll('*').remove()
    })

  // Store scales for resize
  draw._state = { pts, xScale, yScale, iH, fmt }
}

// ── D3 helper: upsert a path by class ────────────────────────────────────────
function upsertPath(g, cls, d) {
  let el = g.select('.' + cls)
  if (el.empty()) el = g.append('path').attr('class', cls)
  el.attr('d', d)
  return el
}
function upsertText(g, cls) {
  let el = g.select('.' + cls)
  if (el.empty()) el = g.append('text').attr('class', cls)
  return el
}
function upsertClip(defs, id, pathD) {
  defs.select('#' + id).remove()
  const clip = defs.append('clipPath').attr('id', id)
  clip.append('path').attr('d', pathD)
}

// ── Crosshair + tooltip ───────────────────────────────────────────────────────
function onMouseMove(event, pts, xScale, yScale, iH, fmt) {
  const [mx] = d3.pointer(event)
  // Find nearest year
  const domain = xScale.domain()
  const step   = xScale.step()
  let best = pts[0], bestDx = Infinity
  pts.forEach(d => {
    const dx = Math.abs(xScale(d.year) - mx)
    if (dx < bestDx) { bestDx = dx; best = d }
  })
  if (bestDx > step * 0.7) { tip.value.visible = false; gMarker.selectAll('*').remove(); return }

  const cx = xScale(best.year)
  const ya = yScale(best.a), yb = yScale(best.b)

  gMarker.selectAll('*').remove()
  // Vertical rule
  gMarker.append('line')
    .attr('x1', cx).attr('x2', cx).attr('y1', 0).attr('y2', iH)
    .attr('stroke', '#334155').attr('stroke-width', 1).attr('stroke-dasharray', '4,3')
  // Dots on lines
  gMarker.append('circle').attr('cx', cx).attr('cy', ya).attr('r', 5)
    .attr('fill', COLOR_A).attr('stroke', '#0d0f14').attr('stroke-width', 2)
  gMarker.append('circle').attr('cx', cx).attr('cy', yb).attr('r', 5)
    .attr('fill', COLOR_B).attr('stroke', '#0d0f14').attr('stroke-width', 2)

  const diff = best.a - best.b
  const diffFmt = (diff >= 0 ? '+' : '') + fmt(diff)

  tip.value = {
    visible: true,
    x: event.clientX + 16,
    y: event.clientY - 12,
    year:      best.year,
    valA:      fmt(best.a),
    valB:      fmt(best.b),
    diff:      diffFmt,
    diffLabel: diff >= 0 ? '▲ A leads by' : '▼ B leads by',
    diffColor: diff >= 0 ? COLOR_A : COLOR_B,
  }
}

// ── Watchers ──────────────────────────────────────────────────────────────────
watch(seriesData, () => nextTick(() => draw(true)))

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(async () => {
  svgSel = d3.select(svgEl.value)
  const g = svgSel.append('g').attr('class', 'chart-g')
  gGrid      = g.append('g').attr('class', 'grid')
  gArea      = g.append('g').attr('class', 'areas')
  gLines     = g.append('g').attr('class', 'lines')
  gAxis      = g.append('g').attr('class', 'axes')
  gAxis.append('g').attr('class','x-axis')
  gAxis.append('g').attr('class','y-axis')
  gMarker    = g.append('g').attr('class', 'marker')
  gCrosshair = g.append('g').attr('class', 'crosshair')

  if (props.data) {
    appData.value = props.data
  } else {
    try {
      const res = await fetch('/data/difference.json')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      appData.value = await res.json()
    } catch(e) { console.error('DifferenceChart:', e); return }
  }

  await nextTick()
  draw(false)
  window.addEventListener('resize', onResize)
})

onUnmounted(() => window.removeEventListener('resize', onResize))
watch(() => props.data, val => { if (val) { appData.value = val; nextTick(() => draw(false)) } })
function onResize() { draw(false) }
</script>

<style scoped>
.dc-container {
  display: flex; flex-direction: column;
  gap: 10px; height: 100%;
  font-family: monospace; position: relative;
  color: #e2e8f0;
}

/* ── Controls ── */
.dc-controls {
  display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap;
}
.ctrl-group { display: flex; align-items: center; gap: 8px; }
.ctrl-label { font-size: 0.68rem; color: #64748b; white-space: nowrap; }

.seg-group { display: flex; border: 1px solid #1f2330; border-radius: 4px; overflow: hidden; }
.seg-group .btn { border: none; border-radius: 0; border-right: 1px solid #1f2330; }
.seg-group .btn:last-child { border-right: none; }

.btn {
  background: #13151c; border: 1px solid #1f2330; color: #e2e8f0;
  padding: 5px 12px; border-radius: 4px; cursor: pointer;
  font-family: monospace; font-size: 0.72rem; letter-spacing: 0.03em;
  transition: background 0.12s;
}
.btn:hover  { background: #1f2330; }
.btn.active { background: #f0c040; color: #000; border-color: #f0c040; }

.swap-btn {
  font-size: 1.1rem; padding: 5px 10px; align-self: flex-end;
  margin-bottom: 0px;
}

/* ── Country picker ── */
.country-picker { display: flex; flex-direction: column; gap: 4px; min-width: 200px; }
.picker-label   { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; }

.picker-input-wrap { position: relative; }
.picker-input {
  width: 100%; background: #13151c; border: 1px solid #1f2330;
  color: #e2e8f0; padding: 6px 10px; border-radius: 4px;
  font-family: monospace; font-size: 0.78rem; outline: none;
  box-sizing: border-box;
}
.picker-input:focus { border-color: #334155; }
.picker-input::placeholder { color: #475569; }

.picker-dropdown {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0;
  background: #13151c; border: 1px solid #1f2330; border-radius: 4px;
  z-index: 200; max-height: 220px; overflow-y: auto;
  box-shadow: 0 8px 24px rgba(0,0,0,0.5);
}
.picker-dropdown::-webkit-scrollbar       { width: 4px; }
.picker-dropdown::-webkit-scrollbar-thumb { background: #1f2330; border-radius: 2px; }

.picker-option {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px; cursor: pointer; font-size: 0.74rem;
  border-bottom: 1px solid #0f1117;
}
.picker-option:hover { background: #1f2330; }
.opt-code   { color: #f0c040; font-weight: 700; min-width: 34px; }
.opt-name   { color: #e2e8f0; flex: 1; }
.opt-region { color: #475569; font-size: 0.65rem; }

.picker-chip {
  font-size: 0.72rem; font-weight: 700; padding: 3px 8px;
  border-radius: 3px; border: 1px solid; width: fit-content;
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* ── Subtitle ── */
.dc-subtitle {
  font-size: 0.78rem; color: #64748b; padding: 2px 0;
}
.vs-sep      { color: #475569; margin: 0 4px; }
.metric-name { color: #475569; }

/* ── Chart ── */
.dc-chart-wrap {
  flex: 1; min-height: 260px; position: relative;
}
.dc-chart-wrap svg { width: 100%; height: 100%; display: block; }

.dc-empty {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  color: #334155; font-size: 0.9rem; pointer-events: none;
}

:deep(.mouse-rect) { cursor: crosshair; }

/* ── Stats bar ── */
.dc-stats {
  display: flex; gap: 10px; flex-wrap: wrap;
}
.stat-card {
  flex: 1; min-width: 120px;
  background: #13151c; border: 1px solid #1f2330;
  border-radius: 6px; padding: 10px 14px;
}
.stat-label { font-size: 0.65rem; color: #64748b; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stat-value { font-size: 1rem; font-weight: 800; }
.stat-sub   { font-size: 0.65rem; color: #475569; margin-top: 3px; }

/* ── Tooltip ── */
.dc-tooltip {
  position: fixed; background: rgba(10,11,16,0.97);
  border: 1px solid #1f2330; border-radius: 6px;
  padding: 10px 14px; font-size: 0.74rem;
  pointer-events: none; opacity: 0; transition: opacity 0.08s;
  z-index: 1000; min-width: 210px;
}
.dc-tooltip.show { opacity: 1; }
.tip-year    { font-size: 0.85rem; font-weight: 800; color: #f0c040; margin-bottom: 6px; }
.tip-divider { border: none; border-top: 1px solid #1f2330; margin: 6px 0; }
.tip-row     { display: flex; align-items: center; gap: 8px; margin-top: 4px; color: #94a3b8; }
.tip-dot     { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.tip-val     { margin-left: auto; color: #e2e8f0; font-weight: 700; }
.tip-diff    { font-weight: 700; font-size: 0.78rem; }
</style>