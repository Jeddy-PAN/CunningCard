import type { PlayerSeat, RoomState, RoomStatus } from "@cunning-card/shared";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

export const useRoomStore = defineStore("room", () => {
  const roomState = ref<RoomState | null>(null);
  const localSeat = ref<PlayerSeat | null>(null);
  const startingCountdown = ref<number | null>(null);
  const errorMessage = ref("");
  const roomNoticeMessage = ref("");
  let roomNoticeTimer: ReturnType<typeof setTimeout> | null = null;

  const roomCode = computed(() => roomState.value?.roomCode ?? "");
  const roomStatus = computed<RoomStatus | null>(() => roomState.value?.roomStatus ?? null);
  const players = computed(() => roomState.value?.players ?? []);
  const rematch = computed(() => roomState.value?.rematch ?? null);
  const localPlayer = computed(
    () => players.value.find((player) => player.seat === localSeat.value) ?? null,
  );
  const opponentPlayer = computed(
    () => players.value.find((player) => player.seat !== localSeat.value) ?? null,
  );
  const isLocalReady = computed(() => localPlayer.value?.isReady ?? false);

  function setRoomState(nextRoomState: RoomState | null) {
    roomState.value = nextRoomState;
  }

  function setLocalSeat(nextSeat: PlayerSeat | null) {
    localSeat.value = nextSeat;
  }

  function setStartingCountdown(nextCountdown: number | null) {
    startingCountdown.value = nextCountdown;
  }

  function setError(nextMessage: string) {
    errorMessage.value = nextMessage;
  }

  function clearError() {
    errorMessage.value = "";
  }

  function clearRoomNotice() {
    if (roomNoticeTimer) {
      clearTimeout(roomNoticeTimer);
      roomNoticeTimer = null;
    }

    roomNoticeMessage.value = "";
  }

  function setRoomNotice(nextMessage: string, durationMs = 2600) {
    clearRoomNotice();
    roomNoticeMessage.value = nextMessage;

    roomNoticeTimer = setTimeout(() => {
      roomNoticeMessage.value = "";
      roomNoticeTimer = null;
    }, durationMs);
  }

  function reset() {
    clearError();
    clearRoomNotice();
    localSeat.value = null;
    roomState.value = null;
    startingCountdown.value = null;
  }

  return {
    clearError,
    clearRoomNotice,
    errorMessage,
    isLocalReady,
    localPlayer,
    localSeat,
    opponentPlayer,
    players,
    rematch,
    reset,
    roomCode,
    roomNoticeMessage,
    roomState,
    roomStatus,
    setError,
    setLocalSeat,
    setRoomNotice,
    setRoomState,
    setStartingCountdown,
    startingCountdown,
  };
});
