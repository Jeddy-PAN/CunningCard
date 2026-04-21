<script setup lang="ts">
import { computed, ref } from "vue";

import AppButton from "../../../components/base/AppButton.vue";
import AppPanel from "../../../components/base/AppPanel.vue";
import { useAppStore } from "../../../stores/app";
import { useAuthStore } from "../../../stores/auth";

const appStore = useAppStore();
const authStore = useAuthStore();

const actionMessage = ref("");

const identityText = computed(() => {
  if (authStore.isBootstrapping) {
    return "正在恢复当前身份...";
  }

  if (!authStore.currentUser) {
    return "当前未进入身份，可注册、登录或直接以游客进入。";
  }

  if (authStore.isGuest) {
    return `当前身份：${authStore.currentUser.nickname}（游客）`;
  }

  return `当前身份：${authStore.currentUser.nickname}（正式账号）`;
});

const statsText = computed(() => {
  if (!authStore.stats) {
    return "";
  }

  return `总对局 ${authStore.stats.totalMatches}，胜 ${authStore.stats.wins}，负 ${authStore.stats.losses}`;
});

async function handleGuestEnter() {
  actionMessage.value = "";

  const result = await authStore.enterGuest();
  if (!result.ok) {
    actionMessage.value = result.message;
  }
}

async function handleLogout() {
  actionMessage.value = "";

  const result = await authStore.logout();
  if (!result.ok) {
    actionMessage.value = result.message;
  }
}
</script>

<template>
  <AppPanel title="身份状态" subtitle="首页弹窗承载注册、登录、改密和规则查看。">
    <div class="identity-panel">
      <p>{{ identityText }}</p>
      <p v-if="statsText" class="identity-panel__stats">{{ statsText }}</p>
      <p v-if="actionMessage" class="identity-panel__error">{{ actionMessage }}</p>

      <template v-if="!authStore.currentUser">
        <div class="identity-panel__actions">
          <AppButton
            :disabled="authStore.isSubmitting"
            label="注册账号"
            tone="secondary"
            @click="appStore.isRegisterModalOpen = true"
          />
          <AppButton
            :disabled="authStore.isSubmitting"
            label="登录账号"
            tone="secondary"
            @click="appStore.isLoginModalOpen = true"
          />
        </div>

        <div class="identity-panel__actions">
          <AppButton
            :disabled="authStore.isSubmitting"
            :label="authStore.isSubmitting ? '进入中...' : '游客进入'"
            @click="handleGuestEnter"
          />
        </div>
      </template>

      <template v-else-if="authStore.isGuest">
        <div class="identity-panel__actions">
          <AppButton
            :disabled="authStore.isSubmitting"
            label="升级账号"
            tone="secondary"
            @click="appStore.isRegisterModalOpen = true"
          />
          <AppButton
            :disabled="authStore.isSubmitting"
            label="退出游客"
            tone="ghost"
            @click="handleLogout"
          />
        </div>
      </template>

      <template v-else>
        <div class="identity-panel__actions">
          <AppButton
            :disabled="authStore.isSubmitting"
            label="修改密码"
            tone="secondary"
            @click="appStore.isChangePasswordModalOpen = true"
          />
          <AppButton
            :disabled="authStore.isSubmitting"
            label="退出登录"
            tone="ghost"
            @click="handleLogout"
          />
        </div>
      </template>
    </div>
  </AppPanel>
</template>

<style scoped>
.identity-panel {
  display: grid;
  gap: 16px;
}

.identity-panel p {
  margin: 0;
  color: rgba(242, 239, 232, 0.74);
}

.identity-panel__stats {
  color: rgba(211, 178, 91, 0.88);
}

.identity-panel__error {
  padding: 12px 14px;
  border: 1px solid rgba(209, 97, 70, 0.36);
  border-radius: 14px;
  color: #ffd4c7;
  background: rgba(117, 36, 22, 0.32);
}

.identity-panel__actions {
  display: grid;
  gap: 12px;
}

@media (min-width: 768px) {
  .identity-panel__actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
