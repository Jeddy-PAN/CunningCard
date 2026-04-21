import { ref } from "vue";

import { useAuthStore } from "../../../stores/auth";

export function useCaptcha() {
  const authStore = useAuthStore();

  const captchaId = ref("");
  const captchaImage = ref("");
  const isCaptchaLoading = ref(false);

  async function refreshCaptcha() {
    isCaptchaLoading.value = true;

    const result = await authStore.issueCaptcha();
    if (result.ok) {
      captchaId.value = result.data.captchaId;
      captchaImage.value = result.data.captchaImage;
    }

    isCaptchaLoading.value = false;
    return result;
  }

  return {
    captchaId,
    captchaImage,
    isCaptchaLoading,
    refreshCaptcha,
  };
}
