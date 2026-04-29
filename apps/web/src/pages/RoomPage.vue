<script setup lang="ts">
import { RoomStatus } from "@cunning-card/shared";
import { computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import AppButton from "../components/base/AppButton.vue";
import iconCancelReady from "../assets/game/icons/icon_cancel_ready.svg";
import iconReady from "../assets/game/icons/icon_ready.svg";
import iconUser from "../assets/game/icons/icon_user.svg";
import tableBgMain from "../assets/game/table/table_bg_main.webp";
import { buildRealtimeIdentity, normalizeRoomCode } from "../services/realtime";
import { useAuthStore } from "../stores/auth";
import { useConnectionStore } from "../stores/connection";
import { useRoomStore } from "../stores/room";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const connectionStore = useConnectionStore();
const roomStore = useRoomStore();

const hasConnectedOpponent = computed(() => roomStore.opponentPlayer?.isConnected ?? false);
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

async function handleLeave() {
  connectionStore.leaveRoom();
  await router.push({ name: "landing" });
}

async function handleBackToLanding() {
  await router.push({ name: "landing" });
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
  <main class="room-page" :style="{ '--room-bg': `url(${tableBgMain})` }">
    <section v-if="roomStore.roomState" class="room-page__shell">
      <header class="room-page__header">
        <p class="room-page__title">CUNNING CARD</p>
        <p class="room-page__room-code">
          <span>房间号</span>
          <strong>{{ roomStore.roomCode || "------" }}</strong>
        </p>
      </header>

      <section class="room-page__players">
        <Transition name="room-notice">
          <div v-if="roomStore.roomNoticeMessage" class="room-page__notice">
            {{ roomStore.roomNoticeMessage }}
          </div>
        </Transition>

        <article class="room-page__player-card">
          <div v-if="roomStore.opponentPlayer" class="room-page__avatar">
            <img :src="iconUser" alt="" />
          </div>
          <p class="room-page__nickname">
            {{ displayName(roomStore.opponentPlayer?.displayName) }}
          </p>
          <div
            class="room-page__status"
            :class="{ 'room-page__status--waiting': !roomStore.opponentPlayer }"
          >
            <img :src="statusIcon(roomStore.opponentPlayer?.isReady)" alt="" />
          </div>
        </article>

        <article class="room-page__player-card room-page__player-card--self">
          <div class="room-page__avatar">
            <img :src="iconUser" alt="" />
          </div>
          <p class="room-page__nickname room-page__nickname--self">
            <span>{{ displayName(roomStore.localPlayer?.displayName) }}</span>
            <span class="room-page__self-badge">我</span>
          </p>
          <div class="room-page__status">
            <img :src="statusIcon(roomStore.localPlayer?.isReady)" alt="" />
          </div>
        </article>
      </section>

      <section class="room-page__actions">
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
    linear-gradient(180deg, rgba(4, 10, 8, 0.84), rgba(4, 10, 8, 0.94)),
    radial-gradient(circle at top, rgba(211, 178, 91, 0.16), transparent 36%),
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
  display: grid;
  justify-items: center;
  gap: clamp(8px, 2vh, 12px);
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
  display: grid;
  justify-items: center;
  gap: 4px;
}

.room-page__room-code span {
  color: rgba(242, 239, 232, 0.68);
  font-size: clamp(0.75rem, 2vw, 0.84rem);
  letter-spacing: 0.08em;
}

.room-page__room-code strong {
  color: #f2efe8;
  font-size: clamp(1.8rem, 8vw, 3.2rem);
  font-weight: 700;
  letter-spacing: 0.16em;
}

.room-page__players {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(12px, 3vw, 24px);
  align-items: stretch;
}

.room-page__player-card {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: clamp(12px, 2vh, 18px);
  min-height: clamp(170px, 26vh, 280px);
  padding: clamp(14px, 3vw, 20px) 12px;
  border-radius: clamp(16px, 3vw, 24px);
  border: 3px solid rgba(211, 178, 91, 0.88);
  background:
    linear-gradient(180deg, rgba(39, 31, 12, 0.22), rgba(8, 18, 15, 0.92)),
    rgba(7, 19, 16, 0.9);
  box-shadow:
    0 22px 48px rgba(0, 0, 0, 0.28),
    inset 0 0 0 1px rgba(255, 231, 164, 0.08);
}

.room-page__player-card--self {
  background:
    linear-gradient(180deg, rgba(68, 52, 18, 0.3), rgba(9, 18, 15, 0.94)),
    rgba(7, 19, 16, 0.9);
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

.room-page__nickname--self {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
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
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: rgba(242, 239, 232, 0.06);
}

.room-page__status--waiting {
  background: rgba(242, 239, 232, 0.03);
}

.room-page__status img {
  width: 22px;
  height: 22px;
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
