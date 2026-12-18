import { DeclareType, PlayerSeat } from "@cunning-card/shared";

export const SUITS = ["S", "H", "D", "C"] as const;
export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export const LOW_RANKS = new Set(["2", "3", "4", "5", "6", "7"]);

export function buildRoomCode(roomId: string) {
  return roomId.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase();
}

export function shuffle<T>(items: T[]) {
  const nextItems = [...items];

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = nextItems[index];
    nextItems[index] = nextItems[swapIndex];
    nextItems[swapIndex] = current;
  }

  return nextItems;
}

export function createDeck() {
  const deck: string[] = [];

  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${suit}${rank}`);
    }
  }

  return shuffle(deck);
}

export function getOpponentSeat(seat: PlayerSeat) {
  return seat === PlayerSeat.A ? PlayerSeat.B : PlayerSeat.A;
}

export function getCardRank(card: string) {
  return card.slice(1);
}

export function formatCardText(card: string) {
  return getCardRank(card);
}

export function isHighCard(card: string) {
  return !LOW_RANKS.has(getCardRank(card));
}

export function inferDeclareType(handCards: string[]) {
  const highCount = handCards.filter(isHighCard).length;

  if (highCount === 2) {
    return DeclareType.DoubleHigh;
  }

  if (highCount === 1) {
    return DeclareType.Mixed;
  }

  return DeclareType.DoubleLow;
}

export function compareCards(left: string, right: string) {
  const leftRank = getCardRank(left);
  const rightRank = getCardRank(right);

  if (leftRank === rightRank) {
    return 0;
  }

  if (leftRank === "2" && rightRank === "A") {
    return 1;
  }

  if (leftRank === "A" && rightRank === "2") {
    return -1;
  }

  return RANKS.indexOf(leftRank as (typeof RANKS)[number]) >
    RANKS.indexOf(rightRank as (typeof RANKS)[number])
    ? 1
    : -1;
}

export function calculateEffectiveMaxRaise(
  actingChips: number,
  actingBet: number,
  opponentChips: number,
  opponentBet: number,
) {
  const diff = Math.max(0, opponentBet - actingBet);
  return Math.max(0, Math.min(actingChips - diff, opponentChips));
}

export function uniqueSortedIndexes(indexes: number[]) {
  return [...new Set(indexes)].sort((left, right) => left - right);
}

export function extractCookieValue(
  cookieHeader: string | string[] | undefined,
  cookieName: string,
) {
  const rawHeader = Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader;
  if (!rawHeader) {
    return null;
  }

  for (const part of rawHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const name = trimmed.slice(0, eqIndex).trim();
    if (name !== cookieName) {
      continue;
    }

    const rawValue = trimmed.slice(eqIndex + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return null;
}
