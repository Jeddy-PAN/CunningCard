import { RoomStatus, type AuthIdentity, type RoomState } from "@cunning-card/shared";

const RAW_WS_BASE_URL = import.meta.env.VITE_WS_BASE_URL as string | undefined;

export function getRealtimeServerUrl() {
  if (RAW_WS_BASE_URL === "" && typeof window !== "undefined") {
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${wsProtocol}//${window.location.host}`;
  }

  return RAW_WS_BASE_URL?.replace(/\/$/, "") ?? "ws://localhost:2567";
}

export function buildRealtimeIdentity(user: AuthIdentity) {
  return {
    authId: user.id,
    displayName: user.nickname,
    identityType: user.identityType,
  };
}

export function normalizeRoomCode(roomCode: string) {
  return roomCode.trim().toUpperCase();
}

export function generateRoomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export function normalizeRoomState(rawState: {
  roomId?: string;
  roomCode?: string;
  roomStatus?: RoomState["roomStatus"];
  players?: Array<{
    sessionId: string;
    seat: RoomState["players"][number]["seat"];
    identityType: RoomState["players"][number]["identityType"];
    displayName: string;
    isConnected: boolean;
    isReady: boolean;
    isBot?: boolean;
  }>;
  game?: RoomState["game"];
  rematch?: RoomState["rematch"];
}): RoomState {
  return {
    roomId: rawState.roomId ?? "",
    roomCode: rawState.roomCode ?? "",
    roomStatus: rawState.roomStatus ?? RoomStatus.Waiting,
    players: Array.from(rawState.players ?? [], (player) => ({
      sessionId: player.sessionId,
      seat: player.seat,
      identityType: player.identityType,
      displayName: player.displayName,
      isConnected: player.isConnected,
      isReady: player.isReady,
      isBot: Boolean(player.isBot),
    })),
    game: rawState.game
      ? {
          ...rawState.game,
          discardCards: Array.isArray(rawState.game.discardCards)
            ? [...rawState.game.discardCards]
            : [],
          players: Array.from(rawState.game.players, (player) => ({ ...player })),
          revealedSelectedCards: { ...rawState.game.revealedSelectedCards },
          revealedChallengeHand: rawState.game.revealedChallengeHand
            ? {
                ...rawState.game.revealedChallengeHand,
                handCards: [...rawState.game.revealedChallengeHand.handCards],
              }
            : null,
        }
      : null,
    rematch: rawState.rematch
      ? {
          requestedSeats: [...rawState.rematch.requestedSeats],
          isWaiting: rawState.rematch.isWaiting,
        }
      : null,
  };
}

export function toRealtimeErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("Unauthorized") || message.includes("onAuth failed")) {
    return "登录状态已失效，请重新登录。";
  }

  if (message.includes("no rooms found")) {
    return "房间不存在。";
  }

  if (message.includes("already full")) {
    return "房间已满。";
  }

  return "实时连接失败。";
}
