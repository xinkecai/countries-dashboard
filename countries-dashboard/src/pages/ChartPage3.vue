<template>
  <div class="page">
    <div class="page-header">
      <h2 class="page-title">GDP & Population by Region</h2>
      <p class="page-sub">
        Stacked bar chart · <strong>14 year snapshots</strong> ·
        Switch between absolute and 100% normalised view ·
        Hover bars for details
      </p>
    </div>
    <StackedBarChart :data="chartData" />
    <div v-if="loadError" class="error-msg">⚠️ {{ loadError }}</div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import StackedBarChart from '../components/StackBarChart.vue'

const chartData = ref(null)
const loadError = ref(null)

onMounted(async () => {
  try {
    const res = await fetch('/data/stackedbar.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    chartData.value = await res.json()
  } catch (e) {
    loadError.value = `Could not load stackedbar.json: ${e.message}`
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
.error-msg {
  color: #ef4444; font-size: 0.85rem; padding: 12px;
  background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); border-radius: 6px;
}
</style>