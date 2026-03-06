<template>
  <div class="home">

    <!-- ── Hero ───────────────────────────────────────────────────────────── -->
    <section class="hero">
      <div class="hero-grid-bg"></div>
      <div class="hero-content">
        <div class="hero-eyebrow">DSCI 554 · Countries Dashboard</div>
        <h1 class="hero-title">
          <span class="title-line">World</span>
          <span class="title-line accent">in Numbers</span>
        </h1>
        <p class="hero-sub">
          216 countries · 14 year snapshots · 1960 → 2023 ·
          GDP, population, life expectancy, fertility
        </p>

        <!-- Live stat ticker -->
        <div class="stat-ticker">
          <div class="ticker-item" v-for="s in heroStats" :key="s.label">
            <span class="ticker-value">{{ s.value }}</span>
            <span class="ticker-label">{{ s.label }}</span>
          </div>
        </div>
      </div>

      <!-- Mini animated bar spark using canvas-free SVG -->
      <div class="hero-spark">
        <svg viewBox="0 0 320 80" preserveAspectRatio="none" class="spark-svg">
          <polyline
            :points="sparkPoints"
            fill="none" stroke="#f0c040" stroke-width="2"
            stroke-linejoin="round" stroke-linecap="round"
            opacity="0.7"
          />
          <polyline
            :points="sparkPoints"
            fill="none" stroke="rgba(240,192,64,0.15)" stroke-width="12"
            stroke-linejoin="round" stroke-linecap="round"
          />
        </svg>
        <div class="spark-label">World GDP 1960 → 2023</div>
      </div>
    </section>

    <!-- ── Chart cards ────────────────────────────────────────────────────── -->
    <section class="charts-section">
      <div class="section-label">VISUALISATIONS</div>
      <div class="chart-grid">
        <RouterLink
          v-for="(card, i) in chartCards"
          :key="card.route"
          :to="card.route"
          class="chart-card"
          :style="{ '--accent': card.accent, '--i': i }"
        >
          <div class="card-glow"></div>
          <div class="card-icon">{{ card.icon }}</div>
          <div class="card-body">
            <div class="card-num">{{ String(i + 1).padStart(2, '0') }}</div>
            <h3 class="card-title">{{ card.title }}</h3>
            <p class="card-desc">{{ card.desc }}</p>
            <div class="card-tags">
              <span v-for="t in card.tags" :key="t" class="tag">{{ t }}</span>
            </div>
          </div>
          <div class="card-arrow">→</div>
        </RouterLink>
      </div>
    </section>

    <!-- ── Data overview ──────────────────────────────────────────────────── -->
    <section class="data-section">
      <div class="section-label">DATA SNAPSHOT · 2023</div>

      <div class="region-bars">
        <div
          v-for="r in regionStats"
          :key="r.name"
          class="region-row"
        >
          <div class="region-name">{{ r.short }}</div>
          <div class="region-bar-wrap">
            <div
              class="region-bar"
              :style="{ width: r.pct + '%', background: r.color }"
            ></div>
            <span class="region-pct">{{ r.pct }}%</span>
          </div>
          <div class="region-gdp">{{ r.gdp }}</div>
        </div>
      </div>

      <div class="data-footnote">
        GDP share of world total ($105.7T) · Source: World Bank via course datasets
      </div>
    </section>

    <!-- ── About / tech ──────────────────────────────────────────────────── -->
    <section class="about-section">
      <div class="about-grid">
        <div class="about-block">
          <div class="section-label">TECH STACK</div>
          <div class="tech-list">
            <div class="tech-item" v-for="t in techStack" :key="t.name">
              <span class="tech-dot" :style="{ background: t.color }"></span>
              <span class="tech-name">{{ t.name }}</span>
              <span class="tech-use">{{ t.use }}</span>
            </div>
          </div>
        </div>
        <div class="about-block">
          <div class="section-label">DATA PIPELINE</div>
          <div class="pipeline">
            <div class="pipe-step" v-for="(s, i) in pipeline" :key="i">
              <div class="pipe-num">{{ i + 1 }}</div>
              <div class="pipe-text">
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

// ── Hero stats ───────────────────────────────────────────────────────────────
const heroStats = [
  { value: '$105.7T', label: 'World GDP 2023' },
  { value: '8.06B',   label: 'World Population' },
  { value: '216',     label: 'Countries' },
  { value: '72.3',    label: 'Avg Life Exp.' },
  { value: '14',      label: 'Year Snapshots' },
]

// Spark line: world GDP growth 1960–2023
const GDP_VALS = [1.3, 1.9, 2.8, 5.7, 10.8, 12.3, 22.7, 30.9, 33.5, 47.5, 66.3, 75.1, 85.2, 105.7]
const sparkPoints = computed(() => {
  const min = Math.min(...GDP_VALS), max = Math.max(...GDP_VALS)
  return GDP_VALS.map((v, i) => {
    const x = (i / (GDP_VALS.length - 1)) * 300 + 10
    const y = 72 - ((v - min) / (max - min)) * 64
    return `${x},${y}`
  }).join(' ')
})

