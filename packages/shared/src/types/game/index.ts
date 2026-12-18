import type { DeclareType } from "../../enums/declare-type.js";
import type { LastResolutionType } from "../../enums/last-resolution-type.js";
import type { PlayerRuntimeStatus } from "../../enums/player-runtime-status.js";
import type { PlayerSeat } from "../../enums/player-seat.js";
import type { RoundPhase } from "../../enums/round-phase.js";

export type InGamePlayerState = {
  seat: PlayerSeat;
  chips: number;
  challengeCountLeft: number;
  declaredType: DeclareType | null;
  selectedCardLocked: boolean;
  currentBet: number;
  handCount: number;
  status: PlayerRuntimeStatus;
};

export type LastResolution = {
  type: LastResolutionType;
  summary: string;
};

export type RevealedSelectedCards = {
  A: string | null;
  B: string | null;
};

export type RevealedChallengeHand = {
  challengerSeat: PlayerSeat;
  targetSeat: PlayerSeat;
  declaredType: DeclareType;
  actualDeclareType: DeclareType;
  handCards: string[];
  isSuccess: boolean;
};

export type GameState = {
  matchId: string;
  roundNumber: number;
  phase: RoundPhase;
  currentTurnSeat: PlayerSeat | null;
  firstSeatThisRound: PlayerSeat;
  pot: number;
  countdown: number;
  discardCount: number;
  discardCards: string[];
  players: InGamePlayerState[];
  revealedSelectedCards: RevealedSelectedCards;
  revealedChallengeHand: RevealedChallengeHand | null;
  lastResolution: LastResolution | null;
};

export type GamePrivateState = {
  handCards: string[];
  submittedDeclareType: DeclareType | null;
  selectedCardIndex: 0 | 1 | null;
  rebuildSelectableCards: string[];
  rebuildKeepCount: number;
  isAwaitingHandRebuild: boolean;
};

export type DeclareAndSelectPayload = {
  declareType: DeclareType;
  selectedCardIndex: 0 | 1;
};

export type DeclarePayload = {
  declareType: DeclareType;
};

export type SelectCardPayload = {
  selectedCardIndex: 0 | 1;
};

export type RaisePayload = {
  amount: number;
};

export type RebuildHandPayload = {
  selectedIndexes: number[];
};
