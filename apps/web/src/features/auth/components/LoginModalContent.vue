<script setup lang="ts">
import { type LoginRequest } from "@cunning-card/shared";
import { onMounted, reactive, ref } from "vue";

import AppButton from "../../../components/base/AppButton.vue";
import AppInput from "../../../components/base/AppInput.vue";
import { useAppStore } from "../../../stores/app";
import { useAuthStore } from "../../../stores/auth";
import { useCaptcha } from "../composables/useCaptcha";
import AuthCaptchaField from "./AuthCaptchaField.vue";

const appStore = useAppStore();
const authStore = useAuthStore();
const { captchaId, captchaImage, isCaptchaLoading, refreshCaptcha } = useCaptcha();

const form = reactive({
  accountName: "",
  password: "",
  captchaAnswer: "",
});

const feedbackMessage = ref("");

async function prepareForm() {
  feedbackMessage.value = "";
  const captchaResult = await refreshCaptcha();

  if (!captchaResult.ok) {
    feedbackMessage.value = captchaResult.message;
  }
}

function openForgotPassword() {
  appStore.isLoginModalOpen = false;
  appStore.isForgotPasswordModalOpen = true;
}

function openRegister() {
  appStore.isLoginModalOpen = false;
  appStore.isRegisterModalOpen = true;
}

async function submit() {
  feedbackMessage.value = "";
  appStore.announcement = "";

  const result = await authStore.login({
    accountName: form.accountName.trim(),
    password: form.password,
    captchaId: captchaId.value,
    captchaAnswer: form.captchaAnswer.trim(),
  } satisfies LoginRequest);

  await refreshCaptcha();
  form.captchaAnswer = "";

  if (!result.ok) {
    feedbackMessage.value = result.message;
    return;
  }

  form.accountName = "";
  form.password = "";
  appStore.isLoginModalOpen = false;
}

onMounted(() => {
  void prepareForm();
});
</script>

<template>
  <form class="auth-form" @submit.prevent="submit">
    <div class="auth-form__switches">
      <button class="auth-form__switch" type="button" @click="openRegister">注册</button>
      <button class="auth-form__switch auth-form__switch--active" type="button">登录</button>
    </div>

    <label class="auth-form__field">
      <span class="auth-form__label">账号名</span>
      <AppInput
        v-model="form.accountName"
        :disabled="authStore.isSubmitting"
        autocomplete="username"
        placeholder="输入账号名"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">密码</span>
      <AppInput
        v-model="form.password"
        :disabled="authStore.isSubmitting"
        autocomplete="current-password"
        placeholder="输入密码"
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

    <p v-if="feedbackMessage" class="auth-form__feedback auth-form__feedback--error">
      {{ feedbackMessage }}
    </p>

    <p v-if="appStore.announcement" class="auth-form__feedback auth-form__feedback--success">
      {{ appStore.announcement }}
    </p>

    <div class="auth-form__actions">
      <AppButton
        :disabled="authStore.isSubmitting"
        :label="authStore.isSubmitting ? '登录中...' : '登录账号'"
        size="large"
        type="submit"
      />
    </div>

    <div class="auth-form__sub-actions">
      <button class="auth-form__link" type="button" @click="openForgotPassword">忘记密码</button>
      <button class="auth-form__link" type="button" @click="openRegister">没有账号？去注册</button>
    </div>
  </form>
</template>

<style scoped src="../auth-form.css"></style>