// ── Chart cards ───────────────────────────────────────────────────────────────
const chartCards = [
  {
    route:  '/chart1',
    icon:   '▦',
    accent: '#3b82f6',
    title:  'Population Treemap',
    desc:   'Animated treemap showing how world population distributes across regions and income groups from 1960 to 2023. Toggle between region and income grouping.',
    tags:   ['Treemap', 'Animation', 'Population'],
  },
  {
    route:  '/chart2',
    icon:   '◎',
    accent: '#8b5cf6',
    title:  'Economy Sunburst',
    desc:   'Zoomable sunburst of world GDP. Drill from Region → Income Group → Country. Switch colour mode between region, GDP/cap, life expectancy and fertility.',
    tags:   ['Sunburst', 'Zoomable', 'GDP'],
  },
  {
    route:  '/chart3',
    icon:   '▬',
    accent: '#f59e0b',
    title:  'GDP & Population Bars',
    desc:   'Stacked bar chart across 14 year snapshots. Toggle between 7 world regions or 25 major countries. Switch absolute vs 100% normalised view.',
    tags:   ['Stacked Bar', 'Countries', 'Regions'],
  },
  {
    route:  '/chart4',
    icon:   '〜',
    accent: '#38bdf8',
    title:  'Country Comparison',
    desc:   'Difference chart for any two of 216 countries across 5 metrics. Blue fill = Country A leads, orange = Country B leads. Hover to read exact values.',
    tags:   ['Difference Chart', '216 Countries', '5 Metrics'],
  },
]

// ── Region stats bar ─────────────────────────────────────────────────────────
const regionStats = [
  { name: 'North America',              short: 'North America',     gdp: '$29.5T', pct: 27.9, color: '#10b981' },
  { name: 'East Asia & Pacific',        short: 'East Asia & Pac.',  gdp: '$30.6T', pct: 29.0, color: '#3b82f6' },
  { name: 'Europe & Central Asia',      short: 'Europe & C. Asia',  gdp: '$27.7T', pct: 26.2, color: '#8b5cf6' },
  { name: 'Latin America & Caribbean',  short: 'Latin America',     gdp: '$6.7T',  pct: 6.4,  color: '#f59e0b' },
  { name: 'Middle East & North Africa', short: 'Middle East & N.A.',gdp: '$4.9T',  pct: 4.6,  color: '#ec4899' },
  { name: 'South Asia',                 short: 'South Asia',        gdp: '$4.2T',  pct: 4.0,  color: '#ef4444' },
  { name: 'Sub-Saharan Africa',         short: 'Sub-Saharan Africa',gdp: '$2.1T',  pct: 2.0,  color: '#f97316' },
]

// ── Tech stack ────────────────────────────────────────────────────────────────
const techStack = [
  { name: 'Vue 3',       color: '#42b883', use: 'Composition API, SFCs, Router' },
  { name: 'D3.js v7',    color: '#f0c040', use: 'All chart rendering' },
  { name: 'Bootstrap 5', color: '#7952b3', use: 'Navbar, grid, utilities' },
  { name: 'Vite',        color: '#646cff', use: 'Dev server, bundler' },
  { name: 'Node.js',     color: '#3c873a', use: 'Data preparation scripts' },
]

// ── Data pipeline ─────────────────────────────────────────────────────────────
const pipeline = [
  { name: 'Raw CSVs',         sub: 'gdp.csv · population.csv · life_expectancy.csv · fertility_rate.csv · country_metadata.csv' },
  { name: 'prepare-*.mjs',    sub: '5 Node scripts merge, aggregate and output JSON to public/data/' },
  { name: 'public/data/',     sub: 'treemap · sunburst · stackedbar · difference · scatter — 14 snapshots each' },
  { name: 'Vue components',   sub: 'Each chart self-loads or receives data via props; D3 renders into SVG refs' },
]
</script>

<style scoped>
/* ── Base ── */
.home {
  min-height: calc(100vh - 60px);
  background: #0d0f14;
  color: #e2e8f0;
  font-family: 'Courier New', monospace;
  padding-bottom: 60px;
}

.section-label {
  font-size: 0.64rem;
  letter-spacing: 0.18em;
  color: #334155;
  margin-bottom: 16px;
  font-weight: 700;
}

/* ── Hero ── */
.hero {
  position: relative;
  padding: 56px 0 48px;
  border-bottom: 1px solid #1a1e2a;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 32px;
  flex-wrap: wrap;
}

