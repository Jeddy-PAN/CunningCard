import { Schema, type } from "@colyseus/schema";
import { RoomStatus } from "@cunning-card/shared";

export class MatchRoomState extends Schema {
  @type("string") roomId = "";
  @type("string") roomCode = "";
  @type("string") roomStatus = RoomStatus.Waiting;
}
