import type {
  ClientEventMap,
  PlayerSeat,
  RoomState,
  ServerEventMap,
} from "@cunning-card/shared";
import { PlayerActionType, RoomStatus, RoundPhase } from "@cunning-card/shared";
import { Client, Room } from "colyseus.js";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

import {
  generateRoomCode,
  getRealtimeServerUrl,
  normalizeRoomCode,
  normalizeRoomState,
  toRealtimeErrorMessage,
} from "../services/realtime";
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

type PersistedRealtimeSession = {
  reconnectionToken: string;
  roomCode: string;
  roomId: string;
};

function findOpponentPlayer(roomState: RoomState | null, localSeat: PlayerSeat | null) {
  if (!roomState || !localSeat) {
    return null;
  }

  return roomState.players.find((player) => player.seat !== localSeat) ?? null;
}

function formatSeatLabel(seat: string, localSeat: PlayerSeat | null) {
  return seat === localSeat ? "我" : "对方";
}

function formatUserFacingSummary(summary: string, localSeat: PlayerSeat | null) {
  return summary
    .replace(/\bA 号位/g, formatSeatLabel("A", localSeat))
    .replace(/\bB 号位/g, formatSeatLabel("B", localSeat));
}

function isOpponentSeat(seat: string, localSeat: PlayerSeat | null) {
  return !!localSeat && seat !== localSeat;
}

const REALTIME_SESSION_STORAGE_KEY = "cunning-card:realtime-session";

