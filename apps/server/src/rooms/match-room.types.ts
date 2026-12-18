import type {
  GamePrivateState,
  IdentityType,
  InGamePlayerState,
  MatchEndReason,
  PlayerRuntimeStatus,
  PlayerSeat,
  RoomPlayer,
} from "@cunning-card/shared";

export type JoinOptions = {
  authId?: string;
  displayName?: string;
  identityType?: IdentityType;
  roomCode?: string;
  withBot?: boolean;
};

export type RoomAuthIdentity = {
  authId: string;
  identityType: IdentityType;
  displayName: string;
};

export type RoomAuthContext = {
  token?: string;
  headers?: Record<string, string | string[] | undefined>;
};

export type DisconnectedSeatEntry = {
  previousStatus: PlayerRuntimeStatus | null;
  secondsLeft: number;
  interval: ReturnType<typeof setInterval> | null;
};

export type RuntimePlayer = RoomPlayer & {
  authId: string | null;
};

export type ActingContext = {
  actingPlayer: InGamePlayerState;
  opponentPlayer: InGamePlayerState;
  roomPlayer: RoomPlayer;
};

export type PersistMatchInput = {
  startedAt: Date;
  endedAt: Date;
  endReason: MatchEndReason;
  winnerSeat: PlayerSeat;
  playerA: RuntimePlayer;
  playerB: RuntimePlayer;
  playerAFinalChips: number;
  playerBFinalChips: number;
};

export type ActiveUserRecord = {
  id: string;
  nickname: string;
  status: string;
};

export interface MatchPersistenceGateway {
  findActiveUser(userId: string): Promise<ActiveUserRecord | null>;
  persistMatchRecord(input: PersistMatchInput): Promise<void>;
}

export type BotTurnPrivateState = GamePrivateState;
