<template>
  <div class="treemap-container">

    <!-- Controls -->
    <div class="tm-controls">
      <div class="seg-group">
        <button
          class="btn"
          :class="{ active: groupMode === 'continent' }"
          @click="setGroup('continent')"
        >By Region</button>
        <button
          class="btn"
          :class="{ active: groupMode === 'income' }"
          @click="setGroup('income')"
        >By Income</button>
      </div>

      <button class="btn play-btn" @click="togglePlay">
        {{ playing ? '⏹ STOP' : '▶ PLAY' }}
      </button>

      <div class="slider-wrap">
        <span class="slider-label">SPEED</span>
        <input type="range" min="400" max="2000" step="100" :value="speed"
               @input="setSpeed(+$event.target.value)" />
      </div>

      <div class="slider-wrap">
        <span class="slider-label">YEAR</span>
        <input type="range" min="0" :max="years.length - 1" step="1" :value="frameIdx"
               @input="goToFrame(+$event.target.value)" />
      </div>
    </div>

    <!-- Year display + chart -->
    <div class="tm-body">
      <div class="year-badge">{{ currentYear }}</div>
      <div class="svg-wrap" ref="svgWrap">
        <svg ref="svgEl"></svg>
      </div>
    </div>

    <!-- Legend with group totals -->
    <div class="tm-legend">
      <div
        v-for="item in legendItems"
        :key="item.name"
        class="legend-item"
      >
        <div class="legend-swatch" :style="{ background: item.color }"></div>
        <span class="legend-name">{{ item.name }}</span>
        <span class="legend-total">{{ item.total }}</span>
      </div>
    </div>

    <!-- Tooltip -->
    <div
      class="tm-tooltip"
      :class="{ show: tooltip.visible }"
      :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
    >
      <!-- Group header tooltip -->
      <template v-if="tooltip.isGroup">
        <b class="tt-group-title">{{ tooltip.name }}</b>
        <div class="tt-divider"></div>
        <div class="tt-row"><span>Total population</span><span>{{ tooltip.population }}</span></div>
        <div class="tt-row"><span>World share</span><span>{{ tooltip.share }}</span></div>
        <div class="tt-row"><span>Countries</span><span>{{ tooltip.countryCount }}</span></div>
      </template>
      <!-- Country tooltip -->
      <template v-else>
        <b>{{ tooltip.name }}</b>
        <div class="tt-row"><span>Population</span><span>{{ tooltip.population }}</span></div>
        <div class="tt-row"><span>World share</span><span>{{ tooltip.share }}</span></div>
        <div class="tt-row"><span>Region</span><span>{{ tooltip.region }}</span></div>
        <div class="tt-row"><span>Income</span><span>{{ tooltip.income }}</span></div>
        <template v-if="tooltip.groupName">
          <div class="tt-divider"></div>
          <div class="tt-group-ctx">{{ tooltip.groupName }}</div>
          <div class="tt-row"><span>Group total</span><span>{{ tooltip.groupTotal }}</span></div>
          <div class="tt-row"><span>Group share</span><span>{{ tooltip.groupShare }}</span></div>
        </template>
      </template>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import * as d3 from 'd3'

// ── Props ─────────────────────────────────────────────────────────────────────
// Pattern A: data loaded externally and passed in via props
// Pattern B (fallback): data loaded inside this component in onMounted
const props = defineProps({
  data: {
    type: Object,
    default: null   // if null, component fetches its own data
  }
})

// ── Refs ──────────────────────────────────────────────────────────────────────
const svgWrap  = ref(null)
const svgEl    = ref(null)
const appData  = ref(null)

const groupMode  = ref('continent')
const frameIdx   = ref(0)
const playing    = ref(false)
const speed      = ref(900)
const legendItems = ref([])
const tooltip    = ref({ visible: false, x: 0, y: 0, name: '', population: '', region: '', income: '', share: '' })