function readPersistedRealtimeSession(): PersistedRealtimeSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawValue = window.sessionStorage.getItem(REALTIME_SESSION_STORAGE_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<PersistedRealtimeSession>;
    return {
      reconnectionToken: parsed.reconnectionToken ?? "",
      roomCode: parsed.roomCode ?? "",
      roomId: parsed.roomId ?? "",
    };
  } catch {
    window.sessionStorage.removeItem(REALTIME_SESSION_STORAGE_KEY);
    return null;
  }
}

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

  function persistRealtimeSession() {
    if (typeof window === "undefined") {
      return;
    }

    if (!reconnectionToken.value && !persistedRoomCode.value && !persistedRoomId.value) {
      window.sessionStorage.removeItem(REALTIME_SESSION_STORAGE_KEY);
      return;
    }

    window.sessionStorage.setItem(
      REALTIME_SESSION_STORAGE_KEY,
      JSON.stringify({
        reconnectionToken: reconnectionToken.value,
        roomCode: persistedRoomCode.value,
        roomId: persistedRoomId.value,
      } satisfies PersistedRealtimeSession),
    );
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

    persistRealtimeSession();
  }

  function clearPersistedRealtimeSession() {
    reconnectionToken.value = "";
    persistedRoomCode.value = "";
    persistedRoomId.value = "";
    persistRealtimeSession();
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
      gameStore.pushLog("已重新连接到当前房间。");
      return true;
    } catch {
      activeRoom.value = null;
      isConnected.value = false;
      isReconnecting.value = false;
      clearPersistedRealtimeSession();
      const errorMessage = "重连失败，请返回首页后重新进入房间。";
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
      gameStore.pushLog(errorMessage);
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
    const roomStore = useRoomStore();
    const gameStore = useGameStore();
    const audioStore = useAudioStore();
    let hasReceivedSnapshot = false;
    let trackedRoundNumber = 0;
    let roundStartChipsBySeat = new Map<PlayerSeat, number>();
    let roundResultNoticeTimeout: ReturnType<typeof setTimeout> | null = null;

    function clearRoundResultNoticeTimer() {
      if (roundResultNoticeTimeout) {
        clearTimeout(roundResultNoticeTimeout);
        roundResultNoticeTimeout = null;
      }
    }

    activeRoom.value = nextRoom;
    setPersistedRealtimeSession({
      reconnectionToken: nextRoom.reconnectionToken || reconnectionToken.value,
      roomId: nextRoom.roomId || persistedRoomId.value,
    });
    isConnected.value = true;
    isReconnecting.value = false;
    lastErrorMessage.value = "";
    roomStore.clearError();
    roomStore.setStartingCountdown(null);
    clearRoomStartingCountdown();
    if (fromReconnect) {
      reconnectSecondsLeft.value = 0;
    }

    nextRoom.onMessage("server:room.joined", (message: ServerEventMap["server:room.joined"]) => {
      roomStore.setLocalSeat(message.seat as PlayerSeat);
      roomStore.clearError();
      setPersistedRealtimeSession({
        roomCode: message.roomCode,
        roomId: nextRoom.roomId || persistedRoomId.value,
      });
    });

    nextRoom.onMessage(
      "server:room.player_joined",
      (message: ServerEventMap["server:room.player_joined"]) => {
        if (message.seat !== roomStore.localSeat) {
          roomStore.setRoomNotice(`${message.displayName}进入房间`);
        }
      },
    );

    nextRoom.onMessage(
      "server:room.player_left",
      (message: ServerEventMap["server:room.player_left"]) => {
        if (message.seat !== roomStore.localSeat) {
          roomStore.setRoomNotice(`${message.displayName}离开房间`);
        }
      },
    );

    nextRoom.onMessage("server:room.snapshot", (message: ServerEventMap["server:room.snapshot"]) => {
      const previousResolutionSummary = gameStore.gameState?.lastResolution?.summary ?? "";
      const previousRoomState = roomStore.roomState;
      const nextRoomState = normalizeRoomState(message.room);
      const localPlayer =
        nextRoomState.players.find((player) => player.sessionId === nextRoom.sessionId) ?? null;
      const nextLocalSeat = localPlayer?.seat ?? roomStore.localSeat;

      if (hasReceivedSnapshot) {
        const previousOpponent = findOpponentPlayer(previousRoomState, nextLocalSeat);
        const nextOpponent = findOpponentPlayer(nextRoomState, nextLocalSeat);

        if (!previousOpponent && nextOpponent) {
          roomStore.setRoomNotice(`${nextOpponent.displayName}进入房间`);
        }

        if (previousOpponent && !nextOpponent) {
          roomStore.setRoomNotice(`${previousOpponent.displayName}离开房间`);
        }
      }

      hasReceivedSnapshot = true;

      roomStore.setRoomState(nextRoomState);
      roomStore.setLocalSeat(nextLocalSeat ?? null);
      gameStore.setGameState(nextRoomState.game);
      if (!nextRoomState.game) {
        trackedRoundNumber = 0;
        roundStartChipsBySeat = new Map();
        clearRoundResultNoticeTimer();
        gameStore.clearRoundResultNotice();
        gameStore.setPrivateState(null);
      }

      if (
        nextRoomState.game &&
        nextRoomState.game.roundNumber !== trackedRoundNumber &&
        nextRoomState.game.phase !== RoundPhase.RoundSettled &&
        nextRoomState.game.phase !== RoundPhase.MatchFinished
      ) {
        trackedRoundNumber = nextRoomState.game.roundNumber;
        roundStartChipsBySeat = new Map(
          nextRoomState.game.players.map((player) => [
            player.seat,
            player.chips + player.currentBet,
          ]),
        );
      }

      const isFinalMatchSettlement =
        !!nextRoomState.game &&
        (nextRoomState.game.phase === RoundPhase.MatchFinished ||
          nextRoomState.roomStatus === RoomStatus.Finished ||
          nextRoomState.game.players.some((player) => player.chips <= 0));

      if (
        nextRoomState.game &&
        (nextRoomState.game.phase === RoundPhase.MatchFinished ||
          nextRoomState.roomStatus === RoomStatus.Finished)
      ) {
        clearRoundResultNoticeTimer();
        gameStore.clearRoundResultNotice();
        trackedRoundNumber = 0;
        roundStartChipsBySeat = new Map();
      }

      setPersistedRealtimeSession({
        roomCode: nextRoomState.roomCode,
        roomId: nextRoomState.roomId || nextRoom.roomId || persistedRoomId.value,
      });
      isOpponentDisconnected.value = nextRoomState.players.some(
        (player) => player.seat !== localPlayer?.seat && !player.isConnected,
      );
      if (!isOpponentDisconnected.value) {
        reconnectSecondsLeft.value = 0;
      }

      const nextResolutionSummary = nextRoomState.game?.lastResolution?.summary ?? "";
      if (nextResolutionSummary && nextResolutionSummary !== previousResolutionSummary) {
        const userFacingResolutionSummary = formatUserFacingSummary(
          nextResolutionSummary,
          nextLocalSeat,
        );
        gameStore.pushLog(userFacingResolutionSummary);

        if (!isFinalMatchSettlement && nextLocalSeat && nextRoomState.game) {
          const nextLocalGamePlayer =
            nextRoomState.game.players.find((player) => player.seat === nextLocalSeat) ?? null;
          const previousLocalGamePlayer =
            previousRoomState?.game?.players.find((player) => player.seat === nextLocalSeat) ??
            null;
          const startChips =
            roundStartChipsBySeat.get(nextLocalSeat) ??
            (previousLocalGamePlayer
              ? previousLocalGamePlayer.chips + previousLocalGamePlayer.currentBet
              : nextLocalGamePlayer?.chips ?? 0);

          if (nextLocalGamePlayer) {
            const chipDelta = nextLocalGamePlayer.chips - startChips;
            const revealedChallenge = nextRoomState.game.revealedChallengeHand;
            audioStore.playSfx(
              chipDelta > 0 ? "round_win" : chipDelta < 0 ? "round_lose" : "round_draw",
            );
            gameStore.setRoundResultNotice({
              title: chipDelta > 0 ? "本轮获胜" : chipDelta < 0 ? "本轮失利" : "本轮平局",
              chipDelta,
              localChips: nextLocalGamePlayer.chips,
              summary: userFacingResolutionSummary,
              challengeReveal: revealedChallenge
                ? {
                    targetLabel: formatSeatLabel(revealedChallenge.targetSeat, nextLocalSeat),
                    declaredType: revealedChallenge.declaredType,
                    actualDeclareType: revealedChallenge.actualDeclareType,
                    handCards: [...revealedChallenge.handCards],
                    isSuccess: revealedChallenge.isSuccess,
                  }
                : null,
            });

            clearRoundResultNoticeTimer();

            roundResultNoticeTimeout = setTimeout(() => {
              gameStore.clearRoundResultNotice();
              roundResultNoticeTimeout = null;
            }, 3000);
          }
        } else if (isFinalMatchSettlement) {
          clearRoundResultNoticeTimer();
          gameStore.clearRoundResultNotice();
        }
      }

      if (
        !(
          nextRoomState.roomStatus === RoomStatus.Readying &&
          nextRoomState.players.length === 2 &&
          nextRoomState.players.every((player) => player.isReady && player.isConnected)
        )
      ) {
        clearRoomStartingCountdown();
        roomStore.setStartingCountdown(null);
      }
    });

    nextRoom.onMessage("server:game.private_state", (message) => {
      gameStore.setPrivateState(message.privateState);
    });

    nextRoom.onMessage("server:game.round_started", () => {
      audioStore.playSfx("card_deal");
      gameStore.pushLog("新回合已开始。");
    });

    nextRoom.onMessage("server:game.player_declared", (message) => {
      audioStore.playSfx("declare");
      const seatLabel = formatSeatLabel(message.seat, roomStore.localSeat);
      const declareTypeLabel =
        message.declareType === "DOUBLE_HIGH"
          ? "双高"
          : message.declareType === "MIXED"
            ? "混合"
            : message.declareType === "DOUBLE_LOW"
            ? "双低"
              : message.declareType;
      gameStore.pushLog(`${seatLabel}已宣称 ${declareTypeLabel}。`);
      if (isOpponentSeat(message.seat, roomStore.localSeat)) {
        gameStore.setGameActionNotice(`对方已宣称${declareTypeLabel}`);
      }
    });

    nextRoom.onMessage("server:game.select_phase_started", () => {
      gameStore.pushLog("请选择一张手牌出牌。");
    });

    nextRoom.onMessage("server:game.player_selected", (message) => {
      audioStore.playSfx("card_lock");
      gameStore.pushLog(`${formatSeatLabel(message.seat, roomStore.localSeat)}已出牌。`);
      if (isOpponentSeat(message.seat, roomStore.localSeat)) {
        gameStore.setGameActionNotice("对方已选牌");
      }
    });

    nextRoom.onMessage("server:game.betting_started", () => {
      gameStore.pushLog("下注阶段已开始。");
    });

    nextRoom.onMessage("server:game.action_applied", (message) => {
      const seatLabel = formatSeatLabel(message.playerId, roomStore.localSeat);

      switch (message.action) {
        case PlayerActionType.Check:
          audioStore.playSfx("check");
          gameStore.pushLog(`${seatLabel}选择过牌。`);
          if (isOpponentSeat(message.playerId, roomStore.localSeat)) {
            gameStore.setGameActionNotice("对方过牌");
          }
          break;
        case PlayerActionType.Call:
          audioStore.playSfx("chip_bet");
          gameStore.pushLog(`${seatLabel}选择跟注 ${message.amount ?? 0}。`);
          if (isOpponentSeat(message.playerId, roomStore.localSeat)) {
            gameStore.setGameActionNotice(`对方跟注 ${message.amount ?? 0}`);
          }
          break;
        case PlayerActionType.Raise:
          audioStore.playSfx("chip_raise");
          gameStore.pushLog(`${seatLabel}选择加注 ${message.amount ?? 0}。`);
          if (isOpponentSeat(message.playerId, roomStore.localSeat)) {
            gameStore.setGameActionNotice(`对方加注 ${message.amount ?? 0}`);
          }
          break;
        case PlayerActionType.Fold:
          audioStore.playSfx("fold");
          gameStore.pushLog(`${seatLabel}选择弃牌。`);
          if (isOpponentSeat(message.playerId, roomStore.localSeat)) {
            gameStore.setGameActionNotice("对方弃牌");
          }
          break;
        default:
          break;
      }
    });

    nextRoom.onMessage("server:game.challenge_started", () => {
      audioStore.playSfx("challenge");
      gameStore.pushLog("质疑已发起，正在进行判定。");
    });

    nextRoom.onMessage("server:game.challenge_result", (message) => {
      const challengerLabel = formatSeatLabel(message.challengerId, roomStore.localSeat);
      gameStore.pushLog(
        message.result === "SUCCESS"
          ? `${challengerLabel}质疑成功。`
          : `${challengerLabel}质疑失败。`,
      );
      if (isOpponentSeat(message.challengerId, roomStore.localSeat)) {
        gameStore.setGameActionNotice(
          message.result === "SUCCESS" ? "对方质疑成功" : "对方质疑失败",
        );
      }
    });

    nextRoom.onMessage("server:game.reveal_started", () => {
      audioStore.playSfx("card_reveal");
      gameStore.pushLog("双方进入比牌揭示。");
    });

    nextRoom.onMessage("server:game.round_settled", () => {
      gameStore.pushLog("本回合已完成结算。");
    });

    nextRoom.onMessage("server:game.match_finished", () => {
      const localSeat = roomStore.localSeat;
      const localPlayer = gameStore.gameState?.players.find((player) => player.seat === localSeat);
      const opponentPlayer = gameStore.gameState?.players.find((player) => player.seat !== localSeat);
      if (localPlayer && opponentPlayer) {
        audioStore.playSfx(localPlayer.chips > opponentPlayer.chips ? "match_win" : "match_lose");
      }
      gameStore.pushLog("整局比赛已结束。");
    });

    nextRoom.onMessage("server:game.rematch_waiting", () => {
      gameStore.pushLog("已发起再来一局，正在等待另一方确认。");
    });

    nextRoom.onMessage("server:game.rematch_confirmed", () => {
      trackedRoundNumber = 0;
      roundStartChipsBySeat = new Map();
      clearRoundResultNoticeTimer();
      gameStore.clearRoundResultNotice();
      gameStore.pushLog("双方已确认，再来一局开始。");
    });

    nextRoom.onMessage("server:connection.opponent_disconnected", () => {
      isOpponentDisconnected.value = true;
      clearRoomStartingCountdown();
      roomStore.setStartingCountdown(null);
      gameStore.pushLog("对手已断线，正在等待其重连。");
    });

    nextRoom.onMessage("server:connection.opponent_reconnected", () => {
      isOpponentDisconnected.value = false;
      reconnectSecondsLeft.value = 0;
      roomStore.clearError();
      gameStore.pushLog("对手已重新连接。");
    });

    nextRoom.onMessage(
      "server:connection.reconnect_countdown",
      (message: ServerEventMap["server:connection.reconnect_countdown"]) => {
        reconnectSecondsLeft.value = message.secondsLeft;
      },
    );

    nextRoom.onMessage("server:connection.reconnect_failed", () => {
      isOpponentDisconnected.value = false;
      reconnectSecondsLeft.value = 0;
      gameStore.pushLog("对手重连超时，系统已判定本局结束。");
    });

    nextRoom.onMessage("server:room.starting", (message: ServerEventMap["server:room.starting"]) => {
      startRoomStartingCountdown(message.countdown);
      roomStore.clearError();
    });

    nextRoom.onMessage("server:error", (message: ServerEventMap["server:error"]) => {
      lastErrorMessage.value = message.message;
      roomStore.setError(message.message);
    });

    nextRoom.onLeave(() => {
      clearRoundResultNoticeTimer();
      const token = nextRoom.reconnectionToken || reconnectionToken.value;
      const isCurrentRoom = activeRoom.value === nextRoom;
      const wasIntentional = intentionalLeaveRoomIds.has(nextRoom.roomId);
      intentionalLeaveRoomIds.delete(nextRoom.roomId);

      if (!isCurrentRoom && !wasIntentional) {
        return;
      }

      if (isCurrentRoom && !wasIntentional && token) {
        void attemptReconnect(token);
        return;
      }

      const currentCode = roomStore.roomCode;
      clearRoomStartingCountdown();
      resetConnectionState();
      roomStore.reset();
      gameStore.reset();
      if (currentCode) {
        roomStore.setError("房间连接已关闭。");
      }
    });

    nextRoom.onError((_code, message) => {
      const errorMessage = message || "实时连接失败。";
      lastErrorMessage.value = errorMessage;
      roomStore.setError(errorMessage);
    });

    nextRoom.send("client:room.sync", {});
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

      const roomCode = generateRoomCode();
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
