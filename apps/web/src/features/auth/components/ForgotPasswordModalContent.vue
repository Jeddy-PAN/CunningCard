<script setup lang="ts">
import { type ForgotPasswordRequest, type SecurityQuestionId } from "@cunning-card/shared";
import { computed, onMounted, reactive, ref } from "vue";

import AppButton from "../../../components/base/AppButton.vue";
import AppInput from "../../../components/base/AppInput.vue";
import AppSelect from "../../../components/base/AppSelect.vue";
import { useAppStore } from "../../../stores/app";
import { useAuthStore } from "../../../stores/auth";
import { useCaptcha } from "../composables/useCaptcha";
import AuthCaptchaField from "./AuthCaptchaField.vue";

const appStore = useAppStore();
const authStore = useAuthStore();
const { captchaId, captchaImage, isCaptchaLoading, refreshCaptcha } = useCaptcha();

const form = reactive({
  accountName: "",
  securityQuestionId: "" as SecurityQuestionId | "",
  securityAnswer: "",
  newPassword: "",
  confirmNewPassword: "",
  captchaAnswer: "",
});

const feedbackMessage = ref("");

const securityQuestionOptions = computed(() =>
  authStore.securityQuestions.map((question) => ({
    label: question.label,
    value: question.id,
  })),
);

async function prepareForm() {
  feedbackMessage.value = "";

  const [questionsResult, captchaResult] = await Promise.all([
    authStore.loadSecurityQuestions(),
    refreshCaptcha(),
  ]);

  if (!questionsResult.ok) {
    feedbackMessage.value = questionsResult.message;
    return;
  }

  if (!captchaResult.ok) {
    feedbackMessage.value = captchaResult.message;
  }
}

async function submit() {
  feedbackMessage.value = "";

  const result = await authStore.forgotPassword({
    accountName: form.accountName.trim(),
    securityQuestionId: form.securityQuestionId as SecurityQuestionId,
    securityAnswer: form.securityAnswer.trim(),
    newPassword: form.newPassword,
    confirmNewPassword: form.confirmNewPassword,
    captchaId: captchaId.value,
    captchaAnswer: form.captchaAnswer.trim(),
  } satisfies ForgotPasswordRequest);

  await refreshCaptcha();
  form.captchaAnswer = "";

  if (!result.ok) {
    feedbackMessage.value = result.message;
    return;
  }

  appStore.announcement = "密码已重置，请使用新密码登录。";
  appStore.isForgotPasswordModalOpen = false;
  appStore.isLoginModalOpen = true;
}

onMounted(() => {
  void prepareForm();
});
</script>

<template>
  <form class="auth-form" @submit.prevent="submit">
    <label class="auth-form__field">
      <span class="auth-form__label">账号名</span>
      <AppInput
        v-model="form.accountName"
        :disabled="authStore.isSubmitting"
        autocomplete="username"
        placeholder="输入要找回的账号名"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">安全问题</span>
      <AppSelect
        v-model="form.securityQuestionId"
        :disabled="authStore.isSubmitting"
        :options="securityQuestionOptions"
        placeholder="选择注册时设置的问题"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">安全问题答案</span>
      <AppInput
        v-model="form.securityAnswer"
        :disabled="authStore.isSubmitting"
        autocomplete="off"
        placeholder="输入注册时填写的答案"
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

    <div class="auth-form__field">
      <span class="auth-form__label">图形验证码</span>
      <AuthCaptchaField
        v-model="form.captchaAnswer"
        :captcha-image="captchaImage"
        :disabled="authStore.isSubmitting"
        :loading="isCaptchaLoading"
        @refresh="refreshCaptcha"
      />
    </div>

    <p class="auth-form__hint">V1.0 采用固定题库安全问题，不接入短信或邮箱找回。</p>

    <p v-if="feedbackMessage" class="auth-form__feedback auth-form__feedback--error">
      {{ feedbackMessage }}
    </p>
    <div class="auth-form__actions">
      <AppButton
        :disabled="authStore.isSubmitting"
        :label="authStore.isSubmitting ? '提交中...' : '重置密码'"
        size="large"
        type="submit"
      />
    </div>
  </form>
</template>

<style scoped src="../auth-form.css"></style>
