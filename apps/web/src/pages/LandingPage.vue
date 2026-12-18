<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";

import AppButton from "../components/base/AppButton.vue";
import AppInput from "../components/base/AppInput.vue";
import AppModal from "../components/base/AppModal.vue";
import ModalPageShell from "../components/layout/ModalPageShell.vue";
import cardBackPrimary from "../assets/game/cards/card_back_primary.png";
import loungeBgGold from "../assets/game/table/lounge_bg_gold.png";
import iconSettings from "../assets/game/icons/icon_settings.svg";
import iconUser from "../assets/game/icons/icon_user.svg";
import ChangePasswordModalContent from "../features/auth/components/ChangePasswordModalContent.vue";
import ForgotPasswordModalContent from "../features/auth/components/ForgotPasswordModalContent.vue";
import LoginModalContent from "../features/auth/components/LoginModalContent.vue";
import RegisterModalContent from "../features/auth/components/RegisterModalContent.vue";
import RulesModalContent from "../features/rules/components/RulesModalContent.vue";
import { buildRealtimeIdentity, normalizeRoomCode } from "../services/realtime";
import { useAppStore } from "../stores/app";
import { useAudioStore } from "../stores/audio";
import { useAuthStore } from "../stores/auth";
import { useConnectionStore } from "../stores/connection";

const router = useRouter();
const appStore = useAppStore();
const audioStore = useAudioStore();
const authStore = useAuthStore();
const connectionStore = useConnectionStore();

const joinRoomCode = ref("");
const roomActionMessage = ref("");
const isJoinModalOpen = ref(false);
const isAccountModalOpen = ref(false);
const accountModalMessage = ref("");

const isAnyModalOpen = computed(
  () =>
    isJoinModalOpen.value ||
    isAccountModalOpen.value ||
    appStore.isLoginModalOpen ||
    appStore.isForgotPasswordModalOpen ||
    appStore.isChangePasswordModalOpen ||
    appStore.isRegisterModalOpen ||
    appStore.isRulesModalOpen ||
    appStore.isAudioSettingsModalOpen,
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
  backgroundImage: `radial-gradient(circle at top, rgba(211, 178, 91, 0.16), transparent 44%), linear-gradient(180deg, rgba(4, 10, 8, 0.25), rgba(4, 10, 8, 0.78)), url(${loungeBgGold})`,
}));

const accountDisplayName = computed(() => authStore.currentUser?.nickname || "-");
const accountNameDisplay = computed(() => authStore.currentUser?.accountName || "游客账号");
const totalMatchesDisplay = computed(() => authStore.stats?.totalMatches ?? "-");
const winsDisplay = computed(() => authStore.stats?.wins ?? "-");

async function openAccountEntry() {
  if (!authStore.currentUser) {
    appStore.isLoginModalOpen = true;
    return;
  }

  if (authStore.isGuest) {
    appStore.isRegisterModalOpen = true;
    return;
  }

  accountModalMessage.value = "";
  if (!authStore.stats) {
    await authStore.hydrateSession();
  }
  isAccountModalOpen.value = true;
}

function openChangePasswordFromAccountModal() {
  isAccountModalOpen.value = false;
  appStore.isChangePasswordModalOpen = true;
}

async function handleLogout() {
  accountModalMessage.value = "";

  const result = await authStore.logout();
  if (!result.ok) {
    accountModalMessage.value = result.message;
    return;
  }

  isAccountModalOpen.value = false;
}

async function handleGuestEnter() {
  roomActionMessage.value = "";

  const result = await authStore.enterGuest();
  if (!result.ok) {
    roomActionMessage.value = result.message;
  }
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
  });
}

