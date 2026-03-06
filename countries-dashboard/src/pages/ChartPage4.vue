<template>
  <div class="page">
    <div class="page-header">
      <h2 class="page-title">Country Comparison</h2>
      <p class="page-sub">
        Difference chart · Search any two of <strong>216 countries</strong> ·
        <span class="legend-a">■ Country A leads</span> &nbsp;
        <span class="legend-b">■ Country B leads</span> ·
        Hover to inspect values year by year
      </p>
    </div>
    <DifferenceChart :data="chartData" />
    <div v-if="loadError" class="error-msg">⚠️ {{ loadError }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import DifferenceChart from '../components/DifferenceChart.vue'

const chartData = ref(null)
const loadError = ref(null)

onMounted(async () => {
  try {
    const res = await fetch('/data/difference.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    chartData.value = await res.json()
  } catch (e) {
    loadError.value = `Could not load difference.json: ${e.message}`
  }
})
</script>

<style scoped>
.page {
  display: flex; flex-direction: column; gap: 14px;
  height: calc(100vh - 80px); padding: 8px 0;
}
.page-title { font-size: 1.4rem; font-weight: 700; color: #e8eaf0; margin: 0; }
.page-sub   { font-size: 0.85rem; color: #6b7280; margin: 4px 0 0; }
.page-sub strong { color: #94a3b8; }
.legend-a { color: #38bdf8; font-weight: 600; }
.legend-b { color: #f97316; font-weight: 600; }
.error-msg {
  color: #ef4444; font-size: 0.85rem; padding: 12px;
  background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); border-radius: 6px;
}
</style>
