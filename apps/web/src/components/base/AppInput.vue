<script setup lang="ts">
import { computed, ref } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    type?: "text" | "password" | "search";
    autocomplete?: string;
    maxlength?: number;
    disabled?: boolean;
  }>(),
  {
    type: "text",
    autocomplete: "off",
    maxlength: undefined,
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const inputRef = ref<HTMLInputElement | null>(null);
const isPasswordVisible = ref(false);

const isPasswordField = computed(() => props.type === "password");
const resolvedInputType = computed(() => {
  if (!isPasswordField.value) {
    return props.type;
  }

  return isPasswordVisible.value ? "text" : "password";
});

function handleTogglePasswordVisibility() {
  if (!isPasswordField.value || props.disabled) {
    return;
  }

  isPasswordVisible.value = !isPasswordVisible.value;
  inputRef.value?.focus();
}
</script>

<template>
  <div class="app-input-shell" :class="{ 'app-input-shell--password': isPasswordField }">
    <input
      ref="inputRef"
      class="app-input"
      :autocomplete="autocomplete"
      :disabled="disabled"
      :maxlength="maxlength"
      :placeholder="placeholder"
      :type="resolvedInputType"
      :value="modelValue"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />

    <button
      v-if="isPasswordField"
      class="app-input__toggle"
      type="button"
      :disabled="disabled"
      :aria-label="isPasswordVisible ? '隐藏密码' : '显示密码'"
      @click="handleTogglePasswordVisibility"
    >
      <svg
        v-if="!isPasswordVisible"
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="app-input__toggle-icon"
      >
        <path
          d="M2.2 12s3.4-6 9.8-6 9.8 6 9.8 6-3.4 6-9.8 6-9.8-6-9.8-6Z"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.8"
        />
        <circle
          cx="12"
          cy="12"
          r="3.2"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
        />
      </svg>
      <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="app-input__toggle-icon">
        <path
          d="M3 4.2 21 19.8"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="1.8"
        />
        <path
          d="M10.6 6.3A11 11 0 0 1 12 6.2c6.4 0 9.8 5.8 9.8 5.8a17 17 0 0 1-3.8 4.3"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.8"
        />
        <path
          d="M7 8.1A17.3 17.3 0 0 0 2.2 12s3.4 5.8 9.8 5.8a11.8 11.8 0 0 0 4-.7"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.8"
        />
        <path
          d="M10.1 10.2A3.2 3.2 0 0 0 14 14"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-width="1.8"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.app-input-shell {
  position: relative;
}

.app-input-shell--password .app-input {
  padding-right: 46px;
}

.app-input {
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid rgba(242, 239, 232, 0.14);
  border-radius: 14px;
  background: rgba(7, 19, 16, 0.74);
  color: #f2efe8;
  outline: none;
}

.app-input:focus {
  border-color: rgba(211, 178, 91, 0.5);
  box-shadow: 0 0 0 3px rgba(211, 178, 91, 0.12);
}

.app-input:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.app-input::-ms-reveal,
.app-input::-ms-clear {
  display: none;
}

.app-input__toggle {
  position: absolute;
  top: 50%;
  right: 12px;
  z-index: 1;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid rgba(211, 178, 91, 0.18);
  border-radius: 999px;
  background: rgba(242, 239, 232, 0.06);
  color: rgba(243, 216, 141, 0.88);
  transform: translateY(-50%);
  opacity: 0;
  pointer-events: none;
  cursor: pointer;
  transition: opacity 120ms ease;
}

.app-input-shell--password:focus-within .app-input__toggle {
  opacity: 1;
  pointer-events: auto;
}

.app-input__toggle:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.app-input__toggle-icon {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