let timer      = null
let prevLeaves = new Map()

// ── Computed ──────────────────────────────────────────────────────────────────
const years = computed(() => appData.value?.years ?? [])
const currentYear = computed(() => years.value[frameIdx.value] ?? '—')

// ── Color maps ────────────────────────────────────────────────────────────────
const REGION_COLORS = {
  'East Asia & Pacific':        '#3b82f6',
  'Europe & Central Asia':      '#8b5cf6',
  'Latin America & Caribbean':  '#f59e0b',
  'Middle East & North Africa': '#ec4899',
  'North America':              '#10b981',
  'South Asia':                 '#ef4444',
  'Sub-Saharan Africa':         '#f97316'
}
const INCOME_COLORS = {
  'High income':         '#22d3ee',
  'Upper middle income': '#a78bfa',
  'Lower middle income': '#fb923c',
  'Low income':          '#f87171',
  'Not classified':      '#6b7280'
}

function groupColor(name) {
  return groupMode.value === 'continent'
    ? (REGION_COLORS[name] || '#6b7280')
    : (INCOME_COLORS[name] || '#6b7280')
}

function fmt(n) {
  if (!n) return '—'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K'
  return String(n)
}

// ── Text helpers ──────────────────────────────────────────────────────────────
// Pick font size that fits within a cell width, capped at maxSize
function fitFontSize(text, maxWidth, maxSize = 13, minSize = 7) {
  // Approximate: monospace char ~0.6× font size wide
  const size = Math.floor(maxWidth / (text.length * 0.62))
  return Math.min(maxSize, Math.max(minSize, size))
}

// Darken a hex color by `amount` (0–1) for text-shadow / overlay contrast
function darken(hex, amount = 0.35) {
  const n = parseInt(hex.replace('#',''), 16)
  const r = Math.max(0, ((n >> 16) & 0xff) * (1 - amount))
  const g = Math.max(0, ((n >>  8) & 0xff) * (1 - amount))
  const b = Math.max(0, ( n        & 0xff) * (1 - amount))
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
}