async function handleStartPracticeWithBot() {
  roomActionMessage.value = "";

  if (!authStore.currentUser) {
    roomActionMessage.value = "请先登录或以游客身份进入，再开始人机陪练。";
    return;
  }

  const result = await connectionStore.createRoom(buildRealtimeIdentity(authStore.currentUser), {
    withBot: true,
  });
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
          <button
            class="landing-page__icon-button landing-page__icon-button--ghost"
            :class="{ 'landing-page__icon-button--muted': audioStore.isMuted }"
            type="button"
            @click="appStore.isAudioSettingsModalOpen = true"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
              <path
                v-if="!audioStore.isMuted"
                d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
              <path
                v-else
                d="M16.5 9.5l5 5M21.5 9.5l-5 5"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
            <span>音效</span>
          </button>
        </div>
      </header>

      <section class="landing-page__center">
        <div class="landing-page__card-emblem" aria-hidden="true">
          <img :src="cardBackPrimary" alt="" class="landing-page__emblem-card landing-page__emblem-card--left" />
          <img :src="cardBackPrimary" alt="" class="landing-page__emblem-card landing-page__emblem-card--right" />
        </div>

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
            class="landing-page__main-button landing-page__main-button--bot"
            type="button"
            :disabled="!canEnterRoomFlow"
            @click="handleStartPracticeWithBot"
          >
            <span class="landing-page__bot-tag">AI</span>
            <span>人机陪练</span>
          </button>

          <div class="landing-page__secondary-row">
            <button
              class="landing-page__main-button landing-page__main-button--compact"
              type="button"
              :disabled="!canEnterRoomFlow"
              @click="handleCreateRoom"
            >
              {{ connectionStore.isConnecting ? "创建中..." : "创建房间" }}
            </button>

            <button
              class="landing-page__main-button landing-page__main-button--ghost landing-page__main-button--compact"
              type="button"
              @click="openJoinModal"
            >
              加入房间
            </button>
          </div>

          <button
            v-if="!authStore.currentUser"
            class="landing-page__guest-entry"
            type="button"
            :disabled="authStore.isBootstrapping || authStore.isSubmitting"
            @click="handleGuestEnter"
          >
            {{ authStore.isSubmitting ? "进入中..." : "游客进入" }}
          </button>
        </div>
      </section>

      <p v-if="roomActionMessage" class="landing-page__feedback">
        {{ roomActionMessage }}
      </p>
    </section>

    <AppModal :open="isJoinModalOpen" :show-close-button="false" @close="isJoinModalOpen = false">
      <ModalPageShell title="加入房间" @close="isJoinModalOpen = false">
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

    <AppModal
      :open="isAccountModalOpen"
      :show-close-button="false"
      content-align="center"
      @close="isAccountModalOpen = false"
    >
      <div class="landing-page__account-modal">
        <div class="landing-page__account-head">
          <p class="landing-page__account-eyebrow">CunningCard</p>
          <div class="landing-page__account-title-row">
            <p class="landing-page__account-title">账号信息</p>
            <button
              class="landing-page__account-close"
              type="button"
              @click="isAccountModalOpen = false"
            >
              关闭
            </button>
          </div>
          <p class="landing-page__account-subtitle">当前正式账号资料与对局统计</p>
        </div>

        <div class="landing-page__account-grid">
          <article class="landing-page__account-stat">
            <span>账号名</span>
            <strong>{{ accountNameDisplay }}</strong>
          </article>
          <article class="landing-page__account-stat">
            <span>昵称</span>
            <strong>{{ accountDisplayName }}</strong>
          </article>
          <article class="landing-page__account-stat">
            <span>对局数</span>
            <strong>{{ totalMatchesDisplay }}</strong>
          </article>
          <article class="landing-page__account-stat">
            <span>胜局数</span>
            <strong>{{ winsDisplay }}</strong>
          </article>
        </div>

        <p v-if="accountModalMessage" class="landing-page__account-feedback">
          {{ accountModalMessage }}
        </p>

        <div class="landing-page__account-actions">
          <button
            class="landing-page__account-link"
            type="button"
            :disabled="authStore.isSubmitting"
            @click="openChangePasswordFromAccountModal"
          >
            修改密码
          </button>
          <button
            class="landing-page__account-link landing-page__account-link--danger"
            type="button"
            :disabled="authStore.isSubmitting"
            @click="handleLogout"
          >
            {{ authStore.isSubmitting ? "退出中..." : "退出登录" }}
          </button>
        </div>
      </div>
    </AppModal>

    <AppModal
      :open="appStore.isRegisterModalOpen"
      :show-close-button="false"
      @close="appStore.isRegisterModalOpen = false"
    >
      <ModalPageShell
        :title="registerModalTitle"
        :subtitle="registerModalSubtitle"
        @close="appStore.isRegisterModalOpen = false"
      >
        <RegisterModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isLoginModalOpen"
      :show-close-button="false"
      @close="appStore.isLoginModalOpen = false"
    >
      <ModalPageShell
        title="登录"
        subtitle="登录你已有的正式账号。"
        @close="appStore.isLoginModalOpen = false"
      >
        <LoginModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isRulesModalOpen"
      :show-close-button="false"
      @close="appStore.isRulesModalOpen = false"
    >
      <ModalPageShell
        title="规则说明"
        subtitle="V1.0 详细玩法说明。"
        @close="appStore.isRulesModalOpen = false"
      >
        <RulesModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isForgotPasswordModalOpen"
      :show-close-button="false"
      @close="appStore.isForgotPasswordModalOpen = false"
    >
      <ModalPageShell
        title="忘记密码"
        subtitle="通过安全验证重置账号密码。"
        @close="appStore.isForgotPasswordModalOpen = false"
      >
        <ForgotPasswordModalContent />
      </ModalPageShell>
    </AppModal>

    <AppModal
      :open="appStore.isChangePasswordModalOpen"
      :show-close-button="false"
      @close="appStore.isChangePasswordModalOpen = false"
    >
      <ModalPageShell
        title="修改密码"
        subtitle="修改当前账号的登录密码。"
        @close="appStore.isChangePasswordModalOpen = false"
      >
        <ChangePasswordModalContent />
      </ModalPageShell>
    </AppModal>
  </main>
</template>

<style scoped>
.landing-page {
  position: relative;
  min-height: 100dvh;
  overflow: hidden;
  background: #040a08;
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
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: min(100%, 1180px);
  min-height: 100dvh;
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
  font-family: var(--cc-font-display);
  background: linear-gradient(180deg, #fff5d6 0%, #e4be63 58%, #b68428 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  font-size: clamp(3.8rem, 11vw, 6.8rem);
  line-height: 0.92;
  letter-spacing: 0.08em;
  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.52));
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

.landing-page__icon-button--muted {
  color: rgba(242, 239, 232, 0.62);
  border-color: rgba(242, 239, 232, 0.18);
}

.landing-page__icon-button img,
.landing-page__icon-button svg {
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
  gap: clamp(16px, 2.6vh, 24px);
  place-items: center;
  flex: 1;
  align-content: center;
  padding-bottom: clamp(16px, 4vh, 48px);
}

.landing-page__card-emblem {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  height: clamp(76px, 11vh, 108px);
}

.landing-page__emblem-card {
  width: clamp(50px, 7.2vh, 72px);
  aspect-ratio: 63 / 88;
  object-fit: contain;
  border-radius: 7px;
  filter: drop-shadow(0 12px 22px rgba(0, 0, 0, 0.58));
}

.landing-page__emblem-card--left {
  transform: rotate(-11deg) translateX(6px);
}

.landing-page__emblem-card--right {
  transform: rotate(11deg) translateX(-6px);
}

.landing-page__action-cluster {
  display: grid;
  gap: clamp(12px, 2.2vh, 18px);
  width: 100%;
  justify-items: center;
}

.landing-page__main-button {
  width: min(100%, clamp(232px, 40vw, 320px));
  min-height: clamp(48px, 6.8vh, 58px);
  padding: 0 clamp(16px, 4vw, 24px);
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(16, 36, 28, 0.88), rgba(7, 17, 13, 0.94));
  color: #fae39c;
  font: inherit;
  font-size: clamp(0.95rem, 2.4vw, 1.1rem);
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  text-align: center;
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.12),
    0 12px 26px rgba(0, 0, 0, 0.36);
  cursor: pointer;
  transition:
    transform 160ms cubic-bezier(0.22, 1, 0.36, 1),
    border-color 160ms ease,
    filter 160ms ease;
}

