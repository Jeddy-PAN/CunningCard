import type { IdentityType } from "../../enums/identity-type.js";
import type { PlayerSeat } from "../../enums/player-seat.js";
import type { RoomStatus } from "../../enums/room-status.js";
import type { GameState } from "../game/index.js";

export type RoomPlayer = {
  sessionId: string;
  seat: PlayerSeat;
  identityType: IdentityType;
  displayName: string;
  isConnected: boolean;
  isReady: boolean;
  isBot?: boolean;
};

export type RematchState = {
  requestedSeats: PlayerSeat[];
  isWaiting: boolean;
};

export type RoomState = {
  roomId: string;
  roomCode: string;
  roomStatus: RoomStatus;
  players: RoomPlayer[];
  game: GameState | null;
  rematch: RematchState | null;
};
