import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ChartPage1 from './pages/ChartPage1.vue'
import ChartPage2 from './pages/ChartPage2.vue'
import ChartPage3 from './pages/ChartPage3.vue'

const routes = [
  { path: '/', component: Home },
  { path: '/chart1', component: ChartPage1 },
  { path: '/chart2', component: ChartPage2 },
  { path: '/chart3', component: ChartPage3 },
]

export default createRouter({
  history: createWebHashHistory(),
  routes
})