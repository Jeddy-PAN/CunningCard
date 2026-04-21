<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";

import AppButton from "../components/base/AppButton.vue";
import AppInput from "../components/base/AppInput.vue";
import AppModal from "../components/base/AppModal.vue";
import ModalPageShell from "../components/layout/ModalPageShell.vue";
import tableBgMain from "../assets/game/table/table_bg_main.webp";
import iconSettings from "../assets/game/icons/icon_settings.svg";
import iconUser from "../assets/game/icons/icon_user.svg";
import ChangePasswordModalContent from "../features/auth/components/ChangePasswordModalContent.vue";
import ForgotPasswordModalContent from "../features/auth/components/ForgotPasswordModalContent.vue";
import LoginModalContent from "../features/auth/components/LoginModalContent.vue";
import RegisterModalContent from "../features/auth/components/RegisterModalContent.vue";
import RulesModalContent from "../features/rules/components/RulesModalContent.vue";
import { buildRealtimeIdentity, normalizeRoomCode } from "../services/realtime";
import { useAppStore } from "../stores/app";
import { useAuthStore } from "../stores/auth";
import { useConnectionStore } from "../stores/connection";

const router = useRouter();
const appStore = useAppStore();
const authStore = useAuthStore();
const connectionStore = useConnectionStore();

const joinRoomCode = ref("");
const roomActionMessage = ref("");
const isJoinModalOpen = ref(false);

const isAnyModalOpen = computed(
  () =>
    isJoinModalOpen.value ||
    appStore.isLoginModalOpen ||
    appStore.isForgotPasswordModalOpen ||
    appStore.isChangePasswordModalOpen ||
    appStore.isRegisterModalOpen ||
    appStore.isRulesModalOpen,
);

const registerModalTitle = computed(() => (authStore.isGuest ? "升级游客账号" : "注册账号"));

const registerModalSubtitle = computed(() =>
  authStore.isGuest
    ? "将当前游客身份绑定为正式账号。"
    : "创建你的 Cunning Card 正式账号，保存游玩记录。",
);

const canEnterRoomFlow = computed(
  () => !!authStore.currentUser && !authStore.isBootstrapping && !connectionStore.isConnecting,
);

const accountButtonLabel = computed(() => {
  if (authStore.isBootstrapping) {
    return "账号";
  }

  if (!authStore.currentUser) {
    return "登录";
  }

  return authStore.isGuest ? "游客" : authStore.currentUser.nickname;
});

const lobbyStyle = computed(() => ({
  backgroundImage: `linear-gradient(180deg, rgba(4, 12, 10, 0.14), rgba(4, 12, 10, 0.74)), url(${tableBgMain})`,
}));

function openAccountEntry() {
  if (!authStore.currentUser) {
    appStore.isLoginModalOpen = true;
    return;
  }

  if (authStore.isGuest) {
    appStore.isRegisterModalOpen = true;
    return;
  }

  appStore.isChangePasswordModalOpen = true;
}

async function handleCreateRoom() {
  roomActionMessage.value = "";

  if (!authStore.currentUser) {
    roomActionMessage.value = "请先登录或以游客身份进入，再创建房间。";
    return;
  }

  const result = await connectionStore.createRoom(buildRealtimeIdentity(authStore.currentUser));
  if (!result.ok) {
    roomActionMessage.value = result.message;
    return;
  }

  joinRoomCode.value = result.data.roomCode;
  await router.push({
    name: "room",
    params: {
      roomCode: result.data.roomCode,
    },
    query: {
      mode: "matchmaking",
    },
  });
}

async function handleRandomMatch() {
  roomActionMessage.value = "";

  if (!authStore.currentUser) {
    roomActionMessage.value = "请先登录或以游客身份进入，再进行匹配。";
    return;
  }

  const result = await connectionStore.matchmakeRoom(buildRealtimeIdentity(authStore.currentUser));
  if (!result.ok) {
    roomActionMessage.value = result.message;
    return;
  }

  await router.push({
    name: "room",
    params: {
      roomCode: result.data.roomCode,
    },
  });
}

function openJoinModal() {
  roomActionMessage.value = "";
  isJoinModalOpen.value = true;
}

