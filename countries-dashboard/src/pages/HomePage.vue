<template>
  <div class="home">

    <!-- ── Hero ── -->
    <section class="hero">
      <div class="hero-bg-dots"></div>

      <div class="hero-left">
        <div class="hero-eyebrow">DSCI 554 · Countries Dashboard</div>
        <h1 class="hero-title">
          <span>World</span>
          <span class="accent">in Numbers</span>
        </h1>
        <p class="hero-sub">
          216 countries · 14 year snapshots · 1960–2023 ·
          GDP, population, life expectancy, fertility
        </p>
        <div class="stat-ticker">
          <div class="ticker-item" v-for="s in heroStats" :key="s.label">
            <span class="ticker-value">{{ s.value }}</span>
            <span class="ticker-label">{{ s.label }}</span>
          </div>
        </div>
      </div>

      <div class="hero-right">
        <svg viewBox="0 0 320 90" class="spark-svg" aria-hidden="true">
          <!-- Area fill -->
          <polygon
            :points="sparkAreaPoints"
            fill="rgba(234,179,8,0.08)"
          />
          <!-- Line -->
          <polyline
            :points="sparkPoints"
            fill="none" stroke="#ca8a04" stroke-width="2.5"
            stroke-linejoin="round" stroke-linecap="round"
          />
          <!-- Endpoint dot -->
          <circle :cx="sparkEndX" :cy="sparkEndY" r="4" fill="#ca8a04" />
        </svg>
        <div class="spark-label">World GDP growth 1960 → 2023 (USD)</div>
      </div>
    </section>

    <!-- ── Chart cards ── -->
    <section class="section">
      <div class="section-eyebrow">VISUALISATIONS</div>
      <div class="chart-grid">
        <RouterLink
          v-for="(card, i) in chartCards" :key="card.route"
          :to="card.route" class="chart-card"
          :style="{ '--accent': card.accent, '--i': i }"
        >
          <div class="card-glow"></div>
          <div class="card-top">
            <span class="card-icon">{{ card.icon }}</span>
            <span class="card-num">{{ String(i + 1).padStart(2, '0') }}</span>
          </div>
          <h3 class="card-title">{{ card.title }}</h3>
          <p class="card-desc">{{ card.desc }}</p>
          <div class="card-footer">
            <div class="card-tags">
              <span v-for="t in card.tags" :key="t" class="tag">{{ t }}</span>
            </div>
            <span class="card-arrow">→</span>
          </div>
        </RouterLink>
      </div>
    </section>

    <!-- ── Data snapshot ── -->
    <section class="section">
      <div class="section-eyebrow">DATA SNAPSHOT · 2023</div>
      <div class="snapshot-grid">
        <div class="region-bars">
          <div v-for="r in regionStats" :key="r.name" class="region-row">
            <div class="region-name">{{ r.short }}</div>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: r.pct + '%', background: r.color }"></div>
            </div>
            <div class="region-nums">
              <span class="region-pct">{{ r.pct }}%</span>
              <span class="region-gdp">{{ r.gdp }}</span>
            </div>
          </div>
          <p class="footnote">GDP share of $105.7T world total · Source: World Bank</p>
        </div>

        <div class="kpi-grid">
          <div class="kpi" v-for="k in kpis" :key="k.label">
            <div class="kpi-value" :style="{ color: k.color }">{{ k.value }}</div>
            <div class="kpi-label">{{ k.label }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ── Tech / pipeline ── -->
    <section class="section section--last">
      <div class="two-col">
        <div>
          <div class="section-eyebrow">TECH STACK</div>
          <div class="tech-list">
            <div class="tech-item" v-for="t in techStack" :key="t.name">
              <span class="tech-dot" :style="{ background: t.color }"></span>
              <span class="tech-name">{{ t.name }}</span>
              <span class="tech-use">{{ t.use }}</span>
            </div>
          </div>
        </div>
        <div>
          <div class="section-eyebrow">DATA PIPELINE</div>
          <div class="pipeline">
            <div class="pipe-step" v-for="(s, i) in pipeline" :key="i">
              <div class="pipe-num">{{ i + 1 }}</div>
              <div>
                <div class="pipe-name">{{ s.name }}</div>
                <div class="pipe-sub">{{ s.sub }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

  </div>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const heroStats = [
  { value: '$105.7T', label: 'World GDP 2023' },
  { value: '8.06B',   label: 'Population'     },
  { value: '216',     label: 'Countries'       },
  { value: '72.3 yrs',label: 'Avg Life Exp.'  },
  { value: '14',      label: 'Year Snapshots'  },
]

const GDP_VALS = [1.3, 1.9, 2.8, 5.7, 10.8, 12.3, 22.7, 30.9, 33.5, 47.5, 66.3, 75.1, 85.2, 105.7]
const W = 300, H = 70, PX = 10, PY = 8

const sparkPoints = computed(() => {
  const min = Math.min(...GDP_VALS), max = Math.max(...GDP_VALS)
  return GDP_VALS.map((v, i) => {
    const x = (i / (GDP_VALS.length - 1)) * W + PX
    const y = (H + PY) - ((v - min) / (max - min)) * H
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})

const sparkAreaPoints = computed(() => {
  const pts = sparkPoints.value
  const lastX = (W + PX).toFixed(1)
  const baseY = (H + PY).toFixed(1)
  return `${PX},${baseY} ${pts} ${lastX},${baseY}`
})

const sparkEndX = computed(() => {
  const min = Math.min(...GDP_VALS), max = Math.max(...GDP_VALS)
  const last = GDP_VALS[GDP_VALS.length - 1]
  return (W + PX).toFixed(1)
})
const sparkEndY = computed(() => {
  const min = Math.min(...GDP_VALS), max = Math.max(...GDP_VALS)
  const last = GDP_VALS[GDP_VALS.length - 1]
  return ((H + PY) - ((last - min) / (max - min)) * H).toFixed(1)
})

const chartCards = [
  {
    route: '/chart1', icon: '▦', accent: '#3b82f6',
    title: 'Population Treemap',
    desc:  'Animated treemap of world population by region and income group, 1960–2023. Toggle grouping and year.',
    tags:  ['Treemap', 'Animation', 'Population'],
  },
  {
    route: '/chart2', icon: '◎', accent: '#8b5cf6',
    title: 'Economy Sunburst',
    desc:  'Zoomable sunburst of world GDP. Drill Region → Income → Country. Switch color by GDP/cap, life exp or fertility.',
    tags:  ['Sunburst', 'Zoomable', 'GDP'],
  },
  {
    route: '/chart3', icon: '▬', accent: '#f59e0b',
    title: 'GDP & Population Bars',
    desc:  'Stacked bar chart, 14 snapshots. Toggle 7 regions vs 25 countries, absolute vs 100% normalised.',
    tags:  ['Stacked Bar', 'Regions', 'Countries'],
  },
  {
    route: '/chart4', icon: '〜', accent: '#0ea5e9',
    title: 'Country Comparison',
    desc:  'Difference chart for any 2 of 216 countries × 5 metrics. Blue = A leads, orange = B leads.',
    tags:  ['Difference Chart', '216 Countries', '5 Metrics'],
  },
]

const regionStats = [
  { short: 'East Asia & Pac.',   gdp: '$30.6T', pct: 29.0, color: '#3b82f6' },
  { short: 'North America',      gdp: '$29.5T', pct: 27.9, color: '#10b981' },
  { short: 'Europe & C. Asia',   gdp: '$27.7T', pct: 26.2, color: '#8b5cf6' },
  { short: 'Latin America',      gdp: '$6.7T',  pct: 6.4,  color: '#f59e0b' },
  { short: 'Middle East & N.A.', gdp: '$4.9T',  pct: 4.6,  color: '#ec4899' },
  { short: 'South Asia',         gdp: '$4.2T',  pct: 4.0,  color: '#ef4444' },
  { short: 'Sub-Saharan Africa', gdp: '$2.1T',  pct: 2.0,  color: '#f97316' },
]

const kpis = [
  { value: '$105.7T', label: 'World GDP',      color: '#1d4ed8' },
  { value: '8.06B',   label: 'Population',     color: '#7c3aed' },
  { value: '+81×',    label: 'GDP growth since 1960', color: '#b45309' },
  { value: '72.3',    label: 'Avg life exp.',  color: '#059669' },
  { value: '2.4',     label: 'Avg fertility',  color: '#dc2626' },
  { value: '216',     label: 'Countries',      color: '#0369a1' },
]

const techStack = [
  { name: 'Vue 3',       color: '#42b883', use: 'Composition API, SFCs, Router' },
  { name: 'D3.js v7',    color: '#f59e0b', use: 'All chart rendering' },
  { name: 'Bootstrap 5', color: '#7952b3', use: 'Navbar, grid, utilities' },
  { name: 'Vite',        color: '#646cff', use: 'Dev server & bundler' },
  { name: 'Node.js',     color: '#3c873a', use: 'Data preparation scripts' },
]

const pipeline = [
  { name: 'Raw CSVs',       sub: 'gdp · population · life_expectancy · fertility · country_metadata' },
  { name: 'prepare-*.mjs',  sub: '5 Node scripts merge & aggregate → public/data/*.json' },
  { name: 'public/data/',   sub: 'treemap · sunburst · stackedbar · difference — 14 snapshots each' },
  { name: 'Vue + D3',       sub: 'Components load JSON via fetch; D3 renders into SVG refs' },
]
</script>

<style scoped>
/* ─── Tokens ─── */
:root {
  --home-bg:      #f8fafc;
  --home-surface: #ffffff;
  --home-border:  #e2e8f0;
  --home-text:    #0f172a;
  --home-muted:   #64748b;
  --home-faint:   #94a3b8;
  --home-accent:  #ca8a04;
}

/* ─── Base ─── */
.home {
  background: #f8fafc;
  color: #0f172a;
  font-family: 'Courier New', Courier, monospace;
  padding-bottom: 72px;
  /* No extra horizontal padding — App.vue's main-content already has padding: 0 24px */
}

/* ─── Shared section spacing ─── */
.section { padding-top: 56px; }
.section--last { padding-top: 48px; }

.section-eyebrow {
  font-size: 0.62rem;
  font-weight: 800;
  letter-spacing: 0.2em;
  color: #94a3b8;
  margin-bottom: 20px;
  text-transform: uppercase;
}

/* ─── Hero ─── */
.hero {
  position: relative;
  padding: 52px 0 44px;
  border-bottom: 1px solid #e2e8f0;
  overflow: hidden;
  display: flex;
  gap: 40px;
  align-items: center;
  flex-wrap: wrap;
}

.hero-bg-dots {
  position: absolute; inset: 0;
  background-image: radial-gradient(#cbd5e1 1px, transparent 1px);
  background-size: 28px 28px;
  opacity: 0.55;
  pointer-events: none;
}

.hero-left {
  position: relative;
  z-index: 1;
  flex: 1 1 300px;
  min-width: 0;
}

.hero-eyebrow {
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  color: #94a3b8;
  margin-bottom: 14px;
}

.hero-title {
  font-size: clamp(2.2rem, 6vw, 4rem);
  font-weight: 900;
  line-height: 1.0;
  letter-spacing: -0.03em;
  margin: 0 0 16px;
  display: flex;
  flex-direction: column;
  color: #0f172a;
}
.accent { color: #ca8a04; }

.hero-sub {
  font-size: 0.8rem;
  color: #64748b;
  margin-bottom: 28px;
  line-height: 1.8;
}

.stat-ticker {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}
.ticker-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 72px;
}
.ticker-value {
  font-size: 1.15rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1;
}
.ticker-label {
  font-size: 0.60rem;
  color: #94a3b8;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

/* Spark chart */
.hero-right {
  flex: 0 1 320px;
  min-width: 200px;
}
.spark-svg {
  width: 100%;
  height: auto;
  display: block;
  filter: drop-shadow(0 2px 8px rgba(202,138,4,0.15));
}
.spark-label {
  font-size: 0.60rem;
  color: #94a3b8;
  text-align: center;
  margin-top: 6px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

/* ─── Chart cards ─── */
.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.chart-card {
  position: relative;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 22px;
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
  animation: cardIn 0.4s ease both;
  animation-delay: calc(var(--i) * 70ms);
}
@keyframes cardIn {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}
.chart-card:hover {
  border-color: var(--accent);
  box-shadow: 0 4px 20px rgba(0,0,0,0.07);
  transform: translateY(-2px);
}
.chart-card:hover .card-glow   { opacity: 1; }
.chart-card:hover .card-arrow  { transform: translateX(3px); color: var(--accent); }

.card-glow {
  position: absolute; top: -40px; right: -40px;
  width: 140px; height: 140px; border-radius: 50%;
  background: radial-gradient(circle, var(--accent) 0%, transparent 68%);
  opacity: 0; transition: opacity 0.3s; pointer-events: none;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.card-icon { font-size: 1.5rem; color: var(--accent); line-height: 1; }
.card-num  { font-size: 0.62rem; color: #cbd5e1; font-weight: 700; letter-spacing: 0.1em; }

.card-title {
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  letter-spacing: -0.01em;
}
.card-desc {
  font-size: 0.73rem;
  color: #64748b;
  line-height: 1.65;
  margin: 0;
  flex: 1;
}

.card-footer {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
}
.card-tags { display: flex; gap: 5px; flex-wrap: wrap; }
.tag {
  font-size: 0.60rem;
  padding: 2px 6px;
  border-radius: 3px;
  background: #f1f5f9;
  color: #64748b;
  border: 1px solid #e2e8f0;
}
.card-arrow {
  font-size: 1rem;
  color: #cbd5e1;
  flex-shrink: 0;
  transition: transform 0.2s, color 0.2s;
  line-height: 1;
}

/* ─── Snapshot ─── */
.snapshot-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
  align-items: start;
}

.region-bars { display: flex; flex-direction: column; gap: 9px; }

.region-row {
  display: grid;
  grid-template-columns: 140px 1fr auto;
  align-items: center;
  gap: 10px;
  font-size: 0.72rem;
}

.region-name {
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.70rem;
}

.bar-track {
  background: #f1f5f9;
  border-radius: 3px;
  height: 18px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}
.bar-fill {
  height: 100%;
  border-radius: 3px;
  min-width: 4px;
  transition: width 0.9s cubic-bezier(.16,1,.3,1);
}

.region-nums {
  display: flex;
  gap: 8px;
  align-items: center;
  white-space: nowrap;
}
.region-pct { color: #94a3b8; font-size: 0.65rem; }
.region-gdp { color: #0f172a; font-weight: 700; font-size: 0.72rem; min-width: 48px; text-align: right; }

.footnote {
  font-size: 0.60rem;
  color: #94a3b8;
  margin-top: 8px;
  letter-spacing: 0.03em;
}

/* KPI tiles */
.kpi-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.kpi {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 14px 16px;
}
.kpi-value {
  font-size: 1.3rem;
  font-weight: 900;
  line-height: 1;
  margin-bottom: 4px;
}
.kpi-label {
  font-size: 0.63rem;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

/* ─── Tech / pipeline ─── */
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
}

.tech-list { display: flex; flex-direction: column; gap: 8px; }
.tech-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.73rem;
  padding: 9px 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 5px;
}
.tech-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.tech-name { font-weight: 700; color: #0f172a; min-width: 80px; }
.tech-use  { color: #64748b; font-size: 0.67rem; }

.pipeline { display: flex; flex-direction: column; }
.pipe-step {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 13px 0;
  border-bottom: 1px solid #e2e8f0;
}
.pipe-step:last-child { border-bottom: none; }
.pipe-num {
  width: 22px; height: 22px;
  background: #fef9c3;
  border: 1px solid #fde68a;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 0.65rem; font-weight: 800;
  color: #92400e;
  flex-shrink: 0;
  margin-top: 1px;
}
.pipe-name { font-size: 0.76rem; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
.pipe-sub  { font-size: 0.64rem; color: #64748b; line-height: 1.5; }

/* ─── Responsive breakpoints ─── */

/* Tablet: ≤ 900px — stack snapshot side by side still but compress */
@media (max-width: 900px) {
  .snapshot-grid { grid-template-columns: 1fr; gap: 28px; }
  .two-col       { grid-template-columns: 1fr; gap: 32px; }
  .kpi-grid      { grid-template-columns: repeat(3, 1fr); }
}

/* Mobile: ≤ 600px */
@media (max-width: 600px) {
  .hero          { padding: 36px 0 32px; gap: 28px; }
  .hero-right    { display: none; }   /* hide spark on small screens */
  .hero-title    { font-size: clamp(2rem, 10vw, 2.8rem); }
  .stat-ticker   { gap: 14px; }
  .ticker-value  { font-size: 1rem; }

  .section       { padding-top: 40px; }
  .chart-grid    { grid-template-columns: 1fr; }

  .region-row {
    grid-template-columns: 110px 1fr auto;
    gap: 7px;
  }
  .region-name   { font-size: 0.65rem; }

  .kpi-grid      { grid-template-columns: 1fr 1fr; }

  .two-col       { gap: 28px; }
}

/* Very small: ≤ 380px */
@media (max-width: 380px) {
  .region-row    { grid-template-columns: 90px 1fr; }
  .region-nums   { display: none; }
  .kpi-grid      { grid-template-columns: 1fr 1fr; }
}
</style>