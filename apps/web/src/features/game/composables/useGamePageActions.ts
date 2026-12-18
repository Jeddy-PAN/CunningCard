import { DeclareType, RoundPhase } from "@cunning-card/shared";
import type { ComputedRef } from "vue";
import type { Router } from "vue-router";

import { useAudioStore } from "../../../stores/audio";
import { useConnectionStore } from "../../../stores/connection";
import { useGameStore } from "../../../stores/game";

type GamePageActionsOptions = {
  router: Router;
  canSubmitDeclare: ComputedRef<boolean>;
  canPlaySelectedCard: ComputedRef<boolean>;
  canSubmitRebuild: ComputedRef<boolean>;
  isConnectionLocked: ComputedRef<boolean>;
};

export function useGamePageActions(options: GamePageActionsOptions) {
  const audioStore = useAudioStore();
  const connectionStore = useConnectionStore();
  const gameStore = useGameStore();

  function selectCard(index: 0 | 1) {
    if (
      gameStore.currentPhase !== RoundPhase.Select ||
      gameStore.privateState?.selectedCardIndex !== null ||
      options.isConnectionLocked.value
    ) {
      return;
    }

    audioStore.playSfx("card_select");
    gameStore.setDraftSelectedCardIndex(index);
  }

  function handlePickDeclareType(declareType: DeclareType) {
    if (
      gameStore.currentPhase !== RoundPhase.Declare ||
      gameStore.privateState?.submittedDeclareType !== null ||
      options.isConnectionLocked.value
    ) {
      return;
    }

    audioStore.playSfx("ui_click");
    gameStore.setDraftDeclareType(declareType);
  }

  function handleSubmitDeclare() {
    if (!options.canSubmitDeclare.value || !gameStore.draftDeclareType) {
      return;
    }

    connectionStore.sendRoomMessage("client:game.declare", {
      declareType: gameStore.draftDeclareType,
    });
  }

  function handlePlaySelectedCard() {
    if (!options.canPlaySelectedCard.value || gameStore.draftSelectedCardIndex === null) {
      return;
    }

    connectionStore.sendRoomMessage("client:game.select_card", {
      selectedCardIndex: gameStore.draftSelectedCardIndex as 0 | 1,
    });
  }

  function handlePlayCard(index: 0 | 1) {
    selectCard(index);

    if (
      gameStore.currentPhase !== RoundPhase.Select ||
      gameStore.privateState?.selectedCardIndex !== null ||
      options.isConnectionLocked.value
    ) {
      return;
    }

    connectionStore.sendRoomMessage("client:game.select_card", {
      selectedCardIndex: index,
    });
  }

  function handleSelectRebuildCard(index: number) {
    if (options.isConnectionLocked.value) {
      return;
    }

    audioStore.playSfx("card_select");
    gameStore.toggleDraftRebuildSelectedIndex(index);
  }

  function handleSubmitRebuildHand() {
    if (!options.canSubmitRebuild.value) {
      return;
    }

    connectionStore.sendRoomMessage("client:game.rebuild_hand", {
      selectedIndexes: gameStore.draftRebuildSelectedIndexes,
    });
  }

  function handleCheck() {
    connectionStore.sendRoomMessage("client:game.check", {});
  }

  function handleCall() {
    connectionStore.sendRoomMessage("client:game.call", {});
  }

  function handleRaise(amount: number) {
    connectionStore.sendRoomMessage("client:game.raise", {
      amount,
    });
  }

  function handleFold() {
    connectionStore.sendRoomMessage("client:game.fold", {});
  }

  function handleChallenge() {
    connectionStore.sendRoomMessage("client:game.challenge", {});
  }

  async function handleBackToLanding() {
    connectionStore.leaveRoom();
    await options.router.push({ name: "landing" });
  }

  function handleRequestRematch() {
    connectionStore.sendRoomMessage("client:game.rematch", {});
  }

  function handleCancelRematch() {
    connectionStore.sendRoomMessage("client:game.cancel_rematch", {});
  }

  return {
    handleBackToLanding,
    handleCall,
    handleCancelRematch,
    handleChallenge,
    handleCheck,
    handleFold,
    handlePickDeclareType,
    handleRaise,
    handleRequestRematch,
    handleSelectRebuildCard,
    handleSubmitDeclare,
    handlePlayCard,
    handlePlaySelectedCard,
    handleSubmitRebuildHand,
    selectCard,
  };
}
