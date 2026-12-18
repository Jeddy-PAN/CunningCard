import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DeclareType, PlayerSeat } from "@cunning-card/shared";

import {
  buildRoomCode,
  calculateEffectiveMaxRaise,
  compareCards,
  createDeck,
  extractCookieValue,
  getOpponentSeat,
  inferDeclareType,
  isHighCard,
  uniqueSortedIndexes,
} from "../src/rooms/game-rules.js";

describe("game-rules", () => {
  it("createDeck returns 52 unique cards", () => {
    const deck = createDeck();
    assert.equal(deck.length, 52);
    assert.equal(new Set(deck).size, 52);
  });

  it("isHighCard and inferDeclareType classify 2-7 as low and 8-A as high", () => {
    assert.equal(isHighCard("S2"), false);
    assert.equal(isHighCard("H7"), false);
    assert.equal(isHighCard("D8"), true);
    assert.equal(isHighCard("CA"), true);

    assert.equal(inferDeclareType(["S2", "H7"]), DeclareType.DoubleLow);
    assert.equal(inferDeclareType(["S8", "HA"]), DeclareType.DoubleHigh);
    assert.equal(inferDeclareType(["S7", "H8"]), DeclareType.Mixed);
  });

  it("compareCards respects 2 > A special rule and ignores suits on ties", () => {
    assert.equal(compareCards("S2", "HA"), 1);
    assert.equal(compareCards("CA", "D2"), -1);
    assert.equal(compareCards("S2", "H3"), -1);
    assert.equal(compareCards("SK", "HA"), -1);
    assert.equal(compareCards("SA", "DK"), 1);
    assert.equal(compareCards("S10", "H10"), 0);
  });

  it("calculateEffectiveMaxRaise caps raise by both self and opponent remaining chips", () => {
    // Equal stacks, equal bets
    assert.equal(calculateEffectiveMaxRaise(100, 1, 100, 1), 100);
    // Opponent has fewer chips
    assert.equal(calculateEffectiveMaxRaise(500, 1, 45, 1), 45);
    // Opponent already all-in
    assert.equal(calculateEffectiveMaxRaise(500, 1, 0, 50), 0);
    // Acting player behind by 20, opponent still has 100 left
    assert.equal(calculateEffectiveMaxRaise(80, 1, 100, 21), 60);
    // Acting player cannot cover call diff
    assert.equal(calculateEffectiveMaxRaise(10, 1, 100, 51), 0);
  });

  it("uniqueSortedIndexes deduplicates and sorts numerically", () => {
    assert.deepEqual(uniqueSortedIndexes([3, 1, 10, 3, 2]), [1, 2, 3, 10]);
  });

  it("extractCookieValue parses multi-cookie headers and decodes values", () => {
    const header = "foo=bar; cc_auth=abc%2E123%2Edef; theme=dark";
    assert.equal(extractCookieValue(header, "cc_auth"), "abc.123.def");
    assert.equal(extractCookieValue(header, "missing"), null);
    assert.equal(extractCookieValue(undefined, "cc_auth"), null);
  });

  it("buildRoomCode and getOpponentSeat behave deterministically", () => {
    assert.equal(buildRoomCode("ab-12_cd99"), "AB12CD");
    assert.equal(getOpponentSeat(PlayerSeat.A), PlayerSeat.B);
    assert.equal(getOpponentSeat(PlayerSeat.B), PlayerSeat.A);
  });
});