async function handleJoinRoom() {
  roomActionMessage.value = "";

  if (!authStore.currentUser) {
    roomActionMessage.value = "请先登录或以游客身份进入，再加入房间。";
    return;
  }

  const roomCode = normalizeRoomCode(joinRoomCode.value);
  if (!roomCode) {
    roomActionMessage.value = "请输入有效的 6 位房间号。";
    return;
  }

  const result = await connectionStore.joinRoom(roomCode, buildRealtimeIdentity(authStore.currentUser));
  if (!result.ok) {
    roomActionMessage.value = result.message;
    return;
  }

  isJoinModalOpen.value = false;
  await router.push({
    name: "room",
    params: {
      roomCode,
    },
  });
}

onMounted(() => {
  void authStore.bootstrap();
});
</script>

<template>
  <main class="landing-page" :class="{ 'landing-page--dimmed': isAnyModalOpen }">
    <div class="landing-page__backdrop" :style="lobbyStyle" />
    <div class="landing-page__grain" />

    <section class="landing-page__content">
      <header class="landing-page__topbar">
        <div class="landing-page__title-block">
          <p class="landing-page__english-title">CUNNING CARD</p>
          <h1>诡牌</h1>
        </div>

        <div class="landing-page__utility">
          <button class="landing-page__icon-button" type="button" @click="openAccountEntry">
            <img :src="iconUser" alt="" />
            <span>{{ accountButtonLabel }}</span>
          </button>
          <button
            class="landing-page__icon-button landing-page__icon-button--ghost"
            type="button"
            @click="appStore.isRulesModalOpen = true"
          >
            <img :src="iconSettings" alt="" />
            <span>规则</span>
          </button>
        </div>
      </header>

      <section class="landing-page__center">
        <div class="landing-page__action-cluster">
          <button
            class="landing-page__main-button landing-page__main-button--primary"
            type="button"
            :disabled="!canEnterRoomFlow"
            @click="handleRandomMatch"
          >
            {{ connectionStore.isConnecting ? "匹配中..." : "匹配比赛" }}
          </button>

          <button
            class="landing-page__main-button"
            type="button"
            :disabled="!canEnterRoomFlow"
            @click="handleCreateRoom"
          >
            {{ connectionStore.isConnecting ? "创建中..." : "创建房间" }}
          </button>

          <button
            class="landing-page__main-button landing-page__main-button--ghost"
            type="button"
            @click="openJoinModal"
          >
            加入房间
          </button>
        </div>
      </section>

      <p v-if="roomActionMessage" class="landing-page__feedback">
        {{ roomActionMessage }}
      </p>
    </section>

    <AppModal :open="isJoinModalOpen" @close="isJoinModalOpen = false">
      <ModalPageShell title="加入房间">
        <div class="landing-page__join-modal">
          <AppInput
            v-model="joinRoomCode"
            :disabled="!canEnterRoomFlow"
            autocomplete="off"
            :maxlength="6"
            placeholder="输入 6 位房间号"
          />
          <AppButton
            :disabled="!canEnterRoomFlow"
            :label="connectionStore.isConnecting ? '加入中...' : '加入房间'"
            tone="secondary"
            @click="handleJoinRoom"
          />
          <p v-if="roomActionMessage" class="landing-page__join-feedback">
            {{ roomActionMessage }}
          </p>
        </div>
      </ModalPageShell>
    </AppModal>

    <AppModal :open="appStore.isRegisterModalOpen" @close="appStore.isRegisterModalOpen = false">
      <ModalPageShell :title="registerModalTitle" :subtitle="registerModalSubtitle">
        <RegisterModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal :open="appStore.isLoginModalOpen" @close="appStore.isLoginModalOpen = false">
      <ModalPageShell title="登录" subtitle="登录你已有的正式账号。">
        <LoginModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal :open="appStore.isRulesModalOpen" @close="appStore.isRulesModalOpen = false">
      <ModalPageShell title="规则说明" subtitle="V1.0 详细玩法说明。">
        <RulesModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isForgotPasswordModalOpen"
      @close="appStore.isForgotPasswordModalOpen = false"
    >
      <ModalPageShell title="忘记密码" subtitle="通过安全验证重置账号密码。">
        <ForgotPasswordModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isChangePasswordModalOpen"
      @close="appStore.isChangePasswordModalOpen = false"
    >
      <ModalPageShell title="修改密码" subtitle="修改当前账号的登录密码。">
        <ChangePasswordModalContent />
      </ModalPageShell>
    </AppModal>
  </main>
</template>

<style scoped>
.landing-page {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #040c0a;
}

.landing-page__backdrop,
.landing-page__grain {
  position: absolute;
  inset: 0;
}

.landing-page__backdrop {
  background-position: center;
  background-size: cover;
}

