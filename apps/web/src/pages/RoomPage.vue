<script setup lang="ts">
import { RoomStatus } from "@cunning-card/shared";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import AppButton from "../components/base/AppButton.vue";
import iconCancelReady from "../assets/game/icons/icon_cancel_ready.svg";
import iconReady from "../assets/game/icons/icon_ready.svg";
import iconUser from "../assets/game/icons/icon_user.svg";
import loungeBgGold from "../assets/game/table/lounge_bg_gold.png";
import { buildRealtimeIdentity, normalizeRoomCode } from "../services/realtime";
import { useAppStore } from "../stores/app";
import { useAudioStore } from "../stores/audio";
import { useAuthStore } from "../stores/auth";
import { useConnectionStore } from "../stores/connection";
import { useRoomStore } from "../stores/room";

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const audioStore = useAudioStore();
const authStore = useAuthStore();
const connectionStore = useConnectionStore();
const roomStore = useRoomStore();

const isCopiedNotice = ref(false);
let copiedTimer: ReturnType<typeof setTimeout> | null = null;

const hasConnectedOpponent = computed(() => roomStore.opponentPlayer?.isConnected ?? false);
const isOpponentBot = computed(() => Boolean(roomStore.opponentPlayer?.isBot));
const canAddBot = computed(
  () =>
    connectionStore.isConnected &&
    !roomStore.opponentPlayer &&
    roomStore.roomStatus !== RoomStatus.Playing &&
    roomStore.roomStatus !== RoomStatus.Finished,
);
const canRemoveBot = computed(
  () =>
    connectionStore.isConnected &&
    isOpponentBot.value &&
    roomStore.roomStatus !== RoomStatus.Playing &&
    roomStore.roomStatus !== RoomStatus.Finished,
);
const isCountdownOpen = computed(
  () => roomStore.roomStatus === RoomStatus.Readying && (roomStore.startingCountdown ?? 0) > 0,
);

const primaryActionLabel = computed(() => (roomStore.isLocalReady ? "取消准备" : "准备"));
const canToggleReady = computed(
  () =>
    connectionStore.isConnected &&
    hasConnectedOpponent.value &&
    roomStore.roomStatus !== RoomStatus.Playing,
);

function statusIcon(playerReady: boolean | undefined) {
  return playerReady ? iconReady : iconCancelReady;
}

function displayName(playerName?: string | null) {
  return playerName?.trim() || "等待加入";
}

async function ensureJoinedFromRoute() {
  if (connectionStore.isConnected && connectionStore.activeRoom) {
    connectionStore.sendRoomMessage("client:room.sync", {});
    return;
  }

  const restored = await connectionStore.restorePersistedConnection();
  if (restored && connectionStore.isConnected && connectionStore.activeRoom) {
    connectionStore.sendRoomMessage("client:room.sync", {});
    return;
  }

  if (!authStore.currentUser) {
    await authStore.bootstrap();
  }

  if (!authStore.currentUser) {
    return;
  }

  const routeRoomCode =
    typeof route.params.roomCode === "string" ? normalizeRoomCode(route.params.roomCode) : "";

  if (!routeRoomCode) {
    return;
  }

  if (roomStore.roomCode === routeRoomCode && connectionStore.isConnected) {
    return;
  }

  const result = await connectionStore.joinRoom(
    routeRoomCode,
    buildRealtimeIdentity(authStore.currentUser),
  );

  if (!result.ok) {
    roomStore.setError(result.message);
  }
}

function handleToggleReady() {
  if (!canToggleReady.value) {
    return;
  }

  if (roomStore.isLocalReady) {
    connectionStore.sendRoomMessage("client:room.unready", {});
    return;
  }

  connectionStore.sendRoomMessage("client:room.ready", {});
}

function handleCancelStart() {
  if (!roomStore.isLocalReady) {
    return;
  }

  connectionStore.sendRoomMessage("client:room.unready", {});
}

function handleAddBot() {
  if (!canAddBot.value) {
    return;
  }

  roomStore.clearError();
  connectionStore.sendRoomMessage("client:room.add_bot", {});
}

function handleRemoveBot() {
  if (!canRemoveBot.value) {
    return;
  }

  roomStore.clearError();
  connectionStore.sendRoomMessage("client:room.remove_bot", {});
}

async function handleLeave() {
  connectionStore.leaveRoom();
  await router.push({ name: "landing" });
}

async function handleBackToLanding() {
  await router.push({ name: "landing" });
}

async function handleCopyRoomCode() {
  if (!roomStore.roomCode || typeof navigator === "undefined" || !navigator.clipboard) {
    return;
  }

  try {
    await navigator.clipboard.writeText(roomStore.roomCode);
    isCopiedNotice.value = true;
    if (copiedTimer) {
      clearTimeout(copiedTimer);
    }
    copiedTimer = setTimeout(() => {
      isCopiedNotice.value = false;
      copiedTimer = null;
    }, 2000);
  } catch {
    // Ignore clipboard permission errors silently
  }
}

