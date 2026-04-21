<script setup lang="ts">
type ButtonTone = "primary" | "secondary" | "ghost";
type ButtonSize = "medium" | "large";

withDefaults(
  defineProps<{
    label: string;
    tone?: ButtonTone;
    size?: ButtonSize;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
  }>(),
  {
    tone: "primary",
    size: "medium",
    type: "button",
    disabled: false,
  },
);
</script>

<template>
  <button
    class="app-button"
    :class="[`app-button--${tone}`, `app-button--${size}`]"
    :disabled="disabled"
    :type="type"
  >
    {{ label }}
  </button>
</template>

<style scoped>
.app-button {
  width: 100%;
  border: 0;
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 160ms ease,
    background-color 160ms ease,
    border-color 160ms ease;
  font-weight: 700;
}

.app-button:hover {
  transform: translateY(-1px);
}

.app-button:disabled {
  transform: none;
  opacity: 0.56;
  cursor: not-allowed;
}

.app-button--medium {
  min-height: var(--app-button-height, 44px);
  padding: var(--app-button-padding, 0 16px);
  font-size: var(--app-button-font-size, inherit);
}

.app-button--large {
  min-height: var(--app-button-height, 52px);
  padding: var(--app-button-padding, 0 18px);
  font-size: var(--app-button-font-size, inherit);
}

.app-button--primary {
  color: #111714;
  background: #d3b25b;
}

.app-button--secondary {
  color: #f2efe8;
  background: rgba(242, 239, 232, 0.08);
  border: 1px solid rgba(242, 239, 232, 0.14);
}

.app-button--ghost {
  color: #f2efe8;
  background: transparent;
  border: 1px solid rgba(211, 178, 91, 0.28);
}
</style>
