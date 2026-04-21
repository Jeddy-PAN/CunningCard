<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<template>
  <section class="modal-page-shell">
    <header class="modal-page-shell__header">
      <p class="modal-page-shell__eyebrow">CunningCard</p>
      <h2>{{ title }}</h2>
      <p v-if="subtitle" class="modal-page-shell__subtitle">{{ subtitle }}</p>
    </header>

    <div class="modal-page-shell__body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.modal-page-shell {
  display: grid;
  gap: 24px;
  padding: 24px;
  border: 1px solid rgba(242, 239, 232, 0.12);
  border-radius: 28px;
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.08), transparent 42%),
    rgba(12, 24, 21, 0.96);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.34);
}

.modal-page-shell__header {
  display: grid;
  gap: 8px;
}

.modal-page-shell__eyebrow {
  margin: 0;
  color: #d3b25b;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 0.78rem;
}

.modal-page-shell__header h2 {
  margin: 0;
  font-size: clamp(1.8rem, 4vw, 2.8rem);
}

.modal-page-shell__subtitle {
  margin: 0;
  color: rgba(242, 239, 232, 0.68);
}
</style>