watch(
  () => roomStore.roomStatus,
  async (nextStatus) => {
    if (nextStatus === RoomStatus.Playing) {
      await router.push({
        name: "game",
        params: {
          matchId: roomStore.roomCode || connectionStore.currentRoomId,
        },
      });
    }
  },
);

onMounted(() => {
  void ensureJoinedFromRoute();
});
</script>

<template>
  <main class="room-page" :style="{ '--room-bg': `url(${loungeBgGold})` }">
    <section v-if="roomStore.roomState" class="room-page__shell">
      <header class="room-page__header">
        <button
          class="room-page__audio-button"
          :class="{ 'room-page__audio-button--muted': audioStore.isMuted }"
          type="button"
          @click="appStore.isAudioSettingsModalOpen = true"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            <path
              v-if="!audioStore.isMuted"
              d="M16 8.5a5 5 0 0 1 0 7"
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
        <p class="room-page__title">CUNNING CARD · 诡牌对局室</p>
        <button
          class="room-page__room-code"
          type="button"
          title="点击复制房间号"
          @click="handleCopyRoomCode"
        >
          <span class="room-page__room-code-label">房间号</span>
          <strong>{{ roomStore.roomCode || "------" }}</strong>
          <span class="room-page__copy-pill">{{ isCopiedNotice ? "已复制" : "复制" }}</span>
        </button>
      </header>

      <section class="room-page__players">
        <Transition name="room-notice">
          <div v-if="roomStore.roomNoticeMessage" class="room-page__notice">
            {{ roomStore.roomNoticeMessage }}
          </div>
        </Transition>

        <article
          class="room-page__player-card"
          :class="{ 'room-page__player-card--ready': roomStore.opponentPlayer?.isReady }"
        >
          <div v-if="roomStore.opponentPlayer" class="room-page__avatar">
            <img :src="iconUser" alt="" />
          </div>
          <p class="room-page__nickname room-page__nickname--opponent">
            <span>{{ displayName(roomStore.opponentPlayer?.displayName) }}</span>
            <span v-if="isOpponentBot" class="room-page__bot-badge">AI</span>
          </p>
          <div
            class="room-page__status"
            :class="{
              'room-page__status--waiting': !roomStore.opponentPlayer,
              'room-page__status--ready': roomStore.opponentPlayer?.isReady,
            }"
          >
            <img :src="statusIcon(roomStore.opponentPlayer?.isReady)" alt="" />
            <span>{{
              !roomStore.opponentPlayer
                ? "空位"
                : roomStore.opponentPlayer.isReady
                  ? "已准备"
                  : "未准备"
            }}</span>
          </div>
          <button
            v-if="canAddBot"
            class="room-page__bot-action"
            type="button"
            @click="handleAddBot"
          >
            + 添加 AI 陪练
          </button>
          <button
            v-else-if="canRemoveBot"
            class="room-page__bot-action room-page__bot-action--remove"
            type="button"
            @click="handleRemoveBot"
          >
            移除 AI
          </button>
        </article>

        <div class="room-page__vs-badge" aria-hidden="true">VS</div>

        <article
          class="room-page__player-card room-page__player-card--self"
          :class="{ 'room-page__player-card--ready': roomStore.localPlayer?.isReady }"
        >
          <div class="room-page__avatar">
            <img :src="iconUser" alt="" />
          </div>
          <p class="room-page__nickname room-page__nickname--self">
            <span>{{ displayName(roomStore.localPlayer?.displayName) }}</span>
            <span class="room-page__self-badge">我</span>
          </p>
          <div
            class="room-page__status"
            :class="{ 'room-page__status--ready': roomStore.localPlayer?.isReady }"
          >
            <img :src="statusIcon(roomStore.localPlayer?.isReady)" alt="" />
            <span>{{ roomStore.localPlayer?.isReady ? "已准备" : "未准备" }}</span>
          </div>
        </article>
      </section>

      <section class="room-page__actions">
        <p v-if="isOpponentBot" class="room-page__bot-note">人机陪练局 · 不计入正式战绩</p>
        <AppButton
          :disabled="!canToggleReady"
          :label="primaryActionLabel"
          size="large"
          @click="handleToggleReady"
        />
        <AppButton label="离开房间" size="large" tone="ghost" @click="handleLeave" />
      </section>

      <p v-if="roomStore.errorMessage" class="room-page__error">{{ roomStore.errorMessage }}</p>
    </section>

    <section v-else class="room-page__fallback">
      <p class="room-page__title">CUNNING CARD</p>
      <AppButton label="返回首页" tone="secondary" @click="handleBackToLanding" />
    </section>

    <div v-if="isCountdownOpen" class="room-page__overlay">
      <div class="room-page__countdown-modal">
        <p class="room-page__countdown-title">准备开始比赛</p>
        <strong class="room-page__countdown-value">{{ roomStore.startingCountdown }}</strong>
        <AppButton label="取消开始比赛" tone="secondary" @click="handleCancelStart" />
      </div>
    </div>
  </main>
