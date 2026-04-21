<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    iconSrc: string;
    tone?: "primary" | "secondary" | "ghost";
    disabled?: boolean;
    active?: boolean;
  }>(),
  {
    tone: "secondary",
    disabled: false,
    active: false,
  },
);

defineEmits<{
  click: [];
}>();
</script>

<template>
  <button
    class="game-action-button"
    :class="[
      `game-action-button--${tone}`,
      { 'game-action-button--active': active },
    ]"
    :disabled="disabled"
    type="button"
    @click="$emit('click')"
  >
    <img :src="iconSrc" alt="" class="game-action-button__icon" />
    <span>{{ label }}</span>
  </button>
</template>

<style scoped>
.game-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 16px;
  border-radius: 16px;
  border: 1px solid transparent;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    background-color 160ms ease;
}

.game-action-button:hover {
  transform: translateY(-1px);
}

.game-action-button:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  transform: none;
}

.game-action-button__icon {
  width: 18px;
  height: 18px;
  object-fit: contain;
}

.game-action-button--primary {
  color: #111714;
  background: #d3b25b;
}

.game-action-button--secondary {
  color: #f2efe8;
  background: rgba(15, 29, 25, 0.92);
  border-color: rgba(242, 239, 232, 0.12);
}

.game-action-button--ghost {
  color: #f2efe8;
  background: rgba(7, 17, 15, 0.72);
  border-color: rgba(211, 178, 91, 0.28);
}

.game-action-button--active {
  border-color: rgba(211, 178, 91, 0.58);
  box-shadow: 0 0 0 3px rgba(211, 178, 91, 0.14);
}
</style>
