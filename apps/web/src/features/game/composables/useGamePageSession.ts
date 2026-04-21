import { computed, onBeforeUnmount, onMounted } from "vue";
import type { RouteLocationNormalizedLoaded } from "vue-router";

import { buildRealtimeIdentity, normalizeRoomCode } from "../../../services/realtime";
import { useAuthStore } from "../../../stores/auth";
import { useConnectionStore } from "../../../stores/connection";
import { useGameStore } from "../../../stores/game";
import { useRoomStore } from "../../../stores/room";

export function useGamePageSession(route: RouteLocationNormalizedLoaded) {
  const authStore = useAuthStore();
  const connectionStore = useConnectionStore();
  const gameStore = useGameStore();
  const roomStore = useRoomStore();

  let syncRetryTimer: ReturnType<typeof setInterval> | null = null;
  let syncRetryCount = 0;

  const fallbackRoomCode = computed(() =>
    normalizeRoomCode(
      (typeof route.params.matchId === "string" ? route.params.matchId : "") ||
        roomStore.roomCode ||
        connectionStore.persistedRoomCode,
    ),
  );

  function clearSyncRetryTimer() {
    if (!syncRetryTimer) {
      return;
    }

    clearInterval(syncRetryTimer);
    syncRetryTimer = null;
  }

  function requestRoomSync() {
    if (!connectionStore.isConnected || !connectionStore.activeRoom) {
      return;
    }

    connectionStore.sendRoomMessage("client:room.sync", {});
  }

  function startSyncRecoveryLoop() {
    clearSyncRetryTimer();
    syncRetryCount = 0;

    syncRetryTimer = setInterval(() => {
      const hasCompleteContext =
        !!roomStore.roomState &&
        !!gameStore.gameState &&
        !!gameStore.privateState &&
        roomStore.players.length === 2;

      if (hasCompleteContext || syncRetryCount >= 6) {
        clearSyncRetryTimer();
        return;
      }

      syncRetryCount += 1;
      requestRoomSync();
    }, 500);
  }

  async function ensureGameContextFromRoute() {
    if (connectionStore.isConnected && connectionStore.activeRoom) {
      requestRoomSync();
      startSyncRecoveryLoop();
      return;
    }

    const restored = await connectionStore.restorePersistedConnection();
    if (restored && connectionStore.isConnected && connectionStore.activeRoom) {
      requestRoomSync();
      startSyncRecoveryLoop();
      return;
    }

    if (!authStore.currentUser) {
      await authStore.bootstrap();
    }

    if (!fallbackRoomCode.value || !authStore.currentUser) {
      return;
    }

    const result = await connectionStore.joinRoom(
      fallbackRoomCode.value,
      buildRealtimeIdentity(authStore.currentUser),
    );

    if (!result.ok) {
      roomStore.setError(result.message);
      return;
    }

    requestRoomSync();
    startSyncRecoveryLoop();
  }

  onMounted(() => {
    void ensureGameContextFromRoute();
  });

  onBeforeUnmount(() => {
    clearSyncRetryTimer();
  });

  return {
    fallbackRoomCode,
  };
}