</template>

<style scoped>
.room-page {
  min-height: 100dvh;
  padding: clamp(16px, 3vh, 24px) clamp(16px, 3vw, 32px) clamp(24px, 4vh, 40px);
  display: grid;
  place-items: center;
  overflow: hidden;
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.16), transparent 44%),
    linear-gradient(180deg, rgba(4, 10, 8, 0.42), rgba(4, 10, 8, 0.88)),
    var(--room-bg) center / cover no-repeat;
}

.room-page__shell,
.room-page__fallback {
  width: min(100%, 760px);
  min-height: min(100dvh - 40px, 800px);
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  gap: clamp(16px, 3vh, 24px);
}

.room-page__header {
  position: relative;
  width: 100%;
  display: grid;
  justify-items: center;
  gap: clamp(8px, 2vh, 12px);
}

.room-page__audio-button {
  position: absolute;
  top: 0;
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.32);
  background: rgba(8, 18, 14, 0.84);
  color: #efd998;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.room-page__audio-button--muted {
  color: rgba(242, 239, 232, 0.62);
  border-color: rgba(242, 239, 232, 0.18);
}

.room-page__audio-button svg {
  width: 15px;
  height: 15px;
  flex: 0 0 auto;
}

@media (max-width: 520px) {
  .room-page__header {
    padding-top: 38px;
  }

  .room-page__audio-button {
    min-height: 30px;
    padding: 0 10px;
    font-size: 0.72rem;
  }
}

.room-page__title,
.room-page__room-code,
.room-page__nickname,
.room-page__countdown-title {
  margin: 0;
}

.room-page__title {
  color: #d3b25b;
  letter-spacing: 0.18em;
  font-size: clamp(0.9rem, 2.5vw, 1.2rem);
  font-weight: 700;
}

.room-page__room-code {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 14px 8px 18px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.36);
  background: rgba(8, 18, 14, 0.84);
  cursor: pointer;
  transition: border-color 160ms ease, transform 160ms ease;
}

.room-page__room-code:hover {
  border-color: rgba(250, 227, 156, 0.64);
  transform: translateY(-1px);
}

.room-page__room-code-label {
  color: rgba(244, 239, 226, 0.64);
  font-size: clamp(0.74rem, 1.8vw, 0.84rem);
}

.room-page__room-code strong {
  color: #fae39c;
  font-size: clamp(1.4rem, 5vw, 2.2rem);
  font-weight: 800;
  letter-spacing: 0.16em;
  line-height: 1;
}

.room-page__copy-pill {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.18);
  border: 1px solid rgba(211, 178, 91, 0.34);
  color: #fae39c;
  font-size: 0.72rem;
  font-weight: 700;
}

.room-page__players {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: clamp(10px, 2.2vw, 20px);
  align-items: center;
}

.room-page__vs-badge {
  width: clamp(38px, 7vw, 48px);
  height: clamp(38px, 7vw, 48px);
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-family: var(--cc-font-display);
  font-size: clamp(0.86rem, 2.4vw, 1.05rem);
  font-weight: 800;
  color: #161108;
  background: linear-gradient(180deg, #fae39c 0%, #c49533 100%);
  border: 2px solid #fff2c4;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
}

.room-page__player-card {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: clamp(12px, 2vh, 18px);
  min-height: clamp(180px, 28vh, 290px);
  padding: clamp(14px, 3vw, 20px) 12px;
  border-radius: clamp(18px, 3vw, 24px);
  border: 2px solid rgba(211, 178, 91, 0.38);
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.1), transparent 52%),
    linear-gradient(180deg, rgba(16, 36, 28, 0.92), rgba(7, 17, 13, 0.96));
  box-shadow:
    0 22px 48px rgba(0, 0, 0, 0.34),
    inset 0 1px 0 rgba(250, 227, 156, 0.12);
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.room-page__player-card--ready {
  border-color: rgba(250, 227, 156, 0.84);
  box-shadow:
    0 22px 48px rgba(0, 0, 0, 0.34),
    0 0 20px rgba(211, 178, 91, 0.2);
}

.room-page__player-card--self {
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.16), transparent 52%),
    linear-gradient(180deg, rgba(20, 44, 34, 0.94), rgba(8, 19, 15, 0.96));
}

