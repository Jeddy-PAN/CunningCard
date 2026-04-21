import { DeclareType, RoundPhase } from "@cunning-card/shared";
import type { ComputedRef } from "vue";
import type { Router } from "vue-router";

import { useConnectionStore } from "../../../stores/connection";
import { useGameStore } from "../../../stores/game";

type GamePageActionsOptions = {
  router: Router;
  canSubmitDeclare: ComputedRef<boolean>;
  canSubmitRebuild: ComputedRef<boolean>;
  isConnectionLocked: ComputedRef<boolean>;
};

export function useGamePageActions(options: GamePageActionsOptions) {
  const connectionStore = useConnectionStore();
  const gameStore = useGameStore();

  function selectCard(index: 0 | 1) {
    if (
      gameStore.currentPhase !== RoundPhase.DeclareSelect ||
      gameStore.privateState?.selectedCardIndex !== null ||
      options.isConnectionLocked.value
    ) {
      return;
    }

    gameStore.setDraftSelectedCardIndex(index);
  }

  function handlePickDeclareType(declareType: DeclareType) {
    if (
      gameStore.currentPhase !== RoundPhase.DeclareSelect ||
      gameStore.privateState?.selectedCardIndex !== null ||
      options.isConnectionLocked.value
    ) {
      return;
    }

    gameStore.setDraftDeclareType(declareType);
  }

  function handleSubmitDeclare() {
    if (!options.canSubmitDeclare.value || !gameStore.draftDeclareType) {
      return;
    }

    connectionStore.sendRoomMessage("client:game.declare_and_select", {
      declareType: gameStore.draftDeclareType,
      selectedCardIndex: gameStore.draftSelectedCardIndex as 0 | 1,
    });
  }

  function handleSelectRebuildCard(index: number) {
    if (options.isConnectionLocked.value) {
      return;
    }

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
    handleSubmitRebuildHand,
    selectCard,
  };
}
