import {
  DeclareType,
  MIN_RAISE_AMOUNT,
  type InGamePlayerState,
} from "@cunning-card/shared";

import {
  calculateEffectiveMaxRaise,
  getCardRank,
  inferDeclareType,
  RANKS,
  uniqueSortedIndexes,
} from "./game-rules.js";

export const BOT_DISPLAY_NAME = "诡牌 AI 陪练";

export type BotBettingDecision =
  | { type: "CHECK" }
  | { type: "CALL" }
  | { type: "FOLD" }
  | { type: "CHALLENGE" }
  | { type: "RAISE"; amount: number };

const ALL_DECLARE_TYPES: readonly DeclareType[] = [
  DeclareType.DoubleHigh,
  DeclareType.Mixed,
  DeclareType.DoubleLow,
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getCardStrength(card: string | null, opponentDeclaredType: DeclareType | null) {
  if (!card) {
    return 6;
  }

  const rank = getCardRank(card);
  if (rank === "2" && opponentDeclaredType === DeclareType.DoubleHigh) {
    return 10;
  }

  const rankIndex = RANKS.indexOf(rank as (typeof RANKS)[number]);
  return rankIndex >= 0 ? rankIndex : 6;
}

export function decideBotDeclare(
  handCards: string[],
  rng: () => number = Math.random,
): DeclareType {
  const actual = inferDeclareType(handCards);
  const bluffProbability = actual === DeclareType.DoubleLow ? 0.38 : 0.25;

  if (rng() < bluffProbability) {
    const alternatives = ALL_DECLARE_TYPES.filter((type) => type !== actual);
    return alternatives[Math.floor(rng() * alternatives.length)] ?? actual;
  }

  return actual;
}

export function decideBotSelectCard(
  handCards: string[],
  opponentDeclaredType: DeclareType | null,
  rng: () => number = Math.random,
): 0 | 1 {
  if (handCards.length < 2) {
    return 0;
  }

  const score0 = getCardStrength(handCards[0] ?? null, opponentDeclaredType);
  const score1 = getCardStrength(handCards[1] ?? null, opponentDeclaredType);

  let higherIndex: 0 | 1 = 0;
  let lowerIndex: 0 | 1 = 1;
  if (score1 > score0) {
    higherIndex = 1;
    lowerIndex = 0;
  } else if (score0 === score1 && rng() >= 0.5) {
    higherIndex = 1;
    lowerIndex = 0;
  }

  return rng() < 0.7 ? higherIndex : lowerIndex;
}

export function decideBotBettingAction(params: {
  actingPlayer: InGamePlayerState;
  opponentPlayer: InGamePlayerState;
  pot: number;
  selectedCard: string | null;
  rng?: () => number;
}): BotBettingDecision {
  const { actingPlayer, opponentPlayer, pot, selectedCard, rng = Math.random } = params;
  const diff = Math.max(0, opponentPlayer.currentBet - actingPlayer.currentBet);
  const effectiveMaxRaise = calculateEffectiveMaxRaise(
    actingPlayer.chips,
    actingPlayer.currentBet,
    opponentPlayer.chips,
    opponentPlayer.currentBet,
  );
  const strength = getCardStrength(selectedCard, opponentPlayer.declaredType);
  const canChallenge =
    actingPlayer.challengeCountLeft > 0 &&
    Boolean(opponentPlayer.declaredType) &&
    actingPlayer.chips >= diff;

  if (diff === 0) {
    if (canChallenge) {
      const challengeChance =
        opponentPlayer.declaredType === DeclareType.DoubleHigh
          ? 0.14
          : opponentPlayer.declaredType === DeclareType.Mixed
            ? 0.08
            : 0.05;
      if (rng() < challengeChance) {
        return { type: "CHALLENGE" };
      }
    }

    if (effectiveMaxRaise >= MIN_RAISE_AMOUNT) {
      if (strength >= 9) {
        if (rng() < 0.55) {
          const cap = Math.min(effectiveMaxRaise, Math.max(2, Math.round(pot * 0.8)));
          const amount = clamp(Math.round(pot * (0.4 + rng() * 0.4)), 1, cap);
          return { type: "RAISE", amount };
        }
      } else if (strength >= 5) {
        if (rng() < 0.22) {
          const amount = clamp(1 + Math.floor(rng() * 3), 1, effectiveMaxRaise);
          return { type: "RAISE", amount };
        }
      } else if (rng() < 0.15) {
        const amount = clamp(1 + Math.floor(rng() * 3), 1, effectiveMaxRaise);
        return { type: "RAISE", amount };
      }
    }

    return { type: "CHECK" };
  }

  if (canChallenge) {
    const challengeChance =
      diff >= 5 && opponentPlayer.declaredType === DeclareType.DoubleHigh ? 0.22 : 0.1;
    if (rng() < challengeChance) {
      return { type: "CHALLENGE" };
    }
  }

  if (
    strength <= 4 &&
    diff >= 4 &&
    (diff / Math.max(1, actingPlayer.chips + diff) > 0.15 || rng() < 0.45)
  ) {
    return { type: "FOLD" };
  }

  if (strength >= 10 && effectiveMaxRaise >= MIN_RAISE_AMOUNT && rng() < 0.25) {
    const amount = Math.max(
      MIN_RAISE_AMOUNT,
      Math.min(effectiveMaxRaise, Math.max(2, Math.round(diff * 0.75))),
    );
    return { type: "RAISE", amount };
  }

  return actingPlayer.chips > 0 ? { type: "CALL" } : { type: "FOLD" };
}

export function decideBotRebuildHand(selectableCards: string[], keepCount: number): number[] {
  if (keepCount <= 0 || selectableCards.length === 0) {
    return [];
  }

  const rankedIndexes = selectableCards
    .map((card, index) => {
      const rank = getCardRank(card);
      const score = rank === "2" ? 7 : Math.max(0, RANKS.indexOf(rank as (typeof RANKS)[number]));
      return { index, score };
    })
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, keepCount)
    .map((item) => item.index);

  return uniqueSortedIndexes(rankedIndexes);
}