// ── D3 render ─────────────────────────────────────────────────────────────────
function render(yearKey, animate = true) {
  if (!appData.value || !svgEl.value) return

  const groupData = groupMode.value === 'continent'
    ? appData.value.byContinent[yearKey]
    : appData.value.byIncome[yearKey]
  if (!groupData) return

  const wrap   = svgWrap.value.getBoundingClientRect()
  const width  = Math.max(wrap.width,  400)
  const height = Math.max(wrap.height, 420)

  const svg = d3.select(svgEl.value)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width',  width)
    .attr('height', height)

  const root = d3.hierarchy(groupData)
    .sum(d => d.value || 0)
    .sort((a, b) => b.value - a.value)

  d3.treemap()
    .size([width, height])
    .paddingOuter(4).paddingTop(26).paddingInner(2)
    .round(true)(root)

  const leaves = root.leaves()
  const groups = root.descendants().filter(d => d.depth === 1)
  const t = d3.transition().duration(animate ? 650 : 0).ease(d3.easeCubicInOut)

  // ── Country cells ──────────────────────────────────────────────────────────
  const sel = svg.selectAll('.cell')
    .data(leaves, d => d.data.code || d.data.name)

  const enter = sel.enter().append('g').attr('class', 'cell')
    .attr('transform', d => {
      const p = prevLeaves.get(d.data.code)
      return p ? `translate(${p.x0},${p.y0})` : `translate(${d.x0},${d.y0})`
    })

  enter.append('rect')
    .attr('width',  d => { const p = prevLeaves.get(d.data.code); return p ? p.x1-p.x0 : d.x1-d.x0 })
    .attr('height', d => { const p = prevLeaves.get(d.data.code); return p ? p.y1-p.y0 : d.y1-d.y0 })
    .attr('rx', 3)
    .attr('fill',    d => groupColor(d.parent.data.name))
    .attr('opacity', 0.8)

  // Name label — large, vivid, contrast-safe
  enter.append('text').attr('class', 'name-label')
    .attr('pointer-events', 'none')
    .attr('fill', '#ffffff')
    .attr('font-family', 'monospace')
    .attr('font-weight', '700')
    .attr('letter-spacing', '0.01em')

  // Population value label below name
  enter.append('text').attr('class', 'val-label')
    .attr('pointer-events', 'none')
    .attr('fill', 'rgba(255,255,255,0.75)')
    .attr('font-family', 'monospace')
    .attr('font-weight', '400')

  // Tooltip on country cells
  enter.on('mousemove', (event, d) => {
    tooltip.value = {
      visible: true,
      x: event.clientX + 14,
      y: event.clientY - 10,
      name:       d.data.name,
      population: fmt(d.data.value),
      region:     d.data.region || '—',
      income:     d.data.income || '—',
      share:      (d.value / root.value * 100).toFixed(1) + '%',
      // group info for country tooltip
      groupName:  d.parent.data.name,
      groupTotal: fmt(d.parent.value),
      groupShare: (d.parent.value / root.value * 100).toFixed(1) + '%',
      isGroup: false
    }
  }).on('mouseleave', () => { tooltip.value.visible = false })

  const merged = enter.merge(sel)

  merged.transition(t)
    .attr('transform', d => `translate(${d.x0},${d.y0})`)

  merged.select('rect').transition(t)
    .attr('width',  d => Math.max(0, d.x1 - d.x0))
    .attr('height', d => Math.max(0, d.y1 - d.y0))
    .attr('fill',   d => groupColor(d.parent.data.name))

  // Name label: size scales with cell, vertically centered
  merged.select('.name-label').each(function(d) {
    const w = d.x1 - d.x0
    const h = d.y1 - d.y0
    const el = d3.select(this)

    if (w < 28 || h < 16) {
      el.text('')
      return
    }

    const label    = w < 55 ? d.data.code : d.data.name
    const hasVal   = w >= 48 && h >= 34
    const fontSize = fitFontSize(label, w - 10, 14, 8)
    const yPos     = hasVal ? h * 0.38 : h * 0.5

    el.text(label)
      .attr('x', 6)
      .attr('y', yPos)
      .attr('font-size', fontSize + 'px')
      .attr('dominant-baseline', 'middle')
      // Drop shadow for contrast against any cell color
      .attr('filter', `drop-shadow(0 1px 2px ${darken(groupColor(d.parent.data.name), 0.6)})`)
  })

  // Value label: shown when cell is tall enough
  merged.select('.val-label').each(function(d) {
    const w = d.x1 - d.x0
    const h = d.y1 - d.y0
    const el = d3.select(this)

    if (w < 48 || h < 34) { el.text(''); return }

    const nameLabel = w < 55 ? d.data.code : d.data.name
    const nameFontSize = fitFontSize(nameLabel, w - 10, 14, 8)
    const valFontSize  = Math.max(7, nameFontSize - 2)

    el.text(fmt(d.data.value))
      .attr('x', 6)
      .attr('y', h * 0.38 + nameFontSize * 0.6 + valFontSize + 1)
      .attr('font-size', valFontSize + 'px')
  })

  sel.exit().transition(t).attr('opacity', 0).remove()

  // ── Group header bars (depth=1) ────────────────────────────────────────────
  svg.selectAll('.group-header').remove()

  groups.forEach(g => {
    const gw = g.x1 - g.x0
    if (gw < 40) return

    const color = groupColor(g.data.name)
    const groupTotal = g.value
    const groupShare = (g.value / root.value * 100).toFixed(1) + '%'

    // Background bar for header area
    svg.append('rect').attr('class', 'group-header')
      .attr('x', g.x0).attr('y', g.y0)
      .attr('width', gw).attr('height', 24)
      .attr('fill', darken(color, 0.55))
      .attr('rx', 3)
      .style('cursor', 'default')
      // Tooltip on group header shows aggregate
      .on('mousemove', (event) => {
        tooltip.value = {
          visible: true,
          x: event.clientX + 14,
          y: event.clientY - 10,
          name:       g.data.name,
          population: fmt(groupTotal),
          region:     groupMode.value === 'continent' ? g.data.name : '—',
          income:     groupMode.value === 'income'    ? g.data.name : '—',
          share:      groupShare,
          groupName:  '',
          groupTotal: '',
          groupShare: '',
          isGroup: true,
          countryCount: g.children?.length ?? 0
        }
      })
      .on('mouseleave', () => { tooltip.value.visible = false })

    // Group name
    const maxNameWidth = gw - (gw > 160 ? 80 : 10)
    const nameFontSize = fitFontSize(g.data.name, maxNameWidth, 11, 8)

    svg.append('text').attr('class', 'group-header')
      .attr('x', g.x0 + 6).attr('y', g.y0 + 13)
      .attr('fill', color)
      .attr('font-size', nameFontSize + 'px')
      .attr('font-weight', '700')
      .attr('font-family', 'monospace')
      .attr('dominant-baseline', 'middle')
      .attr('pointer-events', 'none')
      .text(g.data.name.toUpperCase())

    // Aggregate total — right-aligned in header, shown if enough width
    if (gw > 120) {
      const totalStr  = fmt(groupTotal)
      const totalSize = Math.min(10, nameFontSize)
      svg.append('text').attr('class', 'group-header')
        .attr('x', g.x1 - 6).attr('y', g.y0 + 13)
        .attr('text-anchor', 'end')
        .attr('fill', 'rgba(255,255,255,0.7)')
        .attr('font-size', totalSize + 'px')
        .attr('font-family', 'monospace')
        .attr('dominant-baseline', 'middle')
        .attr('pointer-events', 'none')
        .text(`${totalStr} · ${groupShare}`)
    }
  })

  prevLeaves = new Map(leaves.map(d => [d.data.code, { x0:d.x0, x1:d.x1, y0:d.y0, y1:d.y1 }]))

  // Update legend (reactive)
  legendItems.value = groupData.children.map(g => ({
    name:  g.name,
    color: groupColor(g.name),
    total: fmt(g.children.reduce((s, c) => s + (c.value || 0), 0))
  }))
}

