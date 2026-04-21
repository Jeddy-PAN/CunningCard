<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<template>
  <section class="app-panel">
    <header class="app-panel__header">
      <h2>{{ title }}</h2>
      <p v-if="subtitle">{{ subtitle }}</p>
    </header>

    <div class="app-panel__content">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.app-panel {
  display: grid;
  gap: 16px;
  padding: 20px;
  border: 1px solid rgba(242, 239, 232, 0.1);
  border-radius: 24px;
  background: rgba(12, 25, 22, 0.78);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.24);
}

.app-panel__header {
  display: grid;
  gap: 6px;
}

.app-panel__header h2 {
  margin: 0;
  font-size: 1.15rem;
}

.app-panel__header p {
  margin: 0;
  color: rgba(242, 239, 232, 0.66);
}
</style>
