<script setup lang="ts">
import { type ChangePasswordRequest } from "@cunning-card/shared";
import { reactive, ref } from "vue";

import AppButton from "../../../components/base/AppButton.vue";
import AppInput from "../../../components/base/AppInput.vue";
import { useAppStore } from "../../../stores/app";
import { useAuthStore } from "../../../stores/auth";

const appStore = useAppStore();
const authStore = useAuthStore();

const form = reactive({
  currentPassword: "",
  newPassword: "",
  confirmNewPassword: "",
});

const feedbackMessage = ref("");

async function submit() {
  feedbackMessage.value = "";

  const result = await authStore.changePassword({
    currentPassword: form.currentPassword,
    newPassword: form.newPassword,
    confirmNewPassword: form.confirmNewPassword,
  } satisfies ChangePasswordRequest);

  if (!result.ok) {
    feedbackMessage.value = result.message;
    return;
  }

  form.currentPassword = "";
  form.newPassword = "";
  form.confirmNewPassword = "";
  appStore.isChangePasswordModalOpen = false;
}
</script>

<template>
  <form class="auth-form" @submit.prevent="submit">
    <label class="auth-form__field">
      <span class="auth-form__label">当前密码</span>
      <AppInput
        v-model="form.currentPassword"
        :disabled="authStore.isSubmitting"
        autocomplete="current-password"
        placeholder="输入当前密码"
        type="password"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">新密码</span>
      <AppInput
        v-model="form.newPassword"
        :disabled="authStore.isSubmitting"
        autocomplete="new-password"
        placeholder="至少 8 位，需包含字母和数字"
        type="password"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">确认新密码</span>
      <AppInput
        v-model="form.confirmNewPassword"
        :disabled="authStore.isSubmitting"
        autocomplete="new-password"
        placeholder="再次输入新密码"
        type="password"
      />
    </label>

    <p v-if="feedbackMessage" class="auth-form__feedback auth-form__feedback--error">
      {{ feedbackMessage }}
    </p>

    <div class="auth-form__actions">
      <AppButton
        :disabled="authStore.isSubmitting"
        :label="authStore.isSubmitting ? '提交中...' : '确认修改'"
        size="large"
        type="submit"
      />
    </div>
  </form>
</template>

<style scoped src="../auth-form.css"></style>