// ── Playback ──────────────────────────────────────────────────────────────────
function step() {
  frameIdx.value = (frameIdx.value + 1) % years.value.length
  render(years.value[frameIdx.value])
  if (frameIdx.value === years.value.length - 1) stopPlay()
}

function startPlay() {
  if (frameIdx.value >= years.value.length - 1) frameIdx.value = 0
  playing.value = true
  timer = setInterval(step, speed.value)
}

function stopPlay() {
  playing.value = false
  clearInterval(timer)
}

function togglePlay() {
  playing.value ? stopPlay() : startPlay()
}

function goToFrame(idx) {
  stopPlay()
  frameIdx.value = idx
  render(years.value[idx])
}

function setSpeed(ms) {
  speed.value = ms
  if (playing.value) { clearInterval(timer); timer = setInterval(step, ms) }
}

function setGroup(mode) {
  groupMode.value = mode
  prevLeaves.clear()
  render(years.value[frameIdx.value], false)
}

// ── Watch for prop data or re-render on groupMode change ──────────────────────
watch(() => props.data, val => {
  if (val) { appData.value = val; render(years.value[0], false) }
})

watch(groupMode, () => {
  if (appData.value) render(years.value[frameIdx.value], false)
})

// ── Lifecycle ─────────────────────────────────────────────────────────────────
onMounted(async () => {
  // If parent passed data via props, use it; otherwise load ourselves (Pattern A)
  if (props.data) {
    appData.value = props.data
  } else {
    // Pattern B: component loads its own data
    try {
      const res  = await fetch('/data/treemap_population.json')
      appData.value = await res.json()
    } catch (e) {
      console.error('TreemapChart: failed to load data', e)
      return
    }
  }
  render(years.value[0], false)

  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  stopPlay()
  window.removeEventListener('resize', onResize)
})

