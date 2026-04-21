<script setup lang="ts">
withDefaults(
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
</script>

<template>
  <input
    class="app-input"
    :autocomplete="autocomplete"
    :disabled="disabled"
    :maxlength="maxlength"
    :placeholder="placeholder"
    :type="type"
    :value="modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  />
</template>

<style scoped>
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
</style>
