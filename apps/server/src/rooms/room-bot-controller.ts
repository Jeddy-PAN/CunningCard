import {
  DeclareType,
  RoundPhase,
  type GamePrivateState,
  type GameState,
  type InGamePlayerState,
  type PlayerSeat,
} from "@cunning-card/shared";

import {
  decideBotBettingAction,
  decideBotDeclare,
  decideBotRebuildHand,
  decideBotSelectCard,
} from "./ai-opponent.js";
import { getOpponentSeat } from "./game-rules.js";
import type { ActingContext, RuntimePlayer } from "./match-room.types.js";

export interface BotHostContext {
  getGameState(): GameState | null;
  hasPendingReconnect(): boolean;
  getBotPlayer(): RuntimePlayer | null;
  getGamePlayer(seat: PlayerSeat): InGamePlayerState | null;
  getPrivateStateBySeat(seat: PlayerSeat): GamePrivateState | null;
  getRematchRequestedSeats(): Set<PlayerSeat>;
  addRematchSeat(seat: PlayerSeat): void;
  broadcastRematchConfirmed(): void;
  startRematch(): void;
  resolveBotRebuildHand(seat: PlayerSeat, selectedIndexes: number[]): void;
  applyBotDeclare(seat: PlayerSeat, declareType: DeclareType): void;
  applyBotSelectCard(seat: PlayerSeat, selectedCardIndex: 0 | 1): void;
  getActingContextBySeat(seat: PlayerSeat): ActingContext | null;
  applyCheck(context: ActingContext): void;
  applyCall(context: ActingContext): void;
  applyRaise(context: ActingContext, amount: number): void;
  applyFold(context: ActingContext): void;
  executeChallenge(context: ActingContext): void;
}

export class RoomBotController {
  private readonly botTimers = new Set<ReturnType<typeof setTimeout>>();
  private botActionDelayMs = 750;

  setActionDelayMs(delayMs: number) {
    this.botActionDelayMs = delayMs;
  }

  clearTimers() {
    for (const timer of this.botTimers) {
      clearTimeout(timer);
    }
    this.botTimers.clear();
  }

  scheduleRematch(host: BotHostContext, botSeat: PlayerSeat) {
    this.scheduleAction(this.botActionDelayMs, () => {
      const gameState = host.getGameState();
      const requestedSeats = host.getRematchRequestedSeats();
      if (
        !gameState ||
        gameState.phase !== RoundPhase.MatchFinished ||
        requestedSeats.size !== 1 ||
        host.getBotPlayer()?.seat !== botSeat ||
        requestedSeats.has(botSeat)
      ) {
        return;
      }

      host.addRematchSeat(botSeat);
      host.broadcastRematchConfirmed();
      host.startRematch();
    });
  }

  scheduleTurnIfNeeded(host: BotHostContext) {
    const gameState = host.getGameState();
    if (!gameState || host.hasPendingReconnect()) {
      return;
    }

    const bot = host.getBotPlayer();
    if (!bot) {
      return;
    }

    const botGamePlayer = host.getGamePlayer(bot.seat);
    if (!botGamePlayer) {
      return;
    }

    const roundNumber = gameState.roundNumber;
    const matchId = gameState.matchId;

    if (gameState.phase === RoundPhase.Dealing && gameState.currentTurnSeat === bot.seat) {
      this.scheduleAction(this.botActionDelayMs, () => {
        const currentGame = host.getGameState();
        if (
          !currentGame ||
          host.hasPendingReconnect() ||
          currentGame.matchId !== matchId ||
          currentGame.phase !== RoundPhase.Dealing ||
          currentGame.currentTurnSeat !== bot.seat
        ) {
          return;
        }

        const privateState = host.getPrivateStateBySeat(bot.seat);
        if (!privateState || !privateState.isAwaitingHandRebuild) {
          return;
        }

        const indexes = decideBotRebuildHand(
          privateState.rebuildSelectableCards,
          privateState.rebuildKeepCount,
        );
        host.resolveBotRebuildHand(bot.seat, indexes);
      });
      return;
    }

    if (gameState.phase === RoundPhase.Declare && !botGamePlayer.declaredType) {
      this.scheduleAction(this.botActionDelayMs, () => {
        const currentGame = host.getGameState();
        if (
          !currentGame ||
          host.hasPendingReconnect() ||
          currentGame.matchId !== matchId ||
          currentGame.roundNumber !== roundNumber ||
          currentGame.phase !== RoundPhase.Declare
        ) {
          return;
        }

        const currentBot = host.getGamePlayer(bot.seat);
        const privateState = host.getPrivateStateBySeat(bot.seat);
        if (!currentBot || currentBot.declaredType || !privateState) {
          return;
        }

        const declareType = decideBotDeclare(privateState.handCards);
        host.applyBotDeclare(bot.seat, declareType);
      });
      return;
    }

    if (gameState.phase === RoundPhase.Select && !botGamePlayer.selectedCardLocked) {
      this.scheduleAction(this.botActionDelayMs, () => {
        const currentGame = host.getGameState();
        if (
          !currentGame ||
          host.hasPendingReconnect() ||
          currentGame.matchId !== matchId ||
          currentGame.roundNumber !== roundNumber ||
          currentGame.phase !== RoundPhase.Select
        ) {
          return;
        }

        const currentBot = host.getGamePlayer(bot.seat);
        const opponent = host.getGamePlayer(getOpponentSeat(bot.seat));
        const privateState = host.getPrivateStateBySeat(bot.seat);
        if (!currentBot || currentBot.selectedCardLocked || !privateState) {
          return;
        }

        const selectedCardIndex = decideBotSelectCard(
          privateState.handCards,
          opponent?.declaredType ?? null,
        );
        host.applyBotSelectCard(bot.seat, selectedCardIndex);
      });
      return;
    }

    if (gameState.phase === RoundPhase.Betting && gameState.currentTurnSeat === bot.seat) {
      this.scheduleAction(this.botActionDelayMs, () => {
        const currentGame = host.getGameState();
        if (
          !currentGame ||
          host.hasPendingReconnect() ||
          currentGame.matchId !== matchId ||
          currentGame.roundNumber !== roundNumber
        ) {
          return;
        }

        const context = host.getActingContextBySeat(bot.seat);
        if (!context) {
          return;
        }

        const privateState = host.getPrivateStateBySeat(bot.seat);
        const selectedCard =
          privateState && privateState.selectedCardIndex !== null
            ? (privateState.handCards[privateState.selectedCardIndex] ?? null)
            : null;
        const decision = decideBotBettingAction({
          actingPlayer: context.actingPlayer,
          opponentPlayer: context.opponentPlayer,
          pot: currentGame.pot,
          selectedCard,
        });

        switch (decision.type) {
          case "CHECK":
            host.applyCheck(context);
            return;
          case "CALL":
            host.applyCall(context);
            return;
          case "RAISE":
            host.applyRaise(context, decision.amount);
            return;
          case "CHALLENGE":
            host.executeChallenge(context);
            return;
          case "FOLD":
            host.applyFold(context);
        }
      });
    }
  }

  private scheduleAction(delayMs: number, action: () => void) {
    const timer = setTimeout(() => {
      this.botTimers.delete(timer);
      action();
    }, delayMs);
    this.botTimers.add(timer);
  }
}
