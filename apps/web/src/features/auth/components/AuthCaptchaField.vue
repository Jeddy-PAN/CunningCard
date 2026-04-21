<script setup lang="ts">
import AppButton from "../../../components/base/AppButton.vue";
import AppInput from "../../../components/base/AppInput.vue";

defineProps<{
  modelValue: string;
  captchaImage: string;
  disabled?: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string];
  refresh: [];
}>();
</script>

<template>
  <div class="auth-captcha">
    <div class="auth-captcha__visuals">
      <div class="auth-captcha__preview">
        <img v-if="captchaImage" :src="captchaImage" alt="图形验证码" />
        <span v-else>验证码加载中</span>
      </div>

      <div class="auth-captcha__refresh">
        <AppButton
          :disabled="disabled || loading"
          :label="loading ? '刷新中...' : '刷新验证码'"
          size="medium"
          tone="ghost"
          @click="emit('refresh')"
        />
      </div>
    </div>

    <div class="auth-captcha__input">
      <AppInput
        :disabled="disabled"
        :maxlength="4"
        autocomplete="off"
        placeholder="输入验证码"
        :model-value="modelValue"
        @update:model-value="emit('update:modelValue', $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.auth-captcha {
  display: grid;
  gap: 12px;
}

.auth-captcha__visuals {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  gap: 12px;
  align-items: stretch;
}

.auth-captcha__preview {
  display: grid;
  place-items: center;
  min-height: 82px;
  padding: 12px 16px;
  border: 1px solid rgba(242, 239, 232, 0.12);
  border-radius: 16px;
  background: rgba(7, 19, 16, 0.72);
  color: rgba(242, 239, 232, 0.58);
}

.auth-captcha__preview img {
  width: 132px;
  height: 48px;
}

.auth-captcha__refresh {
  display: flex;
}

.auth-captcha__input {
  display: grid;
}

@media (max-width: 420px) {
  .auth-captcha__visuals {
    grid-template-columns: minmax(0, 1fr) 116px;
  }
}
</style>
