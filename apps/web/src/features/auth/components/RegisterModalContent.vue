<script setup lang="ts">
import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_NAME_MIN_LENGTH,
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  type RegisterRequest,
  type SecurityQuestionId,
} from "@cunning-card/shared";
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
  password: "",
  confirmPassword: "",
  nickname: "",
  securityQuestionId: "" as SecurityQuestionId | "",
  securityAnswer: "",
  captchaAnswer: "",
});

const feedbackMessage = ref("");

const isUpgradeMode = computed(() => authStore.isGuest);
const submitLabel = computed(() => (isUpgradeMode.value ? "确认升级" : "注册账号"));
const securityQuestionOptions = computed(() =>
  authStore.securityQuestions.map((question) => ({
    label: question.label,
    value: question.id,
  })),
);

function resetForm() {
  form.accountName = "";
  form.password = "";
  form.confirmPassword = "";
  form.nickname = "";
  form.securityQuestionId = "";
  form.securityAnswer = "";
  form.captchaAnswer = "";
}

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

function openLogin() {
  appStore.isRegisterModalOpen = false;
  appStore.isLoginModalOpen = true;
}

async function submit() {
  feedbackMessage.value = "";

  const result = await authStore.register({
    accountName: form.accountName.trim(),
    password: form.password,
    confirmPassword: form.confirmPassword,
    nickname: form.nickname.trim(),
    securityQuestionId: form.securityQuestionId as SecurityQuestionId,
    securityAnswer: form.securityAnswer.trim(),
    captchaId: captchaId.value,
    captchaAnswer: form.captchaAnswer.trim(),
  } satisfies RegisterRequest);

  await refreshCaptcha();
  form.captchaAnswer = "";

  if (!result.ok) {
    feedbackMessage.value = result.message;
    return;
  }

  resetForm();
  appStore.isRegisterModalOpen = false;
}

onMounted(() => {
  void prepareForm();
});
</script>

<template>
  <form class="auth-form" @submit.prevent="submit">
    <div class="auth-form__switches">
      <button class="auth-form__switch auth-form__switch--active" type="button">注册</button>
      <button class="auth-form__switch" type="button" @click="openLogin">登录</button>
    </div>

    <label class="auth-form__field">
      <span class="auth-form__label">账号名</span>
      <AppInput
        v-model="form.accountName"
        :disabled="authStore.isSubmitting"
        :maxlength="ACCOUNT_NAME_MAX_LENGTH"
        autocomplete="username"
        :placeholder="`长度 ${ACCOUNT_NAME_MIN_LENGTH}-${ACCOUNT_NAME_MAX_LENGTH}，支持字母、数字、_.-@`"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">密码</span>
      <AppInput
        v-model="form.password"
        :disabled="authStore.isSubmitting"
        autocomplete="new-password"
        placeholder="至少 8 位，需包含字母和数字"
        type="password"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">确认密码</span>
      <AppInput
        v-model="form.confirmPassword"
        :disabled="authStore.isSubmitting"
        autocomplete="new-password"
        placeholder="再次输入密码"
        type="password"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">昵称</span>
      <AppInput
        v-model="form.nickname"
        :disabled="authStore.isSubmitting"
        :maxlength="NICKNAME_MAX_LENGTH"
        autocomplete="nickname"
        :placeholder="`长度 ${NICKNAME_MIN_LENGTH}-${NICKNAME_MAX_LENGTH}，且全服唯一`"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">安全问题</span>
      <AppSelect
        v-model="form.securityQuestionId"
        :disabled="authStore.isSubmitting"
        :options="securityQuestionOptions"
        placeholder="请选择注册时绑定的安全问题"
      />
    </label>

    <label class="auth-form__field">
      <span class="auth-form__label">安全问题答案</span>
      <AppInput
        v-model="form.securityAnswer"
        :disabled="authStore.isSubmitting"
        autocomplete="off"
        placeholder="用于忘记密码时校验"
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

    <p class="auth-form__hint">
      注册成功后会直接进入正式账号状态。游客模式下打开此表单时，会按升级账号处理。
    </p>

    <p v-if="feedbackMessage" class="auth-form__feedback auth-form__feedback--error">
      {{ feedbackMessage }}
    </p>

    <div class="auth-form__actions">
      <AppButton
        :disabled="authStore.isSubmitting"
        :label="authStore.isSubmitting ? '提交中...' : submitLabel"
        size="large"
        type="submit"
      />
    </div>

    <div class="auth-form__sub-actions">
      <button class="auth-form__link" type="button" @click="openLogin">
        已有账号？去登录
      </button>
    </div>
  </form>
</template>

<style scoped src="../auth-form.css"></style>
