import type { PlayerSeat, RoomState } from "@cunning-card/shared";

export type PersistedRealtimeSession = {
  reconnectionToken: string;
  roomCode: string;
  roomId: string;
};

const REALTIME_SESSION_STORAGE_KEY = "cunning-card:realtime-session";

export function readPersistedRealtimeSession(): PersistedRealtimeSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawValue = window.sessionStorage.getItem(REALTIME_SESSION_STORAGE_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<PersistedRealtimeSession>;
    return {
      reconnectionToken: parsed.reconnectionToken ?? "",
      roomCode: parsed.roomCode ?? "",
      roomId: parsed.roomId ?? "",
    };
  } catch {
    window.sessionStorage.removeItem(REALTIME_SESSION_STORAGE_KEY);
    return null;
  }
}

export function writePersistedRealtimeSession(session: PersistedRealtimeSession) {
  if (typeof window === "undefined") {
    return;
  }

  if (!session.reconnectionToken && !session.roomCode && !session.roomId) {
    window.sessionStorage.removeItem(REALTIME_SESSION_STORAGE_KEY);
    return;
  }

  window.sessionStorage.setItem(REALTIME_SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredRealtimeSession() {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(REALTIME_SESSION_STORAGE_KEY);
}

export function findOpponentPlayer(roomState: RoomState | null, localSeat: PlayerSeat | null) {
  if (!roomState || !localSeat) {
    return null;
  }

  return roomState.players.find((player) => player.seat !== localSeat) ?? null;
}

export function formatSeatLabel(seat: string, localSeat: PlayerSeat | null) {
  return seat === localSeat ? "我" : "对方";
}

export function formatUserFacingSummary(summary: string, localSeat: PlayerSeat | null) {
  return summary
    .replace(/\bA 号位/g, formatSeatLabel("A", localSeat))
    .replace(/\bB 号位/g, formatSeatLabel("B", localSeat));
}

export function isOpponentSeat(seat: string, localSeat: PlayerSeat | null) {
  return !!localSeat && seat !== localSeat;
}
