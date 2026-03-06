<template>
  <!-- ── Navbar ─────────────────────────────────────────────────────────── -->
  <nav class="navbar">
    <div class="nav-inner">

      <!-- Brand -->
      <RouterLink to="/" class="brand">
        <span class="brand-icon">◈</span>
        <span class="brand-text">Countries<span class="brand-accent">Dashboard</span></span>
      </RouterLink>

      <!-- Desktop links -->
      <div class="nav-links">
        <RouterLink
          v-for="link in navLinks" :key="link.to"
          :to="link.to"
          class="nav-link"
          :class="{ 'nav-link--home': link.to === '/' }"
          active-class="nav-link--active"
          exact-active-class="nav-link--active"
        >
          <span class="link-num" v-if="link.num">{{ link.num }}</span>
          {{ link.label }}
        </RouterLink>
      </div>

      <!-- Mobile hamburger -->
      <button class="hamburger" @click="menuOpen = !menuOpen" :class="{ open: menuOpen }">
        <span></span><span></span><span></span>
      </button>
    </div>

    <!-- Mobile drawer -->
    <div class="mobile-menu" :class="{ open: menuOpen }">
      <RouterLink
        v-for="link in navLinks" :key="link.to"
        :to="link.to"
        class="mobile-link"
        active-class="mobile-link--active"
        exact-active-class="mobile-link--active"
        @click="menuOpen = false"
      >
        <span class="link-num" v-if="link.num">{{ link.num }}</span>
        {{ link.label }}
      </RouterLink>
    </div>
  </nav>

  <!-- ── Page content ───────────────────────────────────────────────────── -->
  <main class="main-content">
    <RouterView v-slot="{ Component }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'

const menuOpen = ref(false)

const navLinks = [
  { to: '/',       label: 'Home',         num: null },
  { to: '/chart1', label: 'Population',   num: '01' },
  { to: '/chart2', label: 'GDP Sunburst', num: '02' },
  { to: '/chart3', label: 'GDP & Pop Bars', num: '03' },
  { to: '/chart4', label: 'Compare',      num: '04' },
]
</script>

<style>
/* ── Global reset / base ── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  height: 100%;
  background: #0d0f14;
  color: #e2e8f0;
  font-family: 'Courier New', Courier, monospace;
  -webkit-font-smoothing: antialiased;
}

#app { min-height: 100vh; display: flex; flex-direction: column; }

/* ── Scrollbar ── */
::-webkit-scrollbar       { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: #0d0f14; }
::-webkit-scrollbar-thumb { background: #1f2330; border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: #334155; }
</style>

<style scoped>
/* ── Navbar ── */
.navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(10, 11, 16, 0.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid #1a1e2a;
}

.nav-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 24px;
  height: 56px;
  display: flex;
  align-items: center;
  gap: 32px;
}

/* Brand */
.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  text-decoration: none;
  flex-shrink: 0;
}
.brand-icon {
  font-size: 1.2rem;
  color: #f0c040;
  line-height: 1;
}
.brand-text {
  font-size: 0.88rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #e2e8f0;
}
.brand-accent { color: #f0c040; }

/* Desktop nav links */
.nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
}

.nav-link {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 4px;
  text-decoration: none;
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: #64748b;
  border: 1px solid transparent;
  transition: color 0.15s, background 0.15s, border-color 0.15s;
  white-space: nowrap;
}
.nav-link:hover {
  color: #e2e8f0;
  background: #13151c;
  border-color: #1f2330;
}
.nav-link--active {
  color: #f0c040 !important;
  background: rgba(240, 192, 64, 0.08) !important;
  border-color: rgba(240, 192, 64, 0.25) !important;
}
.nav-link--home {
  margin-right: 8px;
}

.link-num {
  font-size: 0.60rem;
  color: #334155;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.nav-link--active .link-num { color: rgba(240,192,64,0.5); }

/* ── Hamburger (mobile) ── */
.hamburger {
  display: none;
  flex-direction: column;
  gap: 5px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  margin-left: auto;
}
.hamburger span {
  display: block;
  width: 22px; height: 2px;
  background: #64748b;
  border-radius: 2px;
  transition: transform 0.2s, opacity 0.2s;
}
.hamburger.open span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
.hamburger.open span:nth-child(2) { opacity: 0; }
.hamburger.open span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

/* ── Mobile menu ── */
.mobile-menu {
  display: none;
  flex-direction: column;
  padding: 8px 24px 16px;
  border-top: 1px solid #1a1e2a;
  gap: 2px;
}
.mobile-menu.open { display: flex; }

.mobile-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 4px;
  text-decoration: none;
  font-size: 0.82rem;
  font-weight: 600;
  color: #64748b;
  transition: color 0.15s, background 0.15s;
}
.mobile-link:hover      { color: #e2e8f0; background: #13151c; }
.mobile-link--active    { color: #f0c040; background: rgba(240,192,64,0.08); }

/* ── Responsive ── */
@media (max-width: 700px) {
  .nav-links   { display: none; }
  .hamburger   { display: flex; }
}

/* ── Main content ── */
.main-content {
  flex: 1;
  max-width: 1280px;
  width: 100%;
  margin: 0 auto;
  padding: 0 24px;
}

/* ── Page transition ── */
.fade-enter-active,
.fade-leave-active { transition: opacity 0.18s ease; }
.fade-enter-from,
.fade-leave-to     { opacity: 0; }
</style>