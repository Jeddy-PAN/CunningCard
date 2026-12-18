import type { DeclareType, GamePrivateState, GameState } from "@cunning-card/shared";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

export type ChallengeRevealNotice = {
  targetLabel: string;
  declaredType: DeclareType;
  actualDeclareType: DeclareType;
  handCards: string[];
  isSuccess: boolean;
};

export type GameLogEntry = {
  id: number;
  text: string;
};

export type RoundResultNotice = {
  title: string;
  chipDelta: number;
  localChips: number;
  summary: string;
  challengeReveal?: ChallengeRevealNotice | null;
};

export const useGameStore = defineStore("game", () => {
  const gameState = ref<GameState | null>(null);
  const privateState = ref<GamePrivateState | null>(null);
  const draftDeclareType = ref<DeclareType | null>(null);
  const draftSelectedCardIndex = ref<0 | 1 | null>(null);
  const draftRebuildSelectedIndexes = ref<number[]>([]);
  const latestLogEntries = ref<GameLogEntry[]>([]);
  const roundResultNotice = ref<RoundResultNotice | null>(null);
  const gameActionNoticeMessage = ref("");
  let nextLogId = 1;
  let gameActionNoticeTimer: ReturnType<typeof setTimeout> | null = null;

  const currentPhase = computed(() => gameState.value?.phase ?? null);
  const currentTurnSeat = computed(() => gameState.value?.currentTurnSeat ?? null);
  const pot = computed(() => gameState.value?.pot ?? 0);

  function setGameState(nextGameState: GameState | null) {
    gameState.value = nextGameState;
  }

  function setPrivateState(nextPrivateState: GamePrivateState | null) {
    const previousRebuildCards = privateState.value?.rebuildSelectableCards.join("|") ?? "";
    const previousHandCards = privateState.value?.handCards.join("|") ?? "";
    privateState.value = nextPrivateState;

    if (!nextPrivateState) {
      draftDeclareType.value = null;
      draftSelectedCardIndex.value = null;
      draftRebuildSelectedIndexes.value = [];
      return;
    }

    // Keep local draft choices until the server confirms submission.
    if (nextPrivateState.submittedDeclareType !== null) {
      draftDeclareType.value = nextPrivateState.submittedDeclareType;
    } else {
      draftDeclareType.value = null;
    }

    if (nextPrivateState.selectedCardIndex !== null) {
      draftSelectedCardIndex.value = nextPrivateState.selectedCardIndex;
    } else if (nextPrivateState.handCards.join("|") !== previousHandCards) {
      draftSelectedCardIndex.value = null;
    }

    const nextRebuildCards = nextPrivateState.rebuildSelectableCards.join("|");
    if (!nextPrivateState.isAwaitingHandRebuild) {
      draftRebuildSelectedIndexes.value = [];
    } else if (nextRebuildCards !== previousRebuildCards) {
      draftRebuildSelectedIndexes.value = [];
    }
  }

  function setDraftDeclareType(nextDeclareType: DeclareType | null) {
    draftDeclareType.value = nextDeclareType;
  }

  function setDraftSelectedCardIndex(nextIndex: 0 | 1 | null) {
    draftSelectedCardIndex.value = nextIndex;
  }

  function toggleDraftRebuildSelectedIndex(index: number) {
    if (!privateState.value?.isAwaitingHandRebuild) {
      return;
    }

    if (draftRebuildSelectedIndexes.value.includes(index)) {
      draftRebuildSelectedIndexes.value = draftRebuildSelectedIndexes.value.filter(
        (item) => item !== index,
      );
      return;
    }

    if (draftRebuildSelectedIndexes.value.length >= (privateState.value.rebuildKeepCount || 0)) {
      return;
    }

    draftRebuildSelectedIndexes.value = [...draftRebuildSelectedIndexes.value, index].sort(
      (left, right) => left - right,
    );
  }

  function clearDraftRebuildSelectedIndexes() {
    draftRebuildSelectedIndexes.value = [];
  }

  function pushLog(entry: string) {
    latestLogEntries.value = [{ id: nextLogId, text: entry }, ...latestLogEntries.value].slice(
      0,
      60,
    );
    nextLogId += 1;
  }

  function setRoundResultNotice(nextNotice: RoundResultNotice) {
    roundResultNotice.value = nextNotice;
  }

  function clearRoundResultNotice() {
    roundResultNotice.value = null;
  }

  function clearGameActionNotice() {
    if (gameActionNoticeTimer) {
      clearTimeout(gameActionNoticeTimer);
      gameActionNoticeTimer = null;
    }

    gameActionNoticeMessage.value = "";
  }

  function setGameActionNotice(nextMessage: string, durationMs = 2200) {
    clearGameActionNotice();
    gameActionNoticeMessage.value = nextMessage;

    gameActionNoticeTimer = setTimeout(() => {
      gameActionNoticeMessage.value = "";
      gameActionNoticeTimer = null;
    }, durationMs);
  }

  function reset() {
    clearGameActionNotice();
    gameState.value = null;
    privateState.value = null;
    draftDeclareType.value = null;
    draftSelectedCardIndex.value = null;
    draftRebuildSelectedIndexes.value = [];
    latestLogEntries.value = [];
    roundResultNotice.value = null;
  }

  return {
    currentPhase,
    currentTurnSeat,
    draftDeclareType,
    draftRebuildSelectedIndexes,
    draftSelectedCardIndex,
    gameState,
    gameActionNoticeMessage,
    latestLogEntries,
    pot,
    privateState,
    roundResultNotice,
    pushLog,
    reset,
    clearGameActionNotice,
    clearRoundResultNotice,
    clearDraftRebuildSelectedIndexes,
    setDraftDeclareType,
    setDraftSelectedCardIndex,
    setGameActionNotice,
    setRoundResultNotice,
    toggleDraftRebuildSelectedIndex,
    setGameState,
    setPrivateState,
  };
});
