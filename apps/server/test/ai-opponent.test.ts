import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DeclareType,
  MIN_RAISE_AMOUNT,
  PlayerRuntimeStatus,
  PlayerSeat,
  type InGamePlayerState,
} from "@cunning-card/shared";

import {
  decideBotBettingAction,
  decideBotDeclare,
  decideBotRebuildHand,
  decideBotSelectCard,
} from "../src/rooms/ai-opponent.js";

function sequenceRng(values: number[]) {
  let index = 0;
  return () => {
    const value = values[index] ?? 0.5;
    index += 1;
    return value;
  };
}

function makePlayer(overrides: Partial<InGamePlayerState>): InGamePlayerState {
  return {
    seat: PlayerSeat.B,
    chips: 999,
    challengeCountLeft: 2,
    declaredType: DeclareType.Mixed,
    selectedCardLocked: true,
    currentBet: 1,
    handCount: 2,
    status: PlayerRuntimeStatus.Acting,
    ...overrides,
  };
}

describe("ai-opponent", () => {
  it("decideBotDeclare tells the truth by default and bluffs when rng triggers", () => {
    assert.equal(decideBotDeclare(["SA", "HK"], () => 0.9), DeclareType.DoubleHigh);
    assert.equal(decideBotDeclare(["S2", "H7"], () => 0.9), DeclareType.DoubleLow);

    const bluffed = decideBotDeclare(["S2", "H7"], sequenceRng([0.1, 0.9]));
    assert.notEqual(bluffed, DeclareType.DoubleLow);
    assert.ok([DeclareType.DoubleHigh, DeclareType.Mixed].includes(bluffed));
  });

  it("decideBotSelectCard favors stronger cards and treats 2 favorably vs DOUBLE_HIGH", () => {
    assert.equal(decideBotSelectCard(["S4", "HA"], DeclareType.Mixed, () => 0.1), 1);
    assert.equal(decideBotSelectCard(["S2", "H8"], DeclareType.DoubleHigh, () => 0.1), 0);
    assert.equal(decideBotSelectCard(["SA"], DeclareType.Mixed, () => 0.1), 0);
  });

  it("decideBotBettingAction checks, raises within effective cap, calls, challenges, or folds sensibly", () => {
    const equalCheck = decideBotBettingAction({
      actingPlayer: makePlayer({ chips: 500, currentBet: 1 }),
      opponentPlayer: makePlayer({ seat: PlayerSeat.A, chips: 500, currentBet: 1 }),
      pot: 2,
      selectedCard: "H8",
      rng: () => 0.95,
    });
    assert.deepEqual(equalCheck, { type: "CHECK" });

    const cappedRaise = decideBotBettingAction({
      actingPlayer: makePlayer({ chips: 500, currentBet: 1 }),
      opponentPlayer: makePlayer({ seat: PlayerSeat.A, chips: 2, currentBet: 1 }),
      pot: 20,
      selectedCard: "SA",
      rng: sequenceRng([0.9, 0.1, 0.9]),
    });
    assert.equal(cappedRaise.type, "RAISE");
    if (cappedRaise.type === "RAISE") {
      assert.ok(cappedRaise.amount >= MIN_RAISE_AMOUNT && cappedRaise.amount <= 2);
    }

    const challengeVsHigh = decideBotBettingAction({
      actingPlayer: makePlayer({ chips: 500, currentBet: 1, challengeCountLeft: 2 }),
      opponentPlayer: makePlayer({
        seat: PlayerSeat.A,
        chips: 494,
        currentBet: 7,
        declaredType: DeclareType.DoubleHigh,
      }),
      pot: 8,
      selectedCard: "H9",
      rng: () => 0.05,
    });
    assert.deepEqual(challengeVsHigh, { type: "CHALLENGE" });

    const weakFold = decideBotBettingAction({
      actingPlayer: makePlayer({ chips: 20, currentBet: 1, challengeCountLeft: 0 }),
      opponentPlayer: makePlayer({
        seat: PlayerSeat.A,
        chips: 900,
        currentBet: 10,
        declaredType: DeclareType.Mixed,
      }),
      pot: 11,
      selectedCard: "C3",
      rng: () => 0.9,
    });
    assert.deepEqual(weakFold, { type: "FOLD" });

    const callBehind = decideBotBettingAction({
      actingPlayer: makePlayer({ chips: 500, currentBet: 1, challengeCountLeft: 0 }),
      opponentPlayer: makePlayer({
        seat: PlayerSeat.A,
        chips: 495,
        currentBet: 5,
        declaredType: DeclareType.Mixed,
      }),
      pot: 6,
      selectedCard: "HJ",
      rng: () => 0.95,
    });
    assert.deepEqual(callBehind, { type: "CALL" });
  });

  it("decideBotRebuildHand picks the top keepCount cards sorted by index", () => {
    const indexes = decideBotRebuildHand(["C3", "HA", "D5", "SK"], 2);
    assert.deepEqual(indexes, [1, 3]);
  });
});