.landing-page__main-button:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: rgba(250, 227, 156, 0.56);
  filter: brightness(1.06);
}

.landing-page__main-button:disabled {
  opacity: 0.5;
  transform: none;
  cursor: not-allowed;
}

.landing-page__main-button--primary {
  background: linear-gradient(180deg, #eed58d 0%, #c99f3f 100%);
  color: #161108;
  border-color: rgba(255, 240, 194, 0.72);
  box-shadow:
    inset 0 1px 0 rgba(255, 250, 228, 0.7),
    0 14px 30px rgba(0, 0, 0, 0.44);
}

.landing-page__main-button--ghost {
  background: rgba(7, 15, 12, 0.72);
}

.landing-page__main-button--bot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-color: rgba(211, 178, 91, 0.44);
  background:
    linear-gradient(180deg, rgba(31, 47, 36, 0.94), rgba(10, 22, 17, 0.96)),
    rgba(10, 22, 17, 0.96);
}

.landing-page__bot-tag {
  display: inline-grid;
  place-items: center;
  padding: 3px 7px;
  border-radius: 999px;
  border: 1px solid rgba(250, 227, 156, 0.48);
  background: rgba(211, 178, 91, 0.16);
  color: #fae39c;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  line-height: 1;
}

.landing-page__secondary-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: min(100%, clamp(232px, 40vw, 320px));
}

