import type { DeclareType } from "../../enums/declare-type.js";
import type { ErrorCode } from "../../enums/error-code.js";
import type { PlayerSeat } from "../../enums/player-seat.js";
import type {
  DeclarePayload,
  DeclareAndSelectPayload,
  RaisePayload,
  RebuildHandPayload,
  SelectCardPayload,
} from "../../types/game/index.js";

export type ClientEventMap = {
  "client:room.sync": {};
  "client:room.ready": {};
  "client:room.unready": {};
  "client:room.leave": {};
  "client:room.add_bot": {};
  "client:room.remove_bot": {};
  "client:game.declare_and_select": DeclareAndSelectPayload;
  "client:game.declare": DeclarePayload;
  "client:game.select_card": SelectCardPayload;
  "client:game.check": {};
  "client:game.call": {};
  "client:game.raise": RaisePayload;
  "client:game.fold": {};
  "client:game.challenge": {};
  "client:game.rebuild_hand": RebuildHandPayload;
  "client:game.rematch": {};
  "client:game.cancel_rematch": {};
};

export type ServerEventMap = {
  "server:room.joined": { roomCode: string; seat: PlayerSeat };
  "server:room.snapshot": { room: import("../../types/room/index.js").RoomState };
  "server:room.player_joined": { seat: PlayerSeat; displayName: string };
  "server:room.player_left": { seat: PlayerSeat; displayName: string };
  "server:room.ready_changed": { seat: PlayerSeat; isReady: boolean };
  "server:room.starting": { countdown: number };
  "server:game.round_started": {};
  "server:game.private_state": { privateState: import("../../types/game/index.js").GamePrivateState };
  "server:game.declare_phase_started": {};
  "server:game.player_declared": { seat: PlayerSeat; declareType: DeclareType };
  "server:game.select_phase_started": {};
  "server:game.player_selected": { seat: PlayerSeat };
  "server:game.betting_started": {};
  "server:game.action_applied": { playerId: string; action: string; amount?: number };
  "server:game.challenge_started": {};
  "server:game.challenge_result": {
    result: "SUCCESS" | "FAIL";
    challengerId: string;
    targetId: string;
    declaredType: DeclareType;
    actualDeclareType: DeclareType;
    revealedHandCards: string[];
  };
  "server:game.reveal_started": {};
  "server:game.round_settled": {};
  "server:game.match_finished": {};
  "server:game.rematch_waiting": {};
  "server:game.rematch_confirmed": {};
  "server:connection.opponent_disconnected": {};
  "server:connection.opponent_reconnected": {};
  "server:connection.reconnect_countdown": { secondsLeft: number };
  "server:connection.reconnect_failed": {};
  "server:error": { code: ErrorCode; message: string };
};