function onResize() {
  if (appData.value) render(years.value[frameIdx.value], false)
}
</script>

<style scoped>
.treemap-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  position: relative;
}

.tm-controls {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.seg-group {
  display: flex;
  border: 1px solid #1e2128;
  border-radius: 4px;
  overflow: hidden;
}
.seg-group .btn {
  border: none;
  border-radius: 0;
  border-right: 1px solid #1e2128;
}
.seg-group .btn:last-child { border-right: none; }

.btn {
  background: #13151a;
  border: 1px solid #1e2128;
  color: #e8eaf0;
  padding: 7px 18px;
  border-radius: 4px;
  cursor: pointer;
  font-family: 'Courier New', monospace;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  transition: background 0.15s;
}
.btn:hover  { background: #1e2128; }
.btn.active { background: #f0c040; color: #000; border-color: #f0c040; }

.play-btn { min-width: 90px; }

.slider-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 160px;
}
.slider-label { font-size: 0.72rem; color: #6b7280; white-space: nowrap; font-family: monospace; }

input[type=range] {
  -webkit-appearance: none; appearance: none;
  flex: 1; height: 3px;
  background: #1e2128; border-radius: 2px; outline: none; cursor: pointer;
}
input[type=range]::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none;
  width: 13px; height: 13px; border-radius: 50%;
  background: #f0c040; cursor: pointer;
}

.tm-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.year-badge {
  font-size: 2.4rem;
  font-weight: 800;
  color: #f0c040;
  line-height: 1;
  margin-bottom: 6px;
  font-family: monospace;
}

.svg-wrap {
  flex: 1;
  min-height: 420px;
}
.svg-wrap svg { width: 100%; height: 100%; display: block; }

/* D3-rendered cell rects — not scoped since D3 appends them */
:deep(.cell rect)       { stroke: #0b0c0f; stroke-width: 2px; }
:deep(.cell rect:hover) { opacity: 0.8 !important; cursor: pointer; }

.tm-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.72rem;
  color: #6b7280;
  font-family: monospace;
}
.legend-swatch {
  width: 11px; height: 11px;
  border-radius: 2px; flex-shrink: 0;
}

.tm-tooltip {
  position: fixed;
  background: rgba(10,11,15,0.97);
  border: 1px solid #2a2d38;
  border-radius: 6px;
  padding: 10px 14px;
  font-size: 0.78rem;
  font-family: monospace;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s;
  z-index: 1000;
  min-width: 200px;
  max-width: 240px;
  color: #e8eaf0;
}
.tm-tooltip.show { opacity: 1; }
.tm-tooltip b    { color: #f0c040; display: block; margin-bottom: 5px; font-size: 0.85rem; }
.tt-group-title  { color: #f0c040; display: block; margin-bottom: 5px; font-size: 0.85rem; font-weight: 700; }
.tt-divider      { border: none; border-top: 1px solid #2a2d38; margin: 6px 0; }
.tt-group-ctx    { font-size: 0.7rem; color: #6b7280; margin-bottom: 3px; text-transform: uppercase; letter-spacing: 0.05em; }
.tt-row {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  color: #6b7280;
  margin-top: 3px;
}
.tt-row span:last-child { color: #e8eaf0; }

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.72rem;
  color: #6b7280;
  font-family: monospace;
}
.legend-name  { color: #9ca3af; }
.legend-total { color: #e8eaf0; font-weight: 600; margin-left: 2px; }
.legend-swatch {
  width: 11px; height: 11px;
  border-radius: 2px; flex-shrink: 0;
}
</style>
