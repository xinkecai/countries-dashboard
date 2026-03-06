import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    component: () => import('./pages/HomePage.vue'),
    meta: { title: 'Home' },
  },
  {
    path: '/chart1',
    component: () => import('./pages/ChartPage1.vue'),
    meta: { title: 'Population Treemap' },
  },
  {
    path: '/chart2',
    component: () => import('./pages/ChartPage2.vue'),
    meta: { title: 'World Economy Sunburst' },
  },
  {
    path: '/chart3',
    component: () => import('./pages/ChartPage3.vue'),
    meta: { title: 'GDP & Population by Region' },
  },
  {
    path: '/chart4',
    component: () => import('./pages/ChartPage4.vue'),
    meta: { title: 'Country Comparison' },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

// Update page title on navigation
router.afterEach(to => {
  document.title = to.meta.title
    ? `${to.meta.title} · Countries Dashboard`
    : 'Countries Dashboard'
})

export default router