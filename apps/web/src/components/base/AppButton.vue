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
  border: 1px solid transparent;
  border-radius: 14px;
  cursor: pointer;
  transition:
    transform 160ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 160ms ease,
    border-color 160ms ease,
    box-shadow 160ms ease,
    filter 160ms ease;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.app-button:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.04);
}

.app-button:active:not(:disabled) {
  transform: translateY(0) scale(0.985);
}

.app-button:disabled {
  transform: none;
  opacity: 0.46;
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
  color: #161108;
  background: linear-gradient(180deg, #eed58d 0%, #c99f3f 100%);
  border-color: rgba(255, 236, 178, 0.62);
  box-shadow:
    inset 0 1px 0 rgba(255, 249, 224, 0.65),
    0 6px 18px rgba(0, 0, 0, 0.34);
}

.app-button--secondary {
  color: #f4efe2;
  background: linear-gradient(180deg, rgba(22, 48, 39, 0.92), rgba(11, 27, 21, 0.95));
  border-color: rgba(211, 178, 91, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.12),
    0 4px 12px rgba(0, 0, 0, 0.24);
}

.app-button--ghost {
  color: #eadbb5;
  background: rgba(8, 18, 14, 0.68);
  border-color: rgba(211, 178, 91, 0.26);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}
</style>
