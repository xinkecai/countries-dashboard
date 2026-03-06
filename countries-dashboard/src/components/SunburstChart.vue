<template>
  <div class="sunburst-container">

    <!-- Controls -->
    <div class="sb-controls">
      <div class="ctrl-group">
        <label class="ctrl-label">YEAR</label>
        <select v-model="selectedYear" @change="onYearChange" class="sb-select">
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
      </div>
      <div class="ctrl-group">
        <label class="ctrl-label">COLOR BY</label>
        <div class="seg-group">
          <button v-for="m in COLOR_MODES" :key="m.key"
            class="btn" :class="{ active: colorMode === m.key }"
            @click="setColorMode(m.key)">{{ m.label }}</button>
        </div>
      </div>
      <button class="btn reset-btn" @click="resetZoom">↺ RESET</button>
    </div>

    <!-- Body -->
    <div class="sb-body">
      <div class="sb-chart-area" ref="chartWrap">
        <svg ref="svgEl" style="overflow:visible"></svg>
        <div class="sb-hint">Click arc to zoom · Click centre circle to go up</div>
      </div>

      <div class="sb-sidebar">
        <!-- Breadcrumb -->
        <div class="sb-card">
          <div class="card-label">CURRENT VIEW</div>
          <div class="breadcrumb">
            <template v-for="(n, i) in breadcrumb" :key="i">
              <span v-if="i > 0" class="bc-sep"> › </span>
              <span class="bc-item" @click="zoomTo(n)">{{ n.data.name }}</span>
            </template>
          </div>
        </div>

        <!-- Hover info -->
        <div class="sb-card">
          <div class="ic-name">{{ hovered.name || 'Hover an arc' }}</div>
          <template v-if="hovered.name">
            <div class="ic-row"><span>GDP</span><span>{{ hovered.gdp }}</span></div>
            <div class="ic-row"><span>Population</span><span>{{ hovered.population }}</span></div>
            <div class="ic-row"><span>GDP / capita</span><span>{{ hovered.gdpPerCapita }}</span></div>
            <div class="ic-row"><span>Life expectancy</span><span>{{ hovered.lifeExp }}</span></div>
            <div class="ic-row"><span>Fertility rate</span><span>{{ hovered.fertility }}</span></div>
            <div class="ic-row"><span>World GDP share</span><span>{{ hovered.share }}</span></div>
          </template>
          <div v-else class="ic-empty">—</div>
        </div>

        <!-- Legend -->
        <div class="sb-card">
          <div class="card-label">LEGEND</div>
          <template v-if="colorMode === 'region'">
            <div v-for="item in regionLegend" :key="item.name" class="legend-item">
              <div class="legend-swatch" :style="{ background: item.color }"></div>
              <span>{{ item.name }}</span>
            </div>
          </template>
          <template v-else>
            <div class="gradient-bar" :style="{ background: gradientCss }"></div>
            <div class="gradient-labels">
              <span>{{ currentScale.low }}</span><span>{{ currentScale.high }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as d3 from 'd3'

// ── Props ─────────────────────────────────────────────────────────────────────
const props = defineProps({ data: { type: Object, default: null } })

// ── Constants ─────────────────────────────────────────────────────────────────
const COLOR_MODES = [
  { key: 'region',       label: 'Region'    },
  { key: 'gdpPerCapita', label: 'GDP/cap'   },
  { key: 'lifeExp',      label: 'Life Exp'  },
  { key: 'fertility',    label: 'Fertility' },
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
const METRIC_SCALES = {
  gdpPerCapita: { fn: d3.scaleSequential(d3.interpolateYlGnBu).domain([0, 70000]),  interp: d3.interpolateYlGnBu, low: '$0',      high: '$70k+' },
  lifeExp:      { fn: d3.scaleSequential(d3.interpolateRdYlGn).domain([45, 85]),     interp: d3.interpolateRdYlGn, low: '45 yrs',  high: '85 yrs' },
  fertility:    { fn: d3.scaleSequential(d3.interpolateRdPu).domain([1, 7]),          interp: d3.interpolateRdPu,   low: '1 birth', high: '7 births' },
}

// ── Refs ──────────────────────────────────────────────────────────────────────
const chartWrap    = ref(null)
const svgEl        = ref(null)
const appData      = ref(null)
const selectedYear = ref(2020)
const colorMode    = ref('region')
const breadcrumb   = ref([])
const hovered      = ref({ name: '' })

// D3 internals — not reactive
let svg, gArcs, gLabels, gCenter
let radius = 260          // will be set in onMounted
let fullRoot = null       // d3 hierarchy root (stays stable across zoom)
let currentZoom = null    // node currently zoomed into

// ── Computed ──────────────────────────────────────────────────────────────────
const years = computed(() => appData.value?.years ?? [])

const regionLegend = computed(() =>
  Object.entries(REGION_COLORS).map(([name, color]) => ({ name, color }))
)
const currentScale = computed(() => {
  const s = METRIC_SCALES[colorMode.value]
  return s ? { low: s.low, high: s.high } : {}
})
const gradientCss = computed(() => {
  const s = METRIC_SCALES[colorMode.value]
  if (!s) return ''
  const stops = d3.range(0, 1.01, 0.25).map(t => s.interp(t))
  return `linear-gradient(to right, ${stops.join(',')})`
})

// ── Colour ────────────────────────────────────────────────────────────────────
// When zoomed into a region, tint children by income group for differentiation
const INCOME_TINTS = {
  'High income':          0.0,   // base color (lightest)
  'Upper middle income':  0.18,
  'Lower middle income':  0.34,
  'Low income':           0.50,
  'Not classified':       0.65,
}

function darkenHex(hex, amount) {
  const c = hex.replace('#', '')
  const r = Math.max(0, parseInt(c.slice(0,2),16) * (1 - amount))
  const g = Math.max(0, parseInt(c.slice(2,4),16) * (1 - amount))
  const b = Math.max(0, parseInt(c.slice(4,6),16) * (1 - amount))
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
}

function arcColor(d) {
  if (colorMode.value !== 'region') {
    const s = METRIC_SCALES[colorMode.value]
    const v = d.data[colorMode.value]
    return (s && v != null) ? s.fn(v) : '#374151'
  }

  // Walk up to find the region ancestor
  let regionNode = d
  while (regionNode.depth > 1) regionNode = regionNode.parent
  const baseColor = REGION_COLORS[regionNode.data.name] || '#6b7280'

  // At root view (depth 1 = region, depth 2 = income, depth 3 = country):
  // Use income-based tint to differentiate within a region
  if (d.depth === 1) return baseColor   // region arc: full color

  // Find income group name
  let incomeNode = d
  while (incomeNode.depth > 2 && incomeNode.parent) incomeNode = incomeNode.parent
  const incomeName = incomeNode.depth === 2 ? incomeNode.data.name : ''
  const tint = INCOME_TINTS[incomeName] ?? 0.25

  // Countries get slightly more darkened than their income group
  const extraDark = d.depth >= 3 ? 0.08 : 0
  return darkenHex(baseColor, tint + extraDark)
}

// ── Formatting ────────────────────────────────────────────────────────────────
function fmtGdp(n) {
  if (n == null) return '—'
  if (n >= 1e12) return '$' + (n/1e12).toFixed(2) + 'T'
  if (n >= 1e9)  return '$' + (n/1e9 ).toFixed(1) + 'B'
  return '$' + (n/1e6).toFixed(0) + 'M'
}
function fmtPop(n) {
  if (n == null) return '—'
  if (n >= 1e9) return (n/1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n/1e6).toFixed(1) + 'M'
  if (n >= 1e3) return (n/1e3).toFixed(0) + 'K'
  return String(n)
}

// ── Build root (once per year) ────────────────────────────────────────────────
function buildRoot(treeData) {
  // d3.partition with size [2π, 1] — y values are 0..1 fractions
  const root = d3.hierarchy(treeData)
    .sum(d => d.value || 0)
    .sort((a, b) => b.value - a.value)
  d3.partition().size([2 * Math.PI, 1])(root)
  return root
}

// ── Arc generator factory — takes current zoom node ───────────────────────────
// This is the key to correct zoom: remap x/y domains to full visible space
function makeArcGen(p) {
  // p = zoomed-to node (fullRoot when not zoomed)
  // x: remap p's angle span → [0, 2π]
  // y: remap p's depth → innermost ring; max depth in view → outermost ring
  const xDomain = [p.x0, p.x1]
  const yDomain = [p.y0, 1]

  const xRange  = [0, 2 * Math.PI]
  // Inner hole: if zoomed in, leave a small inner gap; if at root, start from 0
  const yRange  = [p.depth > 0 ? radius * 0.15 : 0, radius]

  const xScale = d3.scaleLinear().domain(xDomain).range(xRange).clamp(true)
  const yScale = d3.scaleLinear().domain(yDomain).range(yRange)

  const arcFn = d3.arc()
    .startAngle (d => xScale(d.x0))
    .endAngle   (d => xScale(d.x1))
    .padAngle   (d => Math.min((xScale(d.x1) - xScale(d.x0)) / 2, 0.005))
    .padRadius  (radius / 2)
    .innerRadius(d => Math.max(0, yScale(d.y0)))
    .outerRadius(d => Math.max(yScale(d.y0), yScale(d.y1) - 1))

  return { arcFn, xScale, yScale }
}

// ── Visibility helpers ────────────────────────────────────────────────────────
function isVisible(d, p) {
  return d.x1 > d.x0 && d.y0 >= p.y0 && d.depth <= p.depth + 3
}
function labelVisible(d, p, xScale) {
  // Require arc to span at least 0.10 radians (~5.7°) to show a label
  return isVisible(d, p) && (xScale(d.x1) - xScale(d.x0)) > 0.10
}

// ── Label helpers ─────────────────────────────────────────────────────────────
function arcDims(d, xScale, yScale) {
  const angleSpan  = xScale(d.x1) - xScale(d.x0)
  const rInner     = yScale(d.y0)
  const rOuter     = yScale(d.y1)
  const rMid       = (rInner + rOuter) / 2
  const ringHeight = rOuter - rInner
  const arcWidth   = angleSpan * rMid
  return { angleSpan, rInner, rOuter, rMid, ringHeight, arcWidth }
}

// Pick the largest font size that fits both ring height and arc width
function labelFontSize(ringHeight, arcWidth, textLen) {
  const byHeight = Math.floor(ringHeight * 0.60)
  const byWidth  = textLen > 0 ? Math.floor(arcWidth / (textLen * 0.60)) : 20
  return Math.min(12, Math.max(7, Math.min(byHeight, byWidth)))
}

// Contrasting text colour against a hex background
function contrastColor(hexColor) {
  if (!hexColor || hexColor === 'none') return '#ffffff'
  const c = hexColor.replace('#', '')
  if (c.length < 6) return '#ffffff'
  const r = parseInt(c.slice(0, 2), 16)
  const g = parseInt(c.slice(2, 4), 16)
  const b = parseInt(c.slice(4, 6), 16)
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  if (lum > 0.55) return '#0f1117'          // dark text on light bg
  if (lum > 0.35) return 'rgba(255,255,255,0.95)'
  return '#ffffff'
}

// ── Main render ───────────────────────────────────────────────────────────────
function render(year, animate = true) {
  if (!appData.value || !svgEl.value) return
  const treeData = appData.value.byYear[year]
  if (!treeData) return

  fullRoot    = buildRoot(treeData)
  currentZoom = fullRoot
  drawArcs(fullRoot, animate)
  breadcrumb.value = [fullRoot]
}

function drawArcs(zoomNode, animate = true) {
  const dur = animate ? 700 : 0
  const tr  = d3.transition().duration(dur).ease(d3.easeCubicInOut)

  const { arcFn, xScale, yScale } = makeArcGen(zoomNode)

  // All nodes except root itself
  const nodes = fullRoot.descendants().filter(d => d.depth > 0)

  // ── Arcs ───────────────────────────────────────────────────────────────────
  const sel = gArcs.selectAll('path.arc-path')
    .data(nodes, d => d.data.name + '|' + (d.data.code || '') + '|' + d.depth)

  // ENTER
  const enter = sel.enter().append('path').attr('class', 'arc-path')
    .attr('fill',         d => arcColor(d))
    .attr('fill-opacity', 0)
    .attr('stroke',       '#0d0f14')
    .attr('stroke-width', 1.5)
    .style('cursor',      d => d.children ? 'pointer' : 'default')
    .on('click',      (_, d) => { if (d.children) zoomTo(d) })
    .on('mousemove',  onArcHover)
    .on('mouseleave', () => { hovered.value = { name: '' } })

  // UPDATE + ENTER
  sel.merge(enter)
    .attr('fill', d => arcColor(d))
    .transition(tr)
    .attr('fill-opacity', d => isVisible(d, zoomNode) ? (d.children ? 0.9 : 0.75) : 0)
    .attrTween('d', function(d) {
      // interpolate from current rendered path to new path
      const prev = this._prev || { x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 }
      const interp = d3.interpolateObject(prev, { x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 })
      this._prev = { x0: d.x0, x1: d.x1, y0: d.y0, y1: d.y1 }
      return t => arcFn(interp(t))
    })

  // EXIT
  sel.exit().transition(tr).attr('fill-opacity', 0).remove()

  // ── Labels ─────────────────────────────────────────────────────────────────
  // Full clear-and-redraw approach — simplest and most correct
  gLabels.selectAll('*').remove()

  // Clean out any leftover arc-path defs from prior renders
  svg.select('defs').selectAll('path[id^="lp-"]').remove()

  // Helper: build an SVG arc path string at radius r from angle a0 to a1
  // reversed=true sweeps the other direction so text reads left-to-right on bottom arcs
  function makeArcPath(a0, a1, r, reversed) {
    const cos = Math.cos, sin = Math.sin, pi2 = Math.PI / 2
    if (!reversed) {
      const sx = cos(a0 - pi2) * r, sy = sin(a0 - pi2) * r
      const ex = cos(a1 - pi2) * r, ey = sin(a1 - pi2) * r
      return `M${sx},${sy} A${r},${r} 0 ${(a1-a0)>Math.PI?1:0},1 ${ex},${ey}`
    } else {
      // Reverse: start from a1 going to a0 (counter-clockwise)
      const sx = cos(a1 - pi2) * r, sy = sin(a1 - pi2) * r
      const ex = cos(a0 - pi2) * r, ey = sin(a0 - pi2) * r
      return `M${sx},${sy} A${r},${r} 0 ${(a1-a0)>Math.PI?1:0},0 ${ex},${ey}`
    }
  }

  function renderCurvedLabel(d, label, fontSize, a0, a1, rMid, bgColor) {
    const midAngle = (a0 + a1) / 2
    const reversed = midAngle > Math.PI   // flip text on bottom half

    const pathId = `lp-${d.depth}-${(d.data.name + (d.data.code||'')).replace(/\W/g,'')}`
    const pathD  = makeArcPath(a0, a1, rMid, reversed)

    svg.select('defs').append('path')
      .attr('id', pathId).attr('d', pathD)

    const lum = (() => {
      const c = bgColor.replace('#','')
      if (c.length < 6) return 0.4
      return (0.299*parseInt(c.slice(0,2),16) + 0.587*parseInt(c.slice(2,4),16) + 0.114*parseInt(c.slice(4,6),16)) / 255
    })()

    const txt = gLabels.append('text')
      .attr('font-size',    fontSize + 'px')
      .attr('font-weight',  d.depth === 1 ? '800' : '700')
      .attr('font-family',  'monospace')
      .attr('fill',         contrastColor(bgColor))
      .attr('stroke',       lum > 0.28 && lum < 0.72 ? 'rgba(0,0,0,0.5)' : 'none')
      .attr('stroke-width', '2.5px')
      .attr('paint-order',  'stroke')
      .attr('pointer-events','none')

    txt.append('textPath')
      .attr('href',              `#${pathId}`)
      .attr('startOffset',       '50%')
      .attr('text-anchor',       'middle')
      .attr('dominant-baseline', 'middle')
      .text(label)
  }

  nodes.forEach(d => {
    if (!labelVisible(d, zoomNode, xScale)) return

    const { ringHeight, arcWidth, rMid } = arcDims(d, xScale, yScale)
    const a0 = xScale(d.x0), a1 = xScale(d.x1)
    const bgColor = arcColor(d)

    if (d.depth <= 2) {
      // ── Region (depth 1) & Income group (depth 2): curved textPath ─────
      // Available space is the ARC LENGTH at rMid — much larger than ringHeight
      const arcLen = (a1 - a0) * rMid
      if (arcLen < 20 || ringHeight < 8) return

      const rawLabel = d.data.name
      // Font capped by ring height (radial dimension) and arc length
      const byRing = Math.floor(ringHeight * 0.55)
      const byArc  = rawLabel.length > 0 ? Math.floor(arcLen / (rawLabel.length * 0.60)) : 20
      const fontSize = Math.min(12, Math.max(7, Math.min(byRing, byArc)))

      // How many chars fit along the arc?
      const maxCh = Math.max(2, Math.floor(arcLen / (fontSize * 0.60)))
      let label = rawLabel
      if (label.length > maxCh) {
        // Try abbreviating: remove vowels from middle words first
        const words = label.split(' ')
        if (words.length > 2 && label.length > maxCh) {
          label = words.map((w, i) => i === 0 || i === words.length-1 ? w : w[0]+'.').join(' ')
        }
        if (label.length > maxCh) label = label.slice(0, maxCh - 1) + '…'
      }
      if (label.length < 2) return

      renderCurvedLabel(d, label, fontSize, a0, a1, rMid, bgColor)

    } else {
      // ── Country (depth 3): short ISO code, straight radial ────────────
      // For countries we use straight radial since the ring is wide but arcs are narrow
      if (ringHeight < 9 || arcWidth < 14) return

      const code     = d.data.code || d.data.name.slice(0, 3).toUpperCase()
      // Font constrained by arcWidth (the narrow chord, since text goes radially)
      const fontSize = Math.min(10, Math.max(7, Math.floor(arcWidth / (3 * 0.65))))
      if (fontSize < 7) return

      const lum = (() => {
        const c = bgColor.replace('#','')
        if (c.length < 6) return 0.4
        return (0.299*parseInt(c.slice(0,2),16) + 0.587*parseInt(c.slice(2,4),16) + 0.114*parseInt(c.slice(4,6),16)) / 255
      })()

      const angle = (a0 + a1) / 2
      const deg   = angle * 180 / Math.PI
      const flip  = deg > 90 && deg < 270

      gLabels.append('text')
        .attr('text-anchor',      'middle')
        .attr('dominant-baseline','middle')
        .attr('font-family',      'monospace')
        .attr('font-size',        fontSize + 'px')
        .attr('font-weight',      '600')
        .attr('fill',             contrastColor(bgColor))
        .attr('stroke',           lum > 0.28 && lum < 0.72 ? 'rgba(0,0,0,0.45)' : 'none')
        .attr('stroke-width',     '2.5px')
        .attr('paint-order',      'stroke')
        .attr('pointer-events',   'none')
        .attr('transform',        `rotate(${deg - 90}) translate(${rMid},0) rotate(${flip ? 180 : 0})`)
        .text(code)
    }
  })

  // ── Centre ─────────────────────────────────────────────────────────────────
  drawCenter(zoomNode)
  currentZoom = zoomNode
}

function drawCenter(node) {
  gCenter.selectAll('*').remove()

  // Inner circle — click to go up
  gCenter.append('circle')
    .attr('r',           radius * 0.22)
    .attr('fill',        '#13151c')
    .attr('stroke',      '#1f2330')
    .attr('stroke-width', 1)
    .style('cursor',     node.parent ? 'pointer' : 'default')
    .on('click', () => { if (node.parent) zoomTo(node.parent) })

  const d         = node.data
  const shortName = d.name.length > 13 ? d.name.split(' ').slice(0, 2).join(' ') : d.name
  const isRoot    = node.depth === 0

  const lines = isRoot
    ? [
        { text: 'WORLD',              dy: -30, size: 11, w: 800, col: '#f0c040' },
        { text: fmtGdp(d.gdp),        dy: -12, size: 13, w: 700, col: '#e2e8f0' },
        { text: 'GDP',                dy:   3, size:  8, w: 400, col: '#64748b' },
        { text: fmtPop(d.population), dy:  17, size: 10, w: 600, col: '#94a3b8' },
        { text: d.lifeExp ? d.lifeExp + ' yrs' : '', dy: 30, size: 8, w: 400, col: '#64748b' },
      ]
    : [
        { text: shortName.toUpperCase(),  dy: -32, size: 10, w: 800, col: '#f0c040' },
        { text: fmtGdp(d.gdp ?? null),   dy: -14, size: 12, w: 700, col: '#e2e8f0' },
        { text: 'GDP',                    dy:   1, size:  8, w: 400, col: '#64748b' },
        { text: fmtPop(d.population),     dy:  15, size:  9, w: 600, col: '#94a3b8' },
        { text: d.lifeExp ? '♥ ' + d.lifeExp + ' yrs' : '', dy: 28, size: 8, w: 400, col: '#64748b' },
        { text: '↑ click to go up',       dy: 44, size:  8, w: 400, col: '#475569' },
      ]

  lines.filter(l => l.text).forEach(l => {
    gCenter.append('text')
      .attr('text-anchor',       'middle')
      .attr('dominant-baseline', 'middle')
      .attr('y',           l.dy)
      .attr('font-size',   l.size + 'px')
      .attr('font-weight', l.w)
      .attr('fill',        l.col)
      .attr('font-family', 'monospace')
      .attr('pointer-events', 'none')
      .text(l.text)
  })
}

// ── Zoom ──────────────────────────────────────────────────────────────────────
function zoomTo(node) {
  drawArcs(node, true)
  const path = []; let n = node
  while (n) { path.unshift(n); n = n.parent }
  breadcrumb.value = path
}

function resetZoom() {
  if (fullRoot) zoomTo(fullRoot)
}

// ── Hover ─────────────────────────────────────────────────────────────────────
function onArcHover(_, d) {
  const dt = d.data
  hovered.value = {
    name:         dt.name,
    gdp:          fmtGdp(dt.gdp ?? (d.value || null)),
    population:   fmtPop(dt.population),
    gdpPerCapita: dt.gdpPerCapita ? '$' + dt.gdpPerCapita.toLocaleString() : '—',
    lifeExp:      dt.lifeExp   ? dt.lifeExp + ' yrs'       : '—',
    fertility:    dt.fertility ? dt.fertility + ' births/w' : '—',
    share:        fullRoot?.value ? (d.value / fullRoot.value * 100).toFixed(1) + '%' : '—',
  }
}

// ── Controls ──────────────────────────────────────────────────────────────────
function setColorMode(mode) {
  colorMode.value = mode
  if (gArcs) gArcs.selectAll('path.arc-path').attr('fill', d => arcColor(d))
}

function onYearChange() {
  fullRoot = null
  render(selectedYear.value, false)
}

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(async () => {
  // Wait for layout so getBoundingClientRect is accurate
  await nextTick()

  const wrap = chartWrap.value.getBoundingClientRect()
  // Use 90% of the smaller dimension, cap at 560px
  const size = Math.min(wrap.width * 0.9, wrap.height || 560, 560)
  radius = size / 2

  svg = d3.select(svgEl.value)
    .attr('width',   size)
    .attr('height',  size)
    .attr('viewBox', [-radius, -radius, size, size].join(' '))

  svg.append('defs').append('clipPath').attr('id', 'sb-clip')
    .append('circle').attr('r', radius)

  gArcs   = svg.append('g').attr('clip-path', 'url(#sb-clip)')
  gLabels = svg.append('g').attr('pointer-events', 'none')
  gCenter = svg.append('g')   // no clip — centre text can overflow slightly

  // Load data
  if (props.data) {
    appData.value = props.data
  } else {
    try {
      const res = await fetch('/data/sunburst.json')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      appData.value = await res.json()
    } catch (e) {
      console.error('SunburstChart: failed to load data', e)
      return
    }
  }

  if (years.value.includes(2020)) selectedYear.value = 2020
  else selectedYear.value = years.value.at(-1)

  render(selectedYear.value, false)
})

onUnmounted(() => { /* nothing to clean up */ })

watch(() => props.data, val => {
  if (val) { appData.value = val; render(selectedYear.value, false) }
}, { immediate: false })
</script>

<style scoped>
.sunburst-container {
  display: flex; flex-direction: column; gap: 14px;
  height: 100%; color: #e2e8f0; font-family: monospace;
}

.sb-controls { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.ctrl-group  { display: flex; align-items: center; gap: 8px; }
.ctrl-label  { font-size: 0.7rem; color: #64748b; white-space: nowrap; }

.sb-select {
  background: #13151c; border: 1px solid #1f2330; color: #e2e8f0;
  padding: 6px 10px; border-radius: 4px; font-family: monospace; font-size: 0.75rem; cursor: pointer;
}

.seg-group { display: flex; border: 1px solid #1f2330; border-radius: 4px; overflow: hidden; }
.seg-group .btn { border: none; border-radius: 0; border-right: 1px solid #1f2330; }
.seg-group .btn:last-child { border-right: none; }

.btn {
  background: #13151c; border: 1px solid #1f2330; color: #e2e8f0;
  padding: 6px 14px; border-radius: 4px; cursor: pointer;
  font-family: monospace; font-size: 0.75rem; letter-spacing: 0.04em; transition: background 0.15s;
}
.btn:hover  { background: #1f2330; }
.btn.active { background: #f0c040; color: #000; border-color: #f0c040; }
.reset-btn  { min-width: 80px; }

.sb-body        { flex: 1; display: flex; gap: 16px; min-height: 0; }
.sb-chart-area  {
  flex: 1; display: flex; align-items: center; justify-content: center;
  position: relative; min-height: 480px;
}
.sb-hint {
  position: absolute; bottom: 4px; left: 50%; transform: translateX(-50%);
  font-size: 0.68rem; color: #475569; white-space: nowrap;
}

/* Hover highlight on arc paths */
:deep(path.arc-path:hover) {
  stroke: rgba(255,255,255,0.6) !important;
  stroke-width: 2.5px !important;
  opacity: 0.9;
}

.sb-sidebar { width: 210px; flex-shrink: 0; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }

.sb-card    { background: #13151c; border: 1px solid #1f2330; border-radius: 6px; padding: 12px; font-size: 0.74rem; }
.card-label { font-size: 0.68rem; color: #64748b; letter-spacing: 0.06em; margin-bottom: 8px; }

.ic-name  { color: #f0c040; font-size: 0.8rem; font-weight: 700; margin-bottom: 6px; min-height: 1.2em; }
.ic-row   { display: flex; justify-content: space-between; gap: 8px; color: #64748b; margin-top: 4px; }
.ic-row span:last-child { color: #e2e8f0; font-weight: 600; }
.ic-empty { color: #374151; }

.breadcrumb { display: flex; flex-wrap: wrap; gap: 2px; align-items: center; }
.bc-sep  { color: #475569; font-size: 0.7rem; }
.bc-item { color: #f0c040; font-size: 0.72rem; cursor: pointer; }
.bc-item:hover { text-decoration: underline; }

.legend-item  { display: flex; align-items: center; gap: 7px; font-size: 0.7rem; color: #64748b; margin-top: 4px; }
.legend-swatch { width: 10px; height: 10px; border-radius: 2px; flex-shrink: 0; }

.gradient-bar    { height: 10px; border-radius: 3px; margin-bottom: 5px; }
.gradient-labels { display: flex; justify-content: space-between; font-size: 0.68rem; color: #64748b; }
</style>
