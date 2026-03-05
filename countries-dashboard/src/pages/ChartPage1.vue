<template>
  <div class="page">
    <div class="page-header">
      <h2 class="page-title">Population Over Time</h2>
      <p class="page-sub">
        Explore how world population has grown from 1960 to 2023, grouped by region or income level.
      </p>

      <!-- Toggle between the two data-loading patterns for demonstration -->
      <div class="pattern-toggle">
        <span class="pattern-label">Data pattern:</span>
        <button class="btn" :class="{ active: pattern === 'props' }" @click="pattern = 'props'">
          Props (parent loads)
        </button>
        <button class="btn" :class="{ active: pattern === 'self' }" @click="pattern = 'self'">
          Self-load (onMounted)
        </button>
      </div>
    </div>

    <!-- Pattern A: parent loads data, passes via :data prop -->
    <TreemapChart
      v-if="pattern === 'props'"
      :data="treemapData"
    />

    <!-- Pattern B: component fetches its own data internally -->
    <TreemapChart
      v-else
    />

    <div v-if="loadError" class="error-msg">
      ⚠️ {{ loadError }}
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import TreemapChart from '../components/TreemapChart.vue'

const treemapData = ref(null)
const loadError   = ref(null)
const pattern     = ref('self')   // start with self-load to show Pattern B

// Pattern A: parent loads data in onMounted, then passes it via props
onMounted(async () => {
  try {
    const res = await fetch('/data/treemap_population.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    treemapData.value = await res.json()
  } catch (e) {
    loadError.value = `Could not load treemap data: ${e.message}. Make sure public/data/treemap_population.json exists.`
  }
})
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: calc(100vh - 80px);   /* fill below navbar */
  padding: 8px 0;
}

.page-header { display: flex; flex-direction: column; gap: 6px; }

.page-title {
  font-size: 1.4rem;
  font-weight: 700;
  color: #e8eaf0;
  margin: 0;
}
.page-sub {
  font-size: 0.85rem;
  color: #6b7280;
  margin: 0;
}

.pattern-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.pattern-label {
  font-size: 0.75rem;
  color: #6b7280;
  font-family: monospace;
}

.btn {
  background: #13151a;
  border: 1px solid #1e2128;
  color: #e8eaf0;
  padding: 5px 14px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.75rem;
  font-family: monospace;
  transition: background 0.15s;
}
.btn:hover  { background: #1e2128; }
.btn.active { background: #f0c040; color: #000; border-color: #f0c040; }

.error-msg {
  color: #ef4444;
  font-size: 0.85rem;
  padding: 12px;
  background: rgba(239,68,68,0.1);
  border: 1px solid rgba(239,68,68,0.3);
  border-radius: 6px;
}
</style>