.landing-page__main-button--compact {
  width: 100%;
  min-height: clamp(44px, 6vh, 52px);
  padding: 0 12px;
  font-size: clamp(0.88rem, 2.2vw, 1rem);
}

.landing-page__guest-entry {
  padding: 0;
  border: 0;
  background: transparent;
  color: rgba(242, 239, 232, 0.76);
  font-size: clamp(0.82rem, 2vw, 0.96rem);
  text-decoration: underline;
  text-decoration-color: rgba(211, 178, 91, 0.46);
  text-underline-offset: 0.2em;
  cursor: pointer;
}

.landing-page__guest-entry:disabled {
  opacity: 0.52;
  cursor: not-allowed;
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

.landing-page__account-modal {
  width: min(100%, 440px);
  display: grid;
  gap: 16px;
  padding: 22px 20px 18px;
  border-radius: 20px;
  background: rgba(10, 21, 18, 0.97);
  border: 1px solid rgba(211, 178, 91, 0.2);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.34);
}

.landing-page__account-head {
  display: grid;
  gap: 6px;
}

.landing-page__account-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.landing-page__account-eyebrow,
.landing-page__account-title,
.landing-page__account-subtitle {
  margin: 0;
}

.landing-page__account-eyebrow {
  color: #d3b25b;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 0.78rem;
}

.landing-page__account-title {
  color: #f2efe8;
  font-size: 1.4rem;
  font-weight: 700;
}

.landing-page__account-close {
  flex: 0 0 auto;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid rgba(211, 178, 91, 0.24);
  border-radius: 999px;
  background: rgba(10, 21, 18, 0.88);
  color: rgba(242, 239, 232, 0.9);
  font-size: 0.78rem;
  line-height: 1;
  backdrop-filter: blur(8px);
  cursor: pointer;
}

.landing-page__account-subtitle {
  color: rgba(242, 239, 232, 0.68);
  font-size: 0.8rem;
}

.landing-page__account-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.landing-page__account-stat {
  display: grid;
  gap: 6px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(242, 239, 232, 0.04);
  border: 1px solid rgba(211, 178, 91, 0.08);
}

.landing-page__account-stat span {
  color: rgba(242, 239, 232, 0.66);
  font-size: 0.72rem;
}

.landing-page__account-stat strong {
  color: #f3d88d;
  font-size: 1rem;
  line-height: 1.2;
  word-break: break-word;
}

.landing-page__account-feedback {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid rgba(209, 97, 70, 0.36);
  border-radius: 14px;
  color: #ffd4c7;
  background: rgba(117, 36, 22, 0.32);
}

.landing-page__account-actions {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
}

.landing-page__account-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #f3d88d;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.landing-page__account-link--danger {
  color: #f3d88d;
}

.landing-page__account-link:disabled {
  opacity: 0.56;
  cursor: not-allowed;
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
    padding-bottom: 36px;
  }
}

@media (max-width: 767px) {
  .landing-page__account-modal {
    padding: 18px 16px 16px;
    border-radius: 16px;
  }

  .landing-page__account-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing-page__account-actions {
    justify-content: space-between;
  }

  .landing-page__account-title-row {
    align-items: flex-start;
  }

  .landing-page__account-close {
    min-height: 30px;
    padding-inline: 10px;
    font-size: 0.72rem;
  }
}
</style>
