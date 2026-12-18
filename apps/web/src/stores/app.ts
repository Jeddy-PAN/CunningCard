import { defineStore } from "pinia";
import { ref } from "vue";

export const useAppStore = defineStore("app", () => {
  const isRegisterModalOpen = ref(false);
  const isLoginModalOpen = ref(false);
  const isForgotPasswordModalOpen = ref(false);
  const isChangePasswordModalOpen = ref(false);
  const isRulesModalOpen = ref(false);
  const isAudioSettingsModalOpen = ref(false);
  const announcement = ref("");
  const isGlobalLoading = ref(false);

  return {
    announcement,
    isAudioSettingsModalOpen,
    isChangePasswordModalOpen,
    isForgotPasswordModalOpen,
    isGlobalLoading,
    isLoginModalOpen,
    isRegisterModalOpen,
    isRulesModalOpen,
  };
});
