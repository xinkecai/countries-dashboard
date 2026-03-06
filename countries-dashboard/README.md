# Countries Dashboard

> **DSCI 554 — Interactive Data Visualization**  
> A full-stack interactive dashboard exploring world economic and demographic data across 216 countries, 7 regions, and 14 year snapshots from 1960 to 2023.

---

## Table of Contents

1. [Overview](#overview)
2. [Live Features](#live-features)
3. [Project Structure](#project-structure)
4. [Tech Stack](#tech-stack)
5. [Data Pipeline](#data-pipeline)
6. [Charts](#charts)
   - [Chart 1 — Population Treemap](#chart-1--population-treemap)
   - [Chart 2 — World Economy Sunburst](#chart-2--world-economy-sunburst)
   - [Chart 3 — GDP & Population Stacked Bars](#chart-3--gdp--population-stacked-bars)
   - [Chart 4 — Country Comparison (Difference Chart)](#chart-4--country-comparison-difference-chart)
7. [Getting Started](#getting-started)
8. [Data Sources](#data-sources)
9. [Design Decisions](#design-decisions)

---

## Overview

The Countries Dashboard visualises six decades of World Bank data through four linked D3.js charts, built as a Vue 3 single-page application. Each chart answers a different question about world development:

| # | Chart | Question |
|---|-------|----------|
| 1 | Population Treemap | How does world population distribute by region and income group? |
| 2 | Economy Sunburst | Which regions, income groups and countries drive world GDP? |
| 3 | Stacked Bar Chart | How has each region's (or country's) share of GDP / population grown over time? |
| 4 | Difference Chart | How do any two countries compare across five economic and social metrics? |

The dashboard covers **216 countries**, **7 world regions**, **4 income groups**, and **5 metrics** — GDP, GDP per capita, population, life expectancy, and fertility rate — sampled at 14 points: 1960, 1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, and 2023.

---

## Live Features

- **Animated transitions** — all charts animate when switching years, metrics or groupings (D3 transitions, 500–700 ms)
- **Responsive layout** — homepage collapses gracefully from 4-column grid → 2-column → 1-column at 900 px / 600 px / 380 px breakpoints; sparkline hides on mobile
- **Hover tooltips** — every chart shows a rich floating tooltip with the hovered value plus contextual extras (GDP per capita, life expectancy, region)
- **Legend interaction** — hovering a legend item fades all other series so you can trace one region or country across time
- **Country search** — Chart 4's pickers search all 216 countries by name or ISO-3 code with live filtering
- **Smooth page transitions** — Vue Router fade transition between pages (180 ms)
- **Sticky frosted-glass navbar** — active route highlighted in amber, responsive hamburger menu on mobile

---

## Project Structure

```
countries-dashboard/
│
├── index.html                  # Vite entry point
├── vite.config.js              # Vite config; publicDir → ../dashboard/public
├── package.json
│
├── src/
│   ├── main.js                 # createApp → use(router) → mount('#app')
│   ├── router.js               # Hash-history router, 5 routes, title updates
│   ├── App.vue                 # Sticky navbar + <RouterView> with fade transition
│   │
│   ├── pages/
│   │   ├── HomePage.vue        # Landing page: hero, chart cards, data snapshot, tech stack
│   │   ├── ChartPage1.vue      # Population Treemap page wrapper
│   │   ├── ChartPage2.vue      # World Economy Sunburst page wrapper
│   │   ├── ChartPage3.vue      # GDP & Population Stacked Bar page wrapper
│   │   └── ChartPage4.vue      # Country Comparison Difference Chart page wrapper
│   │
│   └── components/
│       ├── TreemapChart.vue    # 619 lines — D3 treemap with year slider + grouping toggle
│       ├── SunburstChart.vue   # 659 lines — D3 zoomable sunburst, 4 colour modes
│       ├── StackedBarChart.vue # 450 lines — D3 stacked bar, region/country toggle
│       └── DifferenceChart.vue # 659 lines — D3 difference chart, searchable country pickers
│
└── (served from ../dashboard/public/)
    └── data/
        ├── treemap_population.json   # 655 KB — byContinent + byIncome, 14 years
        ├── sunburst.json             # 523 KB — hierarchical GDP: Region→Income→Country
        ├── stackedbar.json            # 74 KB  — 14 rows × 7 regions × 25 countries
        ├── difference.json           # 322 KB — 216 countries × 14 years × 5 metrics
        └── scatter_all_years.json    # 586 KB — 3,016 rows, source of truth
```

### Data preparation scripts (run once before `npm run dev`)

```
dashboard/scripts/
├── prepare-data.mjs          # Builds scatter_all_years.json from raw CSVs
├── prepare-sunburst.mjs      # Builds sunburst.json
├── prepare-stackedbar.mjs    # Builds stackedbar.json (regions + major countries)
└── prepare-difference.mjs    # Builds difference.json (all 216 countries)
```

Raw CSV inputs live in `dashboard/scripts/`:

```
gdp.csv · population.csv · life_expectancy.csv · fertility_rate.csv · country_metadata.csv
```

---

## Tech Stack

| Technology | Version | Role |
|-----------|---------|------|
| **Vue 3** | ^3.4 | UI framework — Composition API, `<script setup>`, SFCs |
| **Vue Router 4** | ^4.3 | Hash-history SPA routing, lazy-loaded pages |
| **D3.js** | ^7.9 | All chart rendering — layouts, scales, axes, transitions |
| **Bootstrap** | ^5.3 | Navbar utilities; chart pages use custom monospace styling |
| **Vite** | ^5.2 | Dev server, HMR, production bundler |
| **Node.js** | ≥18 | Data preparation scripts (ES modules, `fs`, `path`) |

---

## Data Pipeline

Each chart's JSON is built by a standalone Node script from the shared `scatter_all_years.json` master file.

```
Raw CSVs (5 files)
        │
        ▼
  prepare-data.mjs
        │  Merges gdp + population + life_expectancy + fertility + metadata
        │  Outputs one row per (country × year): 216 countries × 14 years = 3,016 rows
        ▼
scatter_all_years.json   ← source of truth for all downstream scripts
        │
        ├──► prepare-sunburst.mjs    →  sunburst.json
        │       Hierarchical: World → Region (7) → Income (4) → Country (207)
        │       14 year snapshots, GDP as arc size
        │
        ├──► prepare-stackedbar.mjs  →  stackedbar.json
        │       Per-region aggregates (7 regions × 14 years)
        │       Per-country rows for 25 major economies
        │       Includes gdpShare, popShare, gdpPerCapita, lifeExp per cell
        │
        └──► prepare-difference.mjs  →  difference.json
                All 216 countries × 14 years × 5 metrics
                Country names patched for 5 codes stored incorrectly in source
                Sorted by 2020 GDP descending
```

To regenerate all JSON after changing a CSV:

```bash
cd dashboard
node scripts/prepare-data.mjs
node scripts/prepare-sunburst.mjs
node scripts/prepare-stackedbar.mjs
node scripts/prepare-difference.mjs
```

---

## Charts

### Chart 1 — Population Treemap

**Route:** `/chart1`  
**Component:** `TreemapChart.vue` (619 lines)  
**Data:** `treemap_population.json` (655 KB)

A D3 treemap where rectangle area encodes population. The user can step through all 14 year snapshots and toggle between two groupings:

- **By Continent** — 7 top-level regions subdivided into countries. Each region has a consistent color carried across all charts.
- **By Income Group** — 4 income groups (High / Upper Middle / Lower Middle / Low) subdivided into countries.

**Interactions:**
- Year slider animates through 1960–2023 with D3 transitions
- Grouping toggle switches between region and income hierarchies
- Hover tooltip shows country name, population, region, income group, and year-on-year change
- Labels use adaptive font sizing: long names abbreviate or hide when the rectangle is too small

**D3 patterns demonstrated:**
- `d3.treemap()` with `d3.hierarchy()`
- `d3.treemapSquarify` tiling strategy
- Enter/update/exit with smooth `transition()` on rect positions
- `d3.scaleOrdinal` color scheme

---

### Chart 2 — World Economy Sunburst

**Route:** `/chart2`  
**Component:** `SunburstChart.vue` (659 lines)  
**Data:** `sunburst.json` (523 KB)

A three-level zoomable sunburst where arc angle encodes GDP. The hierarchy is:

```
World
└── Region (7)             — ring 1
    └── Income Group (4)   — ring 2
        └── Country (207)  — ring 3
```

Clicking any arc zooms into that node, re-partitioning the visible space. Breadcrumb navigation shows the current drill-down path and allows jumping back to any ancestor.

**Colour modes** (toggled via control bar):
| Mode | Encoding |
|------|----------|
| Region | Each region has a fixed hue; income groups use tinted shades; countries use darker tints |
| GDP per capita | Sequential `YlGnBu` scale |
| Life Expectancy | Diverging `RdYlGn` scale |
| Fertility Rate | Sequential `RdPu` scale |

**Label rendering:**
- Depth 1 (regions) and Depth 2 (income groups): SVG `<textPath>` curves text along the arc
- Depth 3 (countries): straight radial label, ISO-3 code only, hidden if arc angle < 0.10 rad
- All labels use WCAG-compliant contrast: luminance-adaptive black or white fill

**D3 patterns demonstrated:**
- `d3.partition()` with `d3.hierarchy()`
- `d3.arc()` for both shapes and `<textPath>` curves
- Zoom via domain re-interpolation (`d3.interpolate` on xDomain/yDomain)
- Custom `darkenHex()` for income-group tinting

---

### Chart 3 — GDP & Population Stacked Bars

**Route:** `/chart3`  
**Component:** `StackedBarChart.vue` (450 lines)  
**Data:** `stackedbar.json` (74 KB)

A stacked bar chart with 14 year groups on the X-axis. Each bar is subdivided by the active grouping.

**Controls:**

| Control | Options | Effect |
|---------|---------|--------|
| **Group By** | Continent / Countries | Switches between 7 regions or 25 major economies as stack keys |
| **Metric** | GDP / Population | Changes Y-axis units and bar heights |
| **View** | Absolute / 100% | 100% normalises all bars to equal height, showing share shifts |
| **Sort** | Year / Value | Sorts bars chronologically or by descending total value |

**Country colour scheme:** In Countries mode, each country's color is a tinted shade of its parent region's color — all European countries are purple-family, all East Asian countries are blue-family, creating visual grouping without a separate legend category.

**D3 patterns demonstrated:**
- `d3.stack()` with `d3.stackOrderNone`
- `d3.scaleBand()` for grouped X-axis
- Enter/update/exit on nested selections (series → rect)
- In-bar ISO-3 labels sized by bar height

---

### Chart 4 — Country Comparison (Difference Chart)

**Route:** `/chart4`  
**Component:** `DifferenceChart.vue` (659 lines)  
**Data:** `difference.json` (322 KB)

A difference chart comparing any two countries across five metrics over time, inspired by the [Observable D3 Difference Chart](https://observablehq.com/@d3/difference-chart/2).

**The key visual:** Two lines are drawn for the selected pair. The gap between them is filled with two overlapping colored areas clipped to their respective halves using SVG `<clipPath>` elements:

- **Blue fill** — periods where Country A leads
- **Orange fill** — periods where Country B leads

This produces precise fills at every crossing point without approximation.

**Metrics:**

| Key | Label | Unit |
|-----|-------|------|
| `gdpPerCapita` | GDP / capita | USD |
| `gdp` | Total GDP | USD |
| `population` | Population | people |
| `lifeExp` | Life Expectancy | years |
| `fertility` | Fertility Rate | births/woman |

**Country pickers:** Searchable dropdowns over all 216 countries, filtered live by name or ISO-3 code. Results show code, full name, and region abbreviation. A ⇄ swap button reverses A and B.

**Stats bar:** Below the chart, four summary cards show:
1. Country A's latest value + % change since first year
2. Country B's latest value + % change since first year
3. The signed A − B difference and ratio
4. Number of crossovers (times the lead changed)

**Crosshair:** A vertical rule snaps to the nearest year point on hover, showing a highlighted dot on each line and a tooltip with both raw values and the signed difference.

**D3 patterns demonstrated:**
- `d3.area()` with `d3.curveMonotoneX` for smooth fills
- Two `<clipPath>` elements (one clipping to above the A line, one to above the B line)
- `d3.scalePoint()` for discrete year X-axis
- `d3.pointer()` for crosshair mouse tracking

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### Installation

```bash
# 1. Clone or unzip the project
cd countries-dashboard

# 2. Install dependencies
npm install

# 3. (Optional) Regenerate data JSON from raw CSVs
#    Skip this step — pre-built JSON files are already in dashboard/public/data/
cd ../dashboard
node scripts/prepare-data.mjs
node scripts/prepare-sunburst.mjs
node scripts/prepare-stackedbar.mjs
node scripts/prepare-difference.mjs
cd ../countries-dashboard

# 4. Start the development server
npm run dev
# → http://localhost:5173
```

### Production build

```bash
npm run build     # outputs to dist/
npm run preview   # serve the built dist/ locally
```

### How the data files are served

`vite.config.js` sets `publicDir: '../dashboard/public'`. This means Vite serves everything in `dashboard/public/` at the root URL — so `fetch('/data/stackedbar.json')` resolves to `dashboard/public/data/stackedbar.json` with no copying required.

---

## Data Sources

All data originates from the **World Bank Open Data** portal, packaged as course datasets for DSCI 554.

| File | Indicator | World Bank Series |
|------|-----------|------------------|
| `gdp.csv` | GDP (current USD) | `NY.GDP.MKTP.CD` |
| `population.csv` | Total population | `SP.POP.TOTL` |
| `life_expectancy.csv` | Life expectancy at birth | `SP.DYN.LE00.IN` |
| `fertility_rate.csv` | Fertility rate (births/woman) | `SP.DYN.TFRT.IN` |
| `country_metadata.csv` | Region & income group classification | World Bank country taxonomy |

**Coverage:** 216 countries/territories, sampled at 5-year intervals: 1960, 1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, and 2023. Not all countries report data for all years and all metrics; null values are excluded per-chart.

**Known data quality note:** Five countries (`CHN`, `EGY`, `MMR`, `ZWE`, `AFG`) had their ISO-3 code stored as the name field in the source CSVs. These are patched to their correct full names in `prepare-difference.mjs` via a `NAME_FIX` lookup table.

---

## Design Decisions

### Consistent color scheme across all charts

Seven region colors are defined once and reused in every chart:

| Region | Color |
|--------|-------|
| East Asia & Pacific | `#3b82f6` (blue) |
| Europe & Central Asia | `#8b5cf6` (violet) |
| Latin America & Caribbean | `#f59e0b` (amber) |
| Middle East & North Africa | `#ec4899` (pink) |
| North America | `#10b981` (emerald) |
| South Asia | `#ef4444` (red) |
| Sub-Saharan Africa | `#f97316` (orange) |

### Two data-loading patterns

Vue components in this project demonstrate both common patterns for fetching data:

- **Pattern A (parent loads):** The page component (`ChartPage*.vue`) fetches data in `onMounted`, stores it in a `ref`, and passes it to the chart via `:data` prop. Used in Charts 2, 3 and 4.
- **Pattern B (self-load):** The chart component fetches its own data internally in `onMounted` when no `:data` prop is provided. Used in Chart 1.

Both patterns are fully supported by all components.

### Vue Composition API throughout

All components use `<script setup>` with the Composition API. Reactive state uses `ref()` and `computed()`. D3 rendering is triggered by `watch(computedData, () => draw())` — Vue manages reactivity, D3 handles all DOM rendering within `<svg>` refs.

### Hash-history router

`createWebHashHistory()` is used so the app works without a server-side catch-all route. All URLs take the form `/#/chart1`, `/#/chart2`, etc., which work correctly when opening `index.html` directly from disk or on any static file server.

### Homepage light theme vs chart dark theme

The homepage uses a light `#f8fafc` background appropriate for a landing/overview page. All four chart pages use a dark `#0d0f14` background which improves contrast for the colored D3 elements and reduces eye strain during extended data exploration. The navbar uses `backdrop-filter: blur(12px)` with a semi-transparent background so it works cleanly on both themes.
