<template>
  <div class="page">
    <div class="page-header">
      <h2 class="page-title">World Economy Sunburst</h2>
      <p class="page-sub">
        Zoomable sunburst · <strong>Region → Income Group → Country</strong> ·
        Arc size = GDP · Click to drill down
      </p>
    </div>
    <!-- Data loaded in parent and passed via :data prop (Pattern A) -->
    <SunburstChart :data="sunburstData" />
    <div v-if="loadError" class="error-msg">⚠️ {{ loadError }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import SunburstChart from '../components/SunburstChart.vue'

const sunburstData = ref(null)
const loadError    = ref(null)

// Pattern A: parent loads data in onMounted, passes via :data prop
onMounted(async () => {
  try {
    const res = await fetch('/data/sunburst.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    sunburstData.value = await res.json()
  } catch (e) {
    loadError.value = `Could not load sunburst.json: ${e.message}`
  }
})
</script>

<style scoped>
.page {
  display: flex; flex-direction: column; gap: 16px;
  height: calc(100vh - 80px); padding: 8px 0;
}
.page-title { font-size: 1.4rem; font-weight: 700; color: #e8eaf0; margin: 0; }
.page-sub   { font-size: 0.85rem; color: #6b7280; margin: 4px 0 0; }
.page-sub strong { color: #94a3b8; }
.error-msg  {
  color: #ef4444; font-size: 0.85rem; padding: 12px;
  background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); border-radius: 6px;
}
</style>