.hero-grid-bg {
  position: absolute; inset: 0;
  background-image:
    linear-gradient(#1a2035 1px, transparent 1px),
    linear-gradient(90deg, #1a2035 1px, transparent 1px);
  background-size: 40px 40px;
  opacity: 0.4;
  pointer-events: none;
}

.hero-content { position: relative; z-index: 1; flex: 1; min-width: 280px; }

.hero-eyebrow {
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  color: #475569;
  margin-bottom: 12px;
}

.hero-title {
  font-size: clamp(2.4rem, 5vw, 4rem);
  font-weight: 900;
  line-height: 1.0;
  letter-spacing: -0.03em;
  margin: 0 0 16px;
  display: flex;
  flex-direction: column;
}
.title-line { color: #e2e8f0; }
.accent     { color: #f0c040; }

.hero-sub {
  font-size: 0.8rem;
  color: #475569;
  margin-bottom: 28px;
  line-height: 1.7;
}

/* Stat ticker */
.stat-ticker {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}
.ticker-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ticker-value {
  font-size: 1.3rem;
  font-weight: 800;
  color: #e2e8f0;
  line-height: 1;
}
.ticker-label {
  font-size: 0.62rem;
  color: #475569;
  letter-spacing: 0.08em;
}

/* Hero spark */
.hero-spark {
  position: relative;
  width: 320px;
  flex-shrink: 0;
  align-self: center;
}
.spark-svg {
  width: 100%;
  height: 80px;
  display: block;
}
.spark-label {
  font-size: 0.62rem;
  color: #334155;
  text-align: center;
  margin-top: 6px;
  letter-spacing: 0.08em;
}

/* ── Chart cards ── */
.charts-section {
  padding: 48px 0 0;
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.chart-card {
  position: relative;
  background: #13151c;
  border: 1px solid #1a1e2a;
  border-radius: 8px;
  padding: 24px;
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
  transition: border-color 0.2s, transform 0.2s;
  cursor: pointer;
  /* Stagger entrance */
  animation: cardIn 0.4s ease both;
  animation-delay: calc(var(--i) * 80ms);
}
@keyframes cardIn {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}

.chart-card:hover {
  border-color: var(--accent);
  transform: translateY(-2px);
}
.chart-card:hover .card-glow { opacity: 1; }
.chart-card:hover .card-arrow { transform: translateX(4px); color: var(--accent); }

.card-glow {
  position: absolute;
  top: -40px; right: -40px;
  width: 160px; height: 160px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--accent) 0%, transparent 70%);
  opacity: 0;
  transition: opacity 0.3s;
  pointer-events: none;
}

.card-icon {
  font-size: 1.6rem;
  color: var(--accent);
  line-height: 1;
}

.card-body { flex: 1; }

.card-num {
  font-size: 0.64rem;
  color: #334155;
  letter-spacing: 0.12em;
  margin-bottom: 6px;
}

.card-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #e2e8f0;
  margin: 0 0 8px;
  letter-spacing: -0.01em;
}

.card-desc {
  font-size: 0.74rem;
  color: #64748b;
  line-height: 1.6;
  margin: 0 0 12px;
}

.card-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.tag {
  font-size: 0.62rem;
  padding: 2px 7px;
  border-radius: 3px;
  background: #1a1e2a;
  color: #475569;
  border: 1px solid #1f2330;
}

.card-arrow {
  font-size: 1.1rem;
  color: #334155;
  align-self: flex-end;
  transition: transform 0.2s, color 0.2s;
  line-height: 1;
}

/* ── Data section ── */
.data-section {
  padding: 48px 0 0;
}

.region-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 680px;
}

.region-row {
  display: grid;
  grid-template-columns: 148px 1fr 72px;
  align-items: center;
  gap: 12px;
  font-size: 0.72rem;
}

.region-name {
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.region-bar-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #13151c;
  border-radius: 2px;
  overflow: hidden;
  height: 20px;
  border: 1px solid #1a1e2a;
}

.region-bar {
  height: 100%;
  border-radius: 2px;
  transition: width 0.8s ease;
  min-width: 4px;
}

.region-pct {
  font-size: 0.65rem;
  color: #475569;
  white-space: nowrap;
  padding-right: 6px;
}

.region-gdp {
  color: #94a3b8;
  font-weight: 700;
  text-align: right;
}

.data-footnote {
  font-size: 0.62rem;
  color: #334155;
  margin-top: 16px;
  letter-spacing: 0.04em;
}

/* ── About / tech ── */
.about-section { padding: 48px 0 0; }

.about-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
}
@media (max-width: 640px) {
  .about-grid { grid-template-columns: 1fr; }
  .hero-spark  { display: none; }
}

.about-block { display: flex; flex-direction: column; gap: 12px; }

.tech-list { display: flex; flex-direction: column; gap: 8px; }
.tech-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.74rem;
  padding: 8px 12px;
  background: #13151c;
  border: 1px solid #1a1e2a;
  border-radius: 4px;
}
.tech-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.tech-name { font-weight: 700; color: #e2e8f0; min-width: 90px; }
.tech-use  { color: #475569; font-size: 0.68rem; }

.pipeline { display: flex; flex-direction: column; gap: 0; }
.pipe-step {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 12px 0;
  border-bottom: 1px solid #1a1e2a;
  position: relative;
}
.pipe-step:last-child { border-bottom: none; }
.pipe-num {
  width: 22px; height: 22px;
  background: #1a1e2a;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 0.65rem; font-weight: 800;
  color: #f0c040;
  flex-shrink: 0;
  margin-top: 1px;
}
.pipe-name { font-size: 0.78rem; font-weight: 700; color: #e2e8f0; margin-bottom: 3px; }
.pipe-sub  { font-size: 0.65rem; color: #475569; line-height: 1.5; }
</style>