.room-page__avatar {
  width: clamp(68px, 18vw, 92px);
  aspect-ratio: 1;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background:
    radial-gradient(circle at 30% 30%, rgba(211, 178, 91, 0.2), transparent 55%),
    rgba(5, 12, 10, 0.88);
  border: 2px solid rgba(211, 178, 91, 0.72);
}

.room-page__avatar img {
  width: 42%;
  height: 42%;
  object-fit: contain;
}

.room-page__nickname {
  max-width: 100%;
  color: #f2efe8;
  font-size: clamp(0.98rem, 3.8vw, 1.18rem);
  font-weight: 700;
  text-align: center;
  word-break: break-word;
}

.room-page__nickname--self,
.room-page__nickname--opponent {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}

.room-page__bot-badge {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(250, 227, 156, 0.5);
  background: rgba(211, 178, 91, 0.16);
  color: #fae39c;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  line-height: 1.2;
}

.room-page__bot-action {
  padding: 8px 14px;
  border-radius: 12px;
  border: 1px solid rgba(211, 178, 91, 0.44);
  background: linear-gradient(180deg, rgba(31, 52, 40, 0.94), rgba(10, 22, 17, 0.96));
  color: #fae39c;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 160ms ease, transform 160ms ease, filter 160ms ease;
}

.room-page__bot-action:hover {
  transform: translateY(-1px);
  border-color: rgba(250, 227, 156, 0.7);
  filter: brightness(1.06);
}

.room-page__bot-action--remove {
  padding: 6px 12px;
  border-color: rgba(242, 239, 232, 0.22);
  background: rgba(242, 239, 232, 0.06);
  color: rgba(244, 239, 226, 0.82);
  font-size: 0.76rem;
}

.room-page__bot-note {
  grid-column: 1 / -1;
  justify-self: center;
  margin: 0;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.26);
  background: rgba(9, 20, 16, 0.78);
  color: rgba(243, 216, 141, 0.88);
  font-size: 0.76rem;
  font-weight: 700;
}

.room-page__self-badge {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  background: #1b5a43;
  color: #eff8f2;
  font-size: 0.82rem;
  line-height: 1;
}

.room-page__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(242, 239, 232, 0.06);
  border: 1px solid rgba(211, 178, 91, 0.16);
  color: rgba(244, 239, 226, 0.72);
  font-size: 0.78rem;
  font-weight: 700;
}

.room-page__status--ready {
  background: rgba(211, 178, 91, 0.18);
  border-color: rgba(250, 227, 156, 0.52);
  color: #fae39c;
}

.room-page__status--waiting {
  background: rgba(242, 239, 232, 0.03);
}

.room-page__status img {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.room-page__actions {
  display: grid;
  gap: 12px;
}

.room-page__error {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  color: #ffd4c7;
  background: rgba(117, 36, 22, 0.3);
  border: 1px solid rgba(209, 97, 70, 0.34);
  text-align: center;
}

.room-page__notice {
  position: absolute;
  top: clamp(18px, 5vh, 44px);
  left: 50%;
  z-index: 5;
  transform: translateX(-50%);
  max-width: min(calc(100vw - 32px), 420px);
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.42);
  color: #f7eed3;
  background:
    linear-gradient(180deg, rgba(47, 38, 18, 0.96), rgba(12, 24, 20, 0.96)),
    rgba(12, 24, 20, 0.92);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.32);
  font-size: clamp(0.86rem, 2.8vw, 0.96rem);
  font-weight: 700;
  text-align: center;
  pointer-events: none;
}

.room-notice-enter-active,
.room-notice-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.room-notice-enter-from,
.room-notice-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

.room-page__fallback {
  min-height: auto;
  justify-items: center;
  align-content: center;
  grid-template-rows: auto auto;
}

.room-page__overlay {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(4, 9, 8, 0.74);
  backdrop-filter: blur(8px);
}

.room-page__countdown-modal {
  width: min(100%, 360px);
  display: grid;
  gap: 18px;
  justify-items: center;
  padding: 28px 22px 22px;
  border-radius: 28px;
  border: 1px solid rgba(211, 178, 91, 0.4);
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.12), transparent 46%),
    rgba(11, 21, 18, 0.96);
  box-shadow: 0 28px 60px rgba(0, 0, 0, 0.34);
}

.room-page__countdown-title {
  color: #f2efe8;
  font-size: 1.12rem;
  font-weight: 700;
}

.room-page__countdown-value {
  color: #f3d88d;
  font-size: clamp(3.4rem, 16vw, 5rem);
  line-height: 1;
}

@media (min-width: 720px) {
  .room-page {
    padding-left: 24px;
    padding-right: 24px;
  }

  .room-page__shell {
    gap: 22px;
  }

  .room-page__actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
