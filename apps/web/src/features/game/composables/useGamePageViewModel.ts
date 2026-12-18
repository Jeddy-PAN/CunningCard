import { DeclareType, MIN_RAISE_AMOUNT, RoundPhase } from "@cunning-card/shared";
import { computed } from "vue";

import { useConnectionStore } from "../../../stores/connection";
import { useGameStore } from "../../../stores/game";
import { useRoomStore } from "../../../stores/room";

export function formatDeclareTypeLabel(declareType: DeclareType | null | undefined) {
  switch (declareType) {
    case DeclareType.DoubleHigh:
      return "双高";
    case DeclareType.Mixed:
      return "混合";
    case DeclareType.DoubleLow:
      return "双低";
    default:
      return "";
  }
}

export function getAvatarText(name: string | undefined) {
  const normalized = name?.trim();
  return normalized ? normalized.slice(0, 1).toUpperCase() : "玩";
}

export function useGamePageViewModel() {
  const connectionStore = useConnectionStore();
  const gameStore = useGameStore();
  const roomStore = useRoomStore();

  const localGamePlayer = computed(
    () => gameStore.gameState?.players.find((player) => player.seat === roomStore.localSeat) ?? null,
  );

  const opponentGamePlayer = computed(
    () => gameStore.gameState?.players.find((player) => player.seat !== roomStore.localSeat) ?? null,
  );

  const localHandCards = computed(() => gameStore.privateState?.handCards ?? []);
  const rebuildCards = computed(() => gameStore.privateState?.rebuildSelectableCards ?? []);
  const localBet = computed(() => localGamePlayer.value?.currentBet ?? 0);
  const opponentBet = computed(() => opponentGamePlayer.value?.currentBet ?? 0);
  const localChallengeCount = computed(() => localGamePlayer.value?.challengeCountLeft ?? 0);
  const opponentChallengeCount = computed(() => opponentGamePlayer.value?.challengeCountLeft ?? 0);
  const isAwaitingHandRebuild = computed(
    () => gameStore.privateState?.isAwaitingHandRebuild ?? false,
  );
  const rebuildKeepCount = computed(() => gameStore.privateState?.rebuildKeepCount ?? 0);
  const isMatchFinished = computed(() => gameStore.currentPhase === RoundPhase.MatchFinished);
  const isConnectionLocked = computed(
    () => connectionStore.isReconnecting || connectionStore.isOpponentDisconnected,
  );
  const isLocalTurn = computed(
    () =>
      gameStore.currentPhase === RoundPhase.Betting &&
      !!roomStore.localSeat &&
      gameStore.currentTurnSeat === roomStore.localSeat,
  );
  const betDiff = computed(() => Math.max(0, opponentBet.value - localBet.value));
  const isBetEqual = computed(() => localBet.value === opponentBet.value);

  const canCheck = computed(() => !isConnectionLocked.value && isLocalTurn.value && isBetEqual.value);
  const canCall = computed(
    () =>
      !isConnectionLocked.value &&
      isLocalTurn.value &&
      betDiff.value > 0 &&
      (localGamePlayer.value?.chips ?? 0) > 0,
  );
  const canChallenge = computed(
    () =>
      !isConnectionLocked.value &&
      isLocalTurn.value &&
      localChallengeCount.value > 0 &&
      (isBetEqual.value || (betDiff.value > 0 && (localGamePlayer.value?.chips ?? 0) >= betDiff.value)),
  );
  const canFold = computed(() => !isConnectionLocked.value && isLocalTurn.value);

  const maxRaiseAmount = computed(() => {
    if (!isLocalTurn.value || isConnectionLocked.value) {
      return 0;
    }

    const localChips = localGamePlayer.value?.chips ?? 0;
    const opponentChips = opponentGamePlayer.value?.chips ?? 0;
    return Math.max(0, Math.min(localChips - betDiff.value, opponentChips));
  });

  const canRaise = computed(() => maxRaiseAmount.value >= MIN_RAISE_AMOUNT);

  const canPickDeclare = computed(
    () =>
      !isConnectionLocked.value &&
      gameStore.currentPhase === RoundPhase.Declare &&
      !isAwaitingHandRebuild.value &&
      gameStore.privateState?.submittedDeclareType === null,
  );

  const canSubmitDeclare = computed(
    () => canPickDeclare.value && gameStore.draftDeclareType !== null,
  );

  const canPlaySelectedCard = computed(
    () =>
      !isConnectionLocked.value &&
      gameStore.currentPhase === RoundPhase.Select &&
      !isAwaitingHandRebuild.value &&
      gameStore.privateState?.selectedCardIndex === null &&
      gameStore.draftSelectedCardIndex !== null,
  );

  const canSubmitRebuild = computed(
    () =>
      !isConnectionLocked.value &&
      isAwaitingHandRebuild.value &&
      gameStore.draftRebuildSelectedIndexes.length === rebuildKeepCount.value,
  );

  const localRematchRequested = computed(
    () => !!roomStore.localSeat && (roomStore.rematch?.requestedSeats ?? []).includes(roomStore.localSeat),
  );

  const opponentRematchRequested = computed(() => {
    const opponentSeat = opponentGamePlayer.value?.seat ?? null;
    return !!opponentSeat && (roomStore.rematch?.requestedSeats ?? []).includes(opponentSeat);
  });

  const rawCountdown = computed(() => gameStore.gameState?.countdown ?? 0);
  const countdownDisplay = computed(() => {
    const countdown = rawCountdown.value;
    return countdown > 0 ? countdown : "-";
  });

  const roundNumber = computed(() => gameStore.gameState?.roundNumber ?? 0);
  const firstSeatThisRound = computed(() => gameStore.gameState?.firstSeatThisRound ?? null);
  const isLocalFirstHand = computed(
    () => !!roomStore.localSeat && firstSeatThisRound.value === roomStore.localSeat,
  );
  const isOpponentFirstHand = computed(
    () => !!opponentGamePlayer.value?.seat && firstSeatThisRound.value === opponentGamePlayer.value.seat,
  );

  const isLocalCountdownActive = computed(() => {
    if (isConnectionLocked.value || rawCountdown.value <= 0) {
      return false;
    }

    switch (gameStore.currentPhase) {
      case RoundPhase.Declare:
        return gameStore.privateState?.submittedDeclareType === null;
      case RoundPhase.Select:
        return gameStore.privateState?.selectedCardIndex === null;
      case RoundPhase.Betting:
        return isLocalTurn.value;
      case RoundPhase.Dealing:
        return isAwaitingHandRebuild.value;
      default:
        return false;
    }
  });

  const isOpponentCountdownActive = computed(() => {
    if (isConnectionLocked.value || rawCountdown.value <= 0) {
      return false;
    }

    switch (gameStore.currentPhase) {
      case RoundPhase.Declare:
        return opponentGamePlayer.value?.declaredType === null;
      case RoundPhase.Select:
        return !(opponentGamePlayer.value?.selectedCardLocked ?? false);
      case RoundPhase.Betting:
        return !isLocalTurn.value && !!gameStore.currentTurnSeat;
      case RoundPhase.Dealing:
        return !isAwaitingHandRebuild.value && !!gameStore.currentTurnSeat;
      default:
        return false;
    }
  });

  const phaseLabel = computed(() => {
    switch (gameStore.currentPhase) {
      case RoundPhase.DeclareSelect:
      case RoundPhase.Declare:
        return "宣称阶段";
      case RoundPhase.Select:
        return "暗选出牌";
      case RoundPhase.Betting:
        return "轮流下注";
      case RoundPhase.ChallengeResolving:
        return "质疑判定";
      case RoundPhase.Revealing:
        return "亮牌比大小";
      case RoundPhase.RoundSettled:
        return "回合结算";
      case RoundPhase.Dealing:
        return isAwaitingHandRebuild.value ? "重组补牌" : "发牌准备";
      case RoundPhase.MatchFinished:
        return "比赛结束";
      default:
        return "-";
    }
  });

  const centerNotice = computed(() => {
    if (connectionStore.isReconnecting) {
      return "正在尝试重新连接牌桌";
    }

    if (connectionStore.isOpponentDisconnected) {
      return connectionStore.reconnectSecondsLeft > 0
        ? `等待对手重连 ${connectionStore.reconnectSecondsLeft}s`
        : "对手暂时离桌";
    }

    switch (gameStore.currentPhase) {
      case RoundPhase.DeclareSelect:
      case RoundPhase.Declare:
        return gameStore.privateState?.submittedDeclareType !== null
          ? "已宣称 · 等待对手"
          : "请选择你的手牌宣称";
      case RoundPhase.Select:
        return gameStore.privateState?.selectedCardIndex !== null
          ? "已出牌 · 等待对手"
          : "暗选 1 张牌出战";
      case RoundPhase.Betting:
        return isLocalTurn.value ? "轮到你行动" : "等待对手表态";
      case RoundPhase.ChallengeResolving:
        return "正在核验手牌真伪";
      case RoundPhase.Revealing:
        return "双方亮牌比大小";
      case RoundPhase.RoundSettled:
        return "本回合已结算";
      case RoundPhase.Dealing:
        return isAwaitingHandRebuild.value ? "从 4 张牌中选择保留 2 张" : "正在准备下一回合";
      case RoundPhase.MatchFinished:
        return "整场对局已结束";
      default:
        return "等待对局开始";
    }
  });

  const connectionStatusText = computed(() => {
    if (connectionStore.isReconnecting) {
      return "连接已断开，正在尝试重连";
    }

    if (connectionStore.isOpponentDisconnected) {
      return connectionStore.reconnectSecondsLeft > 0
        ? `对手已断线，剩余 ${connectionStore.reconnectSecondsLeft} 秒`
        : "对手已断线";
    }

    if (roomStore.errorMessage) {
      return roomStore.errorMessage;
    }

    return "";
  });

  const localSelectedPreviewCard = computed(() => {
    const lockedIndex = gameStore.privateState?.selectedCardIndex;
    if (lockedIndex !== null && lockedIndex !== undefined) {
      return localHandCards.value[lockedIndex] ?? null;
    }

    if (gameStore.draftSelectedCardIndex !== null) {
      return localHandCards.value[gameStore.draftSelectedCardIndex] ?? null;
    }

    return null;
  });

  const opponentHasLockedCard = computed(() => opponentGamePlayer.value?.selectedCardLocked ?? false);
  const revealedSelectedCards = computed(() => gameStore.gameState?.revealedSelectedCards ?? null);
  const localRevealedPreviewCard = computed(() => {
    const localSeat = roomStore.localSeat;
    return localSeat ? revealedSelectedCards.value?.[localSeat] ?? null : null;
  });
  const opponentRevealedPreviewCard = computed(() => {
    const opponentSeat = opponentGamePlayer.value?.seat;
    return opponentSeat ? revealedSelectedCards.value?.[opponentSeat] ?? null : null;
  });
  const localPreviewCard = computed(() => localRevealedPreviewCard.value ?? localSelectedPreviewCard.value);
  const opponentPreviewCard = computed(() => opponentRevealedPreviewCard.value);
  const localDeclaredType = computed(
    () =>
      gameStore.privateState?.submittedDeclareType ??
      gameStore.draftDeclareType ??
      localGamePlayer.value?.declaredType ??
      null,
  );
  const opponentDeclaredType = computed(() => opponentGamePlayer.value?.declaredType ?? null);
  const isLocalPreviewFaceDown = computed(
    () => !localRevealedPreviewCard.value && !!localSelectedPreviewCard.value,
  );
  const isOpponentPreviewFaceDown = computed(
    () => !opponentRevealedPreviewCard.value && opponentHasLockedCard.value,
  );
  const shouldRenderOpponentPreview = computed(
    () =>
      !!opponentPreviewCard.value ||
      isOpponentPreviewFaceDown.value,
  );

  const opponentRemainingHandCount = computed(() => {
    const total = opponentGamePlayer.value?.handCount ?? 0;
    if (total <= 0) {
      return 0;
    }

    const onTable = opponentHasLockedCard.value || !!opponentRevealedPreviewCard.value ? 1 : 0;
    return Math.max(0, Math.min(2, total - onTable));
  });

  const discardCount = computed(() => gameStore.gameState?.discardCount ?? 0);
  const discardCards = computed(() => gameStore.gameState?.discardCards ?? []);
  const topDiscardCard = computed(() =>
    discardCards.value.length > 0 ? discardCards.value[discardCards.value.length - 1] ?? null : null,
  );
  const revealedChallengeHand = computed(() => gameStore.gameState?.revealedChallengeHand ?? null);

  const settlementTitle = computed(() => {
    if ((localGamePlayer.value?.chips ?? 0) > (opponentGamePlayer.value?.chips ?? 0)) {
      return "你赢了";
    }

    if ((localGamePlayer.value?.chips ?? 0) < (opponentGamePlayer.value?.chips ?? 0)) {
      return "你输了";
    }

    return "平局";
  });

  const settlementHint = computed(() => {
    if (localRematchRequested.value && opponentRematchRequested.value) {
      return "双方已确认再来一局";
    }

    if (localRematchRequested.value) {
      return "已发送再来一局请求";
    }

    if (opponentRematchRequested.value) {
      return "对手希望再来一局";
    }

    return "可选择再来一局或离开";
  });

  const countdownProgressOffset = computed(
    () => (1 - rawCountdown.value / 15) * 301.59,
  );
  const countdownProgressColor = computed(() =>
    rawCountdown.value <= 5 ? "#ff5c5c" : "#f3d88d",
  );

  return {
    betDiff,
    canCall,
    canChallenge,
    canCheck,
    canFold,
    canPickDeclare,
    canRaise,
    canSubmitDeclare,
    canPlaySelectedCard,
    canSubmitRebuild,
    centerNotice,
    connectionStatusText,
    countdownDisplay,
    countdownProgressColor,
    countdownProgressOffset,
    discardCards,
    discardCount,
    firstSeatThisRound,
    isAwaitingHandRebuild,
    isBetEqual,
    isConnectionLocked,
    isLocalCountdownActive,
    isLocalFirstHand,
    isLocalPreviewFaceDown,
    isLocalTurn,
    isMatchFinished,
    isOpponentCountdownActive,
    isOpponentFirstHand,
    isOpponentPreviewFaceDown,
    localBet,
    localChallengeCount,
    localDeclaredType,
    localGamePlayer,
    localHandCards,
    localPreviewCard,
    localRematchRequested,
    localRevealedPreviewCard,
    localSelectedPreviewCard,
    opponentBet,
    opponentChallengeCount,
    opponentDeclaredType,
    opponentGamePlayer,
    opponentHasLockedCard,
    opponentPreviewCard,
    opponentRemainingHandCount,
    opponentRematchRequested,
    opponentRevealedPreviewCard,
    phaseLabel,
    rawCountdown,
    maxRaiseAmount,
    rebuildCards,
    rebuildKeepCount,
    revealedChallengeHand,
    roundNumber,
    settlementHint,
    settlementTitle,
    shouldRenderOpponentPreview,
    topDiscardCard,
  };
}