.landing-page__backdrop::after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at top, rgba(230, 196, 103, 0.18), transparent 28%),
    radial-gradient(circle at 18% 18%, rgba(77, 131, 90, 0.18), transparent 24%),
    linear-gradient(180deg, rgba(5, 10, 9, 0.12), rgba(5, 10, 9, 0.78));
}

.landing-page__grain {
  opacity: 0.16;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.022) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.022) 1px, transparent 1px);
  background-size: 24px 24px;
}

.landing-page__content {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 16px;
  width: min(100%, 1180px);
  min-height: 100vh;
  margin: 0 auto;
  padding: max(16px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom) + 12px);
}

.landing-page__topbar {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  min-height: clamp(100px, 15vh, 168px);
  padding-top: clamp(16px, 4vh, 40px);
}

.landing-page__title-block {
  display: grid;
  justify-items: center;
  gap: 4px;
  text-align: center;
}

.landing-page__english-title {
  margin: 0;
  color: #d3b25b;
  font-size: clamp(0.7rem, 2vw, 0.86rem);
  font-weight: 700;
  letter-spacing: 0.28em;
}

.landing-page__topbar h1 {
  margin: 0;
  color: #fff4cf;
  font-size: clamp(4rem, 12vw, 7.2rem);
  line-height: 0.88;
  letter-spacing: 0.08em;
  text-shadow:
    0 0 18px rgba(211, 178, 91, 0.26),
    0 8px 24px rgba(0, 0, 0, 0.34);
}

.landing-page__utility {
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  gap: clamp(8px, 1.5vw, 12px);
}

.landing-page__icon-button {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: clamp(40px, 6vh, 48px);
  padding: 0 clamp(12px, 3vw, 18px);
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.12);
  color: #efd998;
  backdrop-filter: blur(10px);
  cursor: pointer;
}

.landing-page__icon-button--ghost {
  background: rgba(211, 178, 91, 0.08);
}

.landing-page__icon-button img {
  width: clamp(16px, 3vw, 20px);
  height: clamp(16px, 3vw, 20px);
  object-fit: contain;
}

.landing-page__icon-button span {
  font-size: clamp(0.85rem, 2vw, 1rem);
  font-weight: 700;
  white-space: nowrap;
}

.landing-page__center {
  display: grid;
  place-items: center;
  flex: 1;
  align-content: center;
  transform: translateY(clamp(-88px, -10vh, -40px));
}

.landing-page__action-cluster {
  display: grid;
  gap: clamp(14px, 3vh, 22px);
  width: 100%;
  justify-items: center;
}

.landing-page__main-button {
  width: min(100%, clamp(220px, 40vw, 320px));
  min-height: clamp(48px, 7vh, 64px);
  padding: 0 clamp(16px, 4vw, 24px);
  border: 1px solid rgba(242, 239, 232, 0.12);
  border-radius: clamp(14px, 2.5vw, 20px);
  background: rgba(12, 25, 22, 0.68);
  color: #e5c36b;
  font: inherit;
  font-size: clamp(0.95rem, 2.5vw, 1.15rem);
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  text-align: center;
  cursor: pointer;
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    background-color 160ms ease;
}

.landing-page__main-button:hover {
  transform: translateY(-2px);
  border-color: rgba(211, 178, 91, 0.32);
}

.landing-page__main-button:disabled {
  opacity: 0.54;
  transform: none;
  cursor: not-allowed;
}

.landing-page__main-button--primary {
  background: linear-gradient(135deg, rgba(211, 178, 91, 0.24), rgba(211, 178, 91, 0.08));
  color: #f5d98b;
  border-color: rgba(211, 178, 91, 0.34);
}

.landing-page__main-button--ghost {
  background: rgba(7, 15, 13, 0.54);
}

.landing-page__feedback,
.landing-page__join-feedback {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid rgba(209, 97, 70, 0.36);
  border-radius: 14px;
  color: #ffd4c7;
  background: rgba(117, 36, 22, 0.32);
}

.landing-page__join-modal {
  display: grid;
  gap: 14px;
}

.landing-page--dimmed .landing-page__backdrop::before {
  content: "";
  position: absolute;
  inset: 0;
  background: rgba(3, 7, 6, 0.18);
}

@media (min-width: 768px) {
  .landing-page__content {
    padding-inline: 24px;
  }

  .landing-page__topbar {
    min-height: 168px;
    padding-top: 40px;
  }

  .landing-page__center {
    transform: translateY(-88px);
  }
}
</style>
