<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue?: string;
    options: Array<{ label: string; value: string }>;
    placeholder?: string;
    disabled?: boolean;
  }>(),
  {
    placeholder: "请选择",
    disabled: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();
</script>

<template>
  <select
    class="app-select"
    :disabled="disabled"
    :value="modelValue"
    @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
  >
    <option value="" disabled>{{ placeholder }}</option>
    <option v-for="option in options" :key="option.value" :value="option.value">
      {{ option.label }}
    </option>
  </select>
</template>

<style scoped>
.app-select {
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid rgba(242, 239, 232, 0.14);
  border-radius: 14px;
  background: rgba(7, 19, 16, 0.74);
  color: #f2efe8;
  outline: none;
}

.app-select:focus {
  border-color: rgba(211, 178, 91, 0.5);
  box-shadow: 0 0 0 3px rgba(211, 178, 91, 0.12);
}

.app-select:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}
</style>
