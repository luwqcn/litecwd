<template>
  <div class="app-root">
    <router-view />
  </div>
</template>

<script setup lang="ts">
// 主题已在 main.ts 挂载前同步初始化，这里无需再次处理
</script>

<style>
html,
body,
#app,
.app-root {
  height: 100%;
}

body {
  margin: 0;
  font-family: var(--admin-font-sans);
  background-color: var(--bg-body);
  color: var(--text-primary);
}
</style>
