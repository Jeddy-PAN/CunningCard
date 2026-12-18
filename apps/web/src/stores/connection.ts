import type { ClientEventMap, RoomState, ServerEventMap } from "@cunning-card/shared";
import { RoomStatus } from "@cunning-card/shared";
import { Client, Room } from "colyseus.js";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

import {
  getRealtimeServerUrl,
  normalizeRoomCode,
  toRealtimeErrorMessage,
} from "../services/realtime";
import { bindRealtimeRoomEvents } from "../services/realtime-room-binder";
import {
  clearStoredRealtimeSession,
  readPersistedRealtimeSession,
  writePersistedRealtimeSession,
  type PersistedRealtimeSession,
} from "../services/realtime-session";
import { useAudioStore } from "./audio";
import { useGameStore } from "./game";
import { useRoomStore } from "./room";

type RoomJoinIdentity = {
  authId: string;
  displayName: string;
  identityType: string;
};

type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export const useConnectionStore = defineStore("connection", () => {
  const persistedSession = readPersistedRealtimeSession();
  const client = ref<Client | null>(null);
  const activeRoom = ref<Room | null>(null);
  const isConnected = ref(false);
  const isConnecting = ref(false);
  const isReconnecting = ref(false);
  const reconnectSecondsLeft = ref(0);
  const isOpponentDisconnected = ref(false);
  const lastErrorMessage = ref("");
  const reconnectionToken = ref(persistedSession?.reconnectionToken ?? "");
  const persistedRoomCode = ref(persistedSession?.roomCode ?? "");
  const persistedRoomId = ref(persistedSession?.roomId ?? "");
  const intentionalLeaveRoomIds = new Set<string>();
  let roomStartingCountdownInterval: ReturnType<typeof setInterval> | null = null;

  const currentRoomId = computed(
    () => (activeRoom.value as unknown as { roomId?: string } | null)?.roomId ?? "",
  );

  function ensureClient() {
    if (!client.value) {
      client.value = new Client(getRealtimeServerUrl());
    }

    return client.value;
  }

  function clearRoomStartingCountdown() {
    if (roomStartingCountdownInterval) {
      clearInterval(roomStartingCountdownInterval);
      roomStartingCountdownInterval = null;
    }
  }

  function startRoomStartingCountdown(initialCountdown: number) {
    const roomStore = useRoomStore();
    const audioStore = useAudioStore();

    clearRoomStartingCountdown();
    roomStore.setStartingCountdown(initialCountdown);
    if (initialCountdown > 0) {
      audioStore.playSfx("countdown_tick");
    }

    let remainingSeconds = initialCountdown;
    roomStartingCountdownInterval = setInterval(() => {
      remainingSeconds -= 1;

      if (remainingSeconds <= 0) {
        roomStore.setStartingCountdown(0);
        clearRoomStartingCountdown();
        return;
      }

      roomStore.setStartingCountdown(remainingSeconds);
      audioStore.playSfx("countdown_tick");
    }, 1000);
  }

  function setPersistedRealtimeSession(nextSession: Partial<PersistedRealtimeSession>) {
    if (typeof nextSession.reconnectionToken === "string") {
      reconnectionToken.value = nextSession.reconnectionToken;
    }

    if (typeof nextSession.roomCode === "string") {
      persistedRoomCode.value = nextSession.roomCode;
    }

    if (typeof nextSession.roomId === "string") {
      persistedRoomId.value = nextSession.roomId;
    }

    writePersistedRealtimeSession({
      reconnectionToken: reconnectionToken.value,
      roomCode: persistedRoomCode.value,
      roomId: persistedRoomId.value,
    });
  }

  function clearPersistedRealtimeSession() {
    reconnectionToken.value = "";
    persistedRoomCode.value = "";
    persistedRoomId.value = "";
    clearStoredRealtimeSession();
  }

  function waitForRoomJoined(nextRoom: Room) {
    return new Promise<ServerEventMap["server:room.joined"]>((resolve) => {
      let isResolved = false;

      nextRoom.onMessage("server:room.joined", (message: ServerEventMap["server:room.joined"]) => {
        if (isResolved) {
          return;
        }

        isResolved = true;
        resolve(message);
      });
    });
  }

  async function leaveExistingRoomContext() {
    const roomStore = useRoomStore();
    const gameStore = useGameStore();

    if (activeRoom.value) {
      intentionalLeaveRoomIds.add(activeRoom.value.roomId);
      void activeRoom.value.leave();
      resetConnectionState();
      roomStore.reset();
      gameStore.reset();
      return;
    }

    const token = reconnectionToken.value || readPersistedRealtimeSession()?.reconnectionToken;
    if (!token) {
      return;
    }

    try {
      const staleRoom = await ensureClient().reconnect(token);
      await staleRoom.leave();
    } catch {
      // Stale reconnection tokens are expected after timeout or server restart.
    } finally {
      resetConnectionState();
      roomStore.reset();
      gameStore.reset();
    }
  }

  async function attemptReconnect(token: string) {
    const roomStore = useRoomStore();
    const gameStore = useGameStore();

    if (!token || isReconnecting.value) {
      return false;
    }

    activeRoom.value = null;
    isConnected.value = false;
    isReconnecting.value = true;
    lastErrorMessage.value = "连接已断开，正在尝试重连。";
    roomStore.setError(lastErrorMessage.value);
    gameStore.pushLog(lastErrorMessage.value);

    try {
      const nextRoom = await ensureClient().reconnect(token);
      bindRoom(nextRoom, true);
      gameStore.pushLog("重连成功，已恢复对局。");
      return true;
    } catch {
      isReconnecting.value = false;
      clearPersistedRealtimeSession();
      const errorMessage = "实时连接已断开，重连失败。";
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
      return false;
    }
  }

  async function restorePersistedConnection() {
    if (activeRoom.value || isConnected.value || isConnecting.value || isReconnecting.value) {
      return false;
    }

    const storedSession = readPersistedRealtimeSession();
    if (!storedSession?.reconnectionToken) {
      return false;
    }

    setPersistedRealtimeSession(storedSession);
    return attemptReconnect(storedSession.reconnectionToken);
  }

  function bindRoom(nextRoom: Room, fromReconnect = false) {
    activeRoom.value = nextRoom;
    bindRealtimeRoomEvents(nextRoom, {
      fromReconnect,
      syncPersistedSession: setPersistedRealtimeSession,
      getFallbackReconnectionToken: () => reconnectionToken.value,
      getFallbackRoomId: () => persistedRoomId.value,
      setIsConnected: (connected) => {
        isConnected.value = connected;
      },
      setIsReconnecting: (reconnecting) => {
        isReconnecting.value = reconnecting;
      },
      setIsOpponentDisconnected: (disconnected) => {
        isOpponentDisconnected.value = disconnected;
      },
      setReconnectSecondsLeft: (seconds) => {
        reconnectSecondsLeft.value = seconds;
      },
      setLastErrorMessage: (message) => {
        lastErrorMessage.value = message;
      },
      startRoomStartingCountdown,
      clearRoomStartingCountdown,
      isCurrentRoom: (room) => activeRoom.value === room,
      consumeIntentionalLeave: (roomId) => intentionalLeaveRoomIds.delete(roomId),
      attemptReconnect,
      resetConnectionState,
    });
  }

  function seedRoomState(roomCode: string) {
    if (roomCode) {
      setPersistedRealtimeSession({ roomCode });
    }

    useRoomStore().setRoomState({
      roomId: currentRoomId.value,
      roomCode,
      roomStatus: RoomStatus.Waiting,
      players: [],
      game: null,
      rematch: null,
    } satisfies RoomState);
  }

  async function createRoom(
    identity: RoomJoinIdentity,
    options?: { withBot?: boolean },
  ): Promise<ActionResult<{ roomCode: string }>> {
    const roomStore = useRoomStore();
    isConnecting.value = true;
    roomStore.clearError();

    try {
      await leaveExistingRoomContext();

      const roomCode = normalizeRoomCode(`${Math.random().toString(36).slice(2, 8)}`);
      const nextRoom = await ensureClient().create("match", {
        ...identity,
        roomCode,
        withBot: Boolean(options?.withBot),
      });
      bindRoom(nextRoom);
      seedRoomState(roomCode);

      return {
        ok: true,
        data: {
          roomCode,
        },
      };
    } catch (error) {
      const errorMessage = toRealtimeErrorMessage(error);
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
      return {
        ok: false,
        message: errorMessage,
      };
    } finally {
      isConnecting.value = false;
    }
  }

  async function joinRoom(
    roomCode: string,
    identity: RoomJoinIdentity,
  ): Promise<ActionResult<{ roomCode: string }>> {
    const roomStore = useRoomStore();
    isConnecting.value = true;
    roomStore.clearError();

    try {
      await leaveExistingRoomContext();

      const normalizedRoomCode = normalizeRoomCode(roomCode);
      const nextRoom = await ensureClient().join("match", {
        ...identity,
        roomCode: normalizedRoomCode,
      });

      bindRoom(nextRoom);
      seedRoomState(normalizedRoomCode);

      return {
        ok: true,
        data: {
          roomCode: normalizedRoomCode,
        },
      };
    } catch (error) {
      const errorMessage = toRealtimeErrorMessage(error);
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
      return {
        ok: false,
        message: errorMessage,
      };
    } finally {
      isConnecting.value = false;
    }
  }

  async function matchmakeRoom(
    identity: RoomJoinIdentity,
  ): Promise<ActionResult<{ roomCode: string }>> {
    const roomStore = useRoomStore();
    isConnecting.value = true;
    roomStore.clearError();

    try {
      await leaveExistingRoomContext();

      const nextRoom = await ensureClient().joinOrCreate("matchmaking", identity);
      const joinedPromise = waitForRoomJoined(nextRoom);

      bindRoom(nextRoom);
      seedRoomState("");

      const joined = await joinedPromise;

      return {
        ok: true,
        data: {
          roomCode: joined.roomCode,
        },
      };
    } catch (error) {
      const errorMessage = toRealtimeErrorMessage(error);
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
      return {
        ok: false,
        message: errorMessage,
      };
    } finally {
      isConnecting.value = false;
    }
  }

  function sendRoomMessage<T extends keyof ClientEventMap>(type: T, payload: ClientEventMap[T]) {
    if (!activeRoom.value) {
      return;
    }

    activeRoom.value.send(type, payload);
  }

  function leaveRoom() {
    if (activeRoom.value) {
      intentionalLeaveRoomIds.add(activeRoom.value.roomId);
    }
    void activeRoom.value?.leave();
    resetConnectionState();
    useRoomStore().reset();
    useGameStore().reset();
  }

  function resetConnectionState() {
    clearRoomStartingCountdown();
    activeRoom.value = null;
    isConnected.value = false;
    isOpponentDisconnected.value = false;
    isReconnecting.value = false;
    reconnectSecondsLeft.value = 0;
    clearPersistedRealtimeSession();
  }

  return {
    activeRoom,
    createRoom,
    currentRoomId,
    isConnected,
    isConnecting,
    isOpponentDisconnected,
    isReconnecting,
    joinRoom,
    matchmakeRoom,
    lastErrorMessage,
    leaveRoom,
    persistedRoomCode,
    reconnectSecondsLeft,
    restorePersistedConnection,
    sendRoomMessage,
  };
});
