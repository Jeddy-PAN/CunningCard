import { DeclareType, FIXED_BET_OPTIONS, RoundPhase } from "@cunning-card/shared";
import { computed } from "vue";

import chip1 from "../../../assets/game/chips/chip_1.png";
import chip10 from "../../../assets/game/chips/chip_10.png";
import chip5 from "../../../assets/game/chips/chip_5.png";
import chip50 from "../../../assets/game/chips/chip_50.png";
import { useConnectionStore } from "../../../stores/connection";
import { useGameStore } from "../../../stores/game";
import { useRoomStore } from "../../../stores/room";

const CHIP_ASSETS = [
  { value: 50, src: chip50 },
  { value: 10, src: chip10 },
  { value: 5, src: chip5 },
  { value: 1, src: chip1 },
];

function buildChipStack(amount: number) {
  let remaining = Math.max(0, Math.trunc(amount));
  const chips: Array<{ key: string; src: string }> = [];

  for (const chip of CHIP_ASSETS) {
    while (remaining >= chip.value && chips.length < 8) {
      chips.push({
        key: `${chip.value}-${chips.length}`,
        src: chip.src,
      });
      remaining -= chip.value;
    }
  }

  return chips;
}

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

  const availableRaiseOptions = computed(() => {
    if (!isLocalTurn.value || isConnectionLocked.value) {
      return [];
    }

    const chips = localGamePlayer.value?.chips ?? 0;
    const maxRaiseAmount = Math.max(0, chips - betDiff.value);
    return FIXED_BET_OPTIONS.filter((option) => option <= maxRaiseAmount);
  });

  const maxRaiseAmount = computed(() => {
    if (!isLocalTurn.value || isConnectionLocked.value) {
      return 0;
    }

    return Math.max(0, (localGamePlayer.value?.chips ?? 0) - betDiff.value);
  });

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

  const countdownDisplay = computed(() => {
    const countdown = gameStore.gameState?.countdown ?? 0;
    return countdown > 0 ? countdown : "-";
  });

  const phaseLabel = computed(() => {
    switch (gameStore.currentPhase) {
      case RoundPhase.DeclareSelect:
      case RoundPhase.Declare:
        return "宣称阶段";
      case RoundPhase.Select:
        return "出牌阶段";
      case RoundPhase.Betting:
        return "下注阶段";
      case RoundPhase.ChallengeResolving:
        return "质疑判定";
      case RoundPhase.Revealing:
        return "公开比牌";
      case RoundPhase.RoundSettled:
        return "回合结算";
      case RoundPhase.Dealing:
        return isAwaitingHandRebuild.value ? "补牌阶段" : "发牌阶段";
      case RoundPhase.MatchFinished:
        return "比赛结束";
      default:
        return "-";
    }
  });

  const centerNotice = computed(() => {
    if (connectionStore.isReconnecting) {
      return "正在重连";
    }

    if (connectionStore.isOpponentDisconnected) {
      return connectionStore.reconnectSecondsLeft > 0
        ? `对手断线 ${connectionStore.reconnectSecondsLeft}s`
        : "对手断线";
    }

    switch (gameStore.currentPhase) {
      case RoundPhase.DeclareSelect:
      case RoundPhase.Declare:
        return gameStore.privateState?.submittedDeclareType !== null
          ? "等待对手宣称"
          : "选择宣称";
      case RoundPhase.Select:
        return gameStore.privateState?.selectedCardIndex !== null
          ? "等待对手出牌"
          : "选择一张牌出牌";
      case RoundPhase.Betting:
        return isLocalTurn.value ? "轮到你行动" : "等待对手行动";
      case RoundPhase.ChallengeResolving:
        return "正在判定";
      case RoundPhase.Revealing:
        return "正在公开";
      case RoundPhase.RoundSettled:
        return "本回合已结算";
      case RoundPhase.Dealing:
        return isAwaitingHandRebuild.value ? "选择保留手牌" : "准备下一回合";
      case RoundPhase.MatchFinished:
        return "整场对局已结束";
      default:
        return "等待开始";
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
      isOpponentPreviewFaceDown.value ||
      gameStore.currentPhase === RoundPhase.Select,
  );

  const discardCount = computed(() => gameStore.gameState?.discardCount ?? 0);
  const potChips = computed(() => buildChipStack(gameStore.pot));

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
    () => (1 - (gameStore.gameState?.countdown ?? 0) / 15) * 301.59,
  );
  const countdownProgressColor = computed(() =>
    (gameStore.gameState?.countdown ?? 0) <= 5 ? "#ff5c5c" : "#f3d88d",
  );

  return {
    availableRaiseOptions,
    canCall,
    canChallenge,
    canCheck,
    canFold,
    canPickDeclare,
    canSubmitDeclare,
    canPlaySelectedCard,
    canSubmitRebuild,
    centerNotice,
    connectionStatusText,
    countdownDisplay,
    countdownProgressColor,
    countdownProgressOffset,
    discardCount,
    isAwaitingHandRebuild,
    isBetEqual,
    isConnectionLocked,
    isLocalPreviewFaceDown,
    isLocalTurn,
    isMatchFinished,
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
    opponentDeclaredType,
    opponentGamePlayer,
    opponentHasLockedCard,
    opponentPreviewCard,
    opponentRematchRequested,
    opponentRevealedPreviewCard,
    phaseLabel,
    potChips,
    maxRaiseAmount,
    rebuildCards,
    rebuildKeepCount,
    settlementHint,
    settlementTitle,
    shouldRenderOpponentPreview,
  };
}
