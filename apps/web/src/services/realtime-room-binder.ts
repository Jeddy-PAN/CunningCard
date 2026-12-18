import type { PlayerSeat, ServerEventMap } from "@cunning-card/shared";
import { PlayerActionType, RoomStatus, RoundPhase } from "@cunning-card/shared";
import type { Room } from "colyseus.js";

import { useAudioStore } from "../stores/audio";
import { useGameStore } from "../stores/game";
import { useRoomStore } from "../stores/room";
import { normalizeRoomState } from "./realtime";
import {
  findOpponentPlayer,
  formatSeatLabel,
  formatUserFacingSummary,
  isOpponentSeat,
  type PersistedRealtimeSession,
} from "./realtime-session";

export type BindRealtimeRoomCallbacks = {
  fromReconnect?: boolean;
  syncPersistedSession: (nextSession: Partial<PersistedRealtimeSession>) => void;
  getFallbackReconnectionToken: () => string;
  getFallbackRoomId: () => string;
  setIsConnected: (connected: boolean) => void;
  setIsReconnecting: (reconnecting: boolean) => void;
  setIsOpponentDisconnected: (disconnected: boolean) => void;
  setReconnectSecondsLeft: (seconds: number) => void;
  setLastErrorMessage: (message: string) => void;
  startRoomStartingCountdown: (countdown: number) => void;
  clearRoomStartingCountdown: () => void;
  isCurrentRoom: (room: Room) => boolean;
  consumeIntentionalLeave: (roomId: string) => boolean;
  attemptReconnect: (token: string) => Promise<boolean>;
  resetConnectionState: () => void;
};

export function bindRealtimeRoomEvents(nextRoom: Room, callbacks: BindRealtimeRoomCallbacks) {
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

  callbacks.syncPersistedSession({
    reconnectionToken: nextRoom.reconnectionToken || callbacks.getFallbackReconnectionToken(),
    roomId: nextRoom.roomId || callbacks.getFallbackRoomId(),
  });
  callbacks.setIsConnected(true);
  callbacks.setIsReconnecting(false);
  callbacks.setLastErrorMessage("");
  roomStore.clearError();
  roomStore.setStartingCountdown(null);
  callbacks.clearRoomStartingCountdown();
  if (callbacks.fromReconnect) {
    callbacks.setReconnectSecondsLeft(0);
  }

  nextRoom.onMessage("server:room.joined", (message: ServerEventMap["server:room.joined"]) => {
    roomStore.setLocalSeat(message.seat as PlayerSeat);
    roomStore.clearError();
    callbacks.syncPersistedSession({
      roomCode: message.roomCode,
      roomId: nextRoom.roomId || callbacks.getFallbackRoomId(),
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

    callbacks.syncPersistedSession({
      reconnectionToken:
        nextRoom.reconnectionToken || callbacks.getFallbackReconnectionToken(),
      roomCode: nextRoomState.roomCode,
      roomId: nextRoomState.roomId || nextRoom.roomId || callbacks.getFallbackRoomId(),
    });
    const opponentDisconnected = nextRoomState.players.some(
      (player) => player.seat !== localPlayer?.seat && !player.isConnected,
    );
    callbacks.setIsOpponentDisconnected(opponentDisconnected);
    if (!opponentDisconnected) {
      callbacks.setReconnectSecondsLeft(0);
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
          previousRoomState?.game?.players.find((player) => player.seat === nextLocalSeat) ?? null;
        const startChips =
          roundStartChipsBySeat.get(nextLocalSeat) ??
          (previousLocalGamePlayer
            ? previousLocalGamePlayer.chips + previousLocalGamePlayer.currentBet
            : (nextLocalGamePlayer?.chips ?? 0));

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

          roundResultNoticeTimeout = setTimeout(
            () => {
              gameStore.clearRoundResultNotice();
              roundResultNoticeTimeout = null;
            },
            revealedChallenge ? 4200 : 3000,
          );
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
      callbacks.clearRoomStartingCountdown();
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
    callbacks.setIsOpponentDisconnected(true);
    callbacks.clearRoomStartingCountdown();
    roomStore.setStartingCountdown(null);
    gameStore.pushLog("对手已断线，正在等待其重连。");
  });

  nextRoom.onMessage("server:connection.opponent_reconnected", () => {
    callbacks.setIsOpponentDisconnected(false);
    callbacks.setReconnectSecondsLeft(0);
    roomStore.clearError();
    gameStore.pushLog("对手已重新连接。");
  });

  nextRoom.onMessage(
    "server:connection.reconnect_countdown",
    (message: ServerEventMap["server:connection.reconnect_countdown"]) => {
      callbacks.setReconnectSecondsLeft(message.secondsLeft);
    },
  );

  nextRoom.onMessage("server:connection.reconnect_failed", () => {
    callbacks.setIsOpponentDisconnected(false);
    callbacks.setReconnectSecondsLeft(0);
    gameStore.pushLog("对手重连超时，系统已判定本局结束。");
  });

  nextRoom.onMessage("server:room.starting", (message: ServerEventMap["server:room.starting"]) => {
    callbacks.startRoomStartingCountdown(message.countdown);
    roomStore.clearError();
  });

  nextRoom.onMessage("server:error", (message: ServerEventMap["server:error"]) => {
    callbacks.setLastErrorMessage(message.message);
    roomStore.setError(message.message);
  });

  nextRoom.onLeave(() => {
    clearRoundResultNoticeTimer();
    const token = nextRoom.reconnectionToken || callbacks.getFallbackReconnectionToken();
    const isCurrent = callbacks.isCurrentRoom(nextRoom);
    const wasIntentional = callbacks.consumeIntentionalLeave(nextRoom.roomId);

    if (!isCurrent && !wasIntentional) {
      return;
    }

    if (isCurrent && !wasIntentional && token) {
      void callbacks.attemptReconnect(token);
      return;
    }

    const currentCode = roomStore.roomCode;
    callbacks.clearRoomStartingCountdown();
    callbacks.resetConnectionState();
    roomStore.reset();
    gameStore.reset();
    if (currentCode) {
      roomStore.setError("房间连接已关闭。");
    }
  });

  nextRoom.onError((_code, message) => {
    const errorMessage = message || "实时连接失败。";
    callbacks.setLastErrorMessage(errorMessage);
    roomStore.setError(errorMessage);
  });

  nextRoom.send("client:room.sync", {});
}
