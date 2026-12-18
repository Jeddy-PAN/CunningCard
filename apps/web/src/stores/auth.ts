import type {
  AuthIdentity,
  AuthMeResponse,
  CaptchaResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  GuestEnterResponse,
  LoginRequest,
  RegisterRequest,
  SecurityQuestionOption,
  SecurityQuestionsResponse,
  UpgradeGuestRequest,
  UserGameStats,
} from "@cunning-card/shared";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

import { HttpRequestError, requestJson } from "../services/http";

type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string };

type ActionError = { ok: false; code: string; message: string };

function toActionError(error: unknown): ActionError {
  if (error instanceof HttpRequestError) {
    return {
      ok: false,
      code: error.code,
      message: error.message,
    };
  }

  return {
    ok: false,
    code: "UNKNOWN_ERROR",
    message: "请求失败，请稍后重试",
  };
}

export const useAuthStore = defineStore("auth", () => {
  const currentUser = ref<AuthIdentity | null>(null);
  const stats = ref<UserGameStats | null>(null);
  const securityQuestions = ref<SecurityQuestionOption[]>([]);
  const isBootstrapping = ref(false);
  const isSubmitting = ref(false);

  const isAuthenticated = computed(() => currentUser.value !== null);
  const isGuest = computed(() => currentUser.value?.identityType === "GUEST");

  function setAuthState(user: AuthIdentity | null, userStats: UserGameStats | null = null) {
    currentUser.value = user;
    stats.value = userStats;
  }

  async function bootstrap() {
    if (isBootstrapping.value) {
      return;
    }

    isBootstrapping.value = true;
    await Promise.allSettled([hydrateSession(), loadSecurityQuestions()]);
    isBootstrapping.value = false;
  }

  async function hydrateSession() {
    try {
      const data = await requestJson<AuthMeResponse["data"]>("/api/v1/auth/me");
      setAuthState(data.user, data.stats);
      return { ok: true as const };
    } catch (error) {
      const result = toActionError(error);
      if (result.code === "UNAUTHORIZED") {
        setAuthState(null, null);
        return { ok: true as const };
      }

      return result;
    }
  }

  async function loadSecurityQuestions(force = false) {
    if (securityQuestions.value.length > 0 && !force) {
      return {
        ok: true as const,
        data: securityQuestions.value,
      };
    }

    try {
      const data = await requestJson<SecurityQuestionsResponse["data"]>(
        "/api/v1/auth/security-questions",
      );
      securityQuestions.value = data.questions;
      return {
        ok: true as const,
        data: data.questions,
      };
    } catch (error) {
      return toActionError(error);
    }
  }

  async function issueCaptcha() {
    try {
      const data = await requestJson<CaptchaResponse["data"]>("/api/v1/auth/captcha");
      return {
        ok: true as const,
        data,
      };
    } catch (error) {
      return toActionError(error);
    }
  }

  async function submitAuthRequest<T>(
    path: string,
    body?: RegisterRequest | UpgradeGuestRequest | LoginRequest | ChangePasswordRequest | ForgotPasswordRequest,
  ): Promise<ActionResult<T>> {
    isSubmitting.value = true;

    try {
      const data = await requestJson<T>(path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });

      return {
        ok: true,
        data,
      };
    } catch (error) {
      return toActionError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function register(input: RegisterRequest) {
    const path = isGuest.value ? "/api/v1/auth/upgrade" : "/api/v1/auth/register";
    const result = await submitAuthRequest<{ user: AuthIdentity }>(path, input);

    if (result.ok) {
      setAuthState(result.data.user, null);
      await hydrateSession();
    }

    return result;
  }

  async function login(input: LoginRequest) {
    const result = await submitAuthRequest<{ user: AuthIdentity }>("/api/v1/auth/login", input);

    if (result.ok) {
      setAuthState(result.data.user, null);
      await hydrateSession();
    }

    return result;
  }

  async function enterGuest() {
    const result = await submitAuthRequest<GuestEnterResponse["data"]>("/api/v1/auth/guest");

    if (result.ok) {
      setAuthState(result.data.user as AuthIdentity, null);
    }

    return result;
  }

  async function logout() {
    const result = await submitAuthRequest<Record<string, never>>("/api/v1/auth/logout");

    if (result.ok) {
      setAuthState(null, null);
    }

    return result;
  }

  async function changePassword(input: ChangePasswordRequest) {
    return submitAuthRequest<Record<string, never>>("/api/v1/auth/change-password", input);
  }

  async function forgotPassword(input: ForgotPasswordRequest) {
    return submitAuthRequest<Record<string, never>>("/api/v1/auth/forgot-password", input);
  }

  return {
    bootstrap,
    changePassword,
    currentUser,
    enterGuest,
    forgotPassword,
    hydrateSession,
    isAuthenticated,
    isBootstrapping,
    isGuest,
    isSubmitting,
    issueCaptcha,
    loadSecurityQuestions,
    login,
    logout,
    register,
    securityQuestions,
    setAuthState,
    stats,
  };
});
