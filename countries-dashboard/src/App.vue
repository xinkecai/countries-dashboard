<template>
  <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
    <div class="container">
      <span class="navbar-brand">Countries Dashboard</span>
      <div class="navbar-nav">
        <RouterLink class="nav-link" to="/">Home</RouterLink>
        <RouterLink class="nav-link" to="/chart1">Trade Flows</RouterLink>
        <RouterLink class="nav-link" to="/chart2">GDP Over Time</RouterLink>
        <RouterLink class="nav-link" to="/chart3">Population</RouterLink>
        
      </div>
    </div>
  </nav>
  <div class="container mt-4">
    <RouterView />
  </div>
</template>