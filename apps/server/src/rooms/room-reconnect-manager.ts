import type { PlayerRuntimeStatus, PlayerSeat } from "@cunning-card/shared";

import type { DisconnectedSeatEntry } from "./match-room.types.js";

export class RoomReconnectManager {
  private readonly disconnectedSeats = new Map<PlayerSeat, DisconnectedSeatEntry>();
  private readonly playerCleanupTimeouts = new Map<PlayerSeat, ReturnType<typeof setTimeout>>();

  hasPending() {
    return this.disconnectedSeats.size > 0;
  }

  isSeatDisconnected(seat: PlayerSeat) {
    return this.disconnectedSeats.has(seat);
  }

  startReconnectWait(
    seat: PlayerSeat,
    timeoutSeconds: number,
    previousStatus: PlayerRuntimeStatus | null,
    onTickSecondsLeft: (secondsLeft: number) => void,
  ) {
    this.clearForSeat(seat);

    const entry: DisconnectedSeatEntry = {
      previousStatus,
      secondsLeft: timeoutSeconds,
      interval: null,
    };
    this.disconnectedSeats.set(seat, entry);

    onTickSecondsLeft(entry.secondsLeft);

    entry.interval = setInterval(() => {
      entry.secondsLeft -= 1;

      if (entry.secondsLeft <= 0) {
        if (entry.interval) {
          clearInterval(entry.interval);
          entry.interval = null;
        }
        return;
      }

      onTickSecondsLeft(entry.secondsLeft);
    }, 1000);
  }

  clearForSeat(seat: PlayerSeat) {
    const entry = this.disconnectedSeats.get(seat);
    if (!entry) {
      return null;
    }

    if (entry.interval) {
      clearInterval(entry.interval);
    }

    this.disconnectedSeats.delete(seat);
    return entry;
  }

  clearAllReconnects() {
    for (const entry of this.disconnectedSeats.values()) {
      if (entry.interval) {
        clearInterval(entry.interval);
      }
    }

    this.disconnectedSeats.clear();
  }

  schedulePlayerCleanup(seat: PlayerSeat, delayMs: number, onCleanup: () => void) {
    this.clearPlayerCleanup(seat);
    const timer = setTimeout(() => {
      this.playerCleanupTimeouts.delete(seat);
      onCleanup();
    }, delayMs);
    this.playerCleanupTimeouts.set(seat, timer);
  }

  clearPlayerCleanup(seat: PlayerSeat) {
    const timer = this.playerCleanupTimeouts.get(seat);
    if (!timer) {
      return;
    }

    clearTimeout(timer);
    this.playerCleanupTimeouts.delete(seat);
  }

  clearAllCleanups() {
    for (const timer of this.playerCleanupTimeouts.values()) {
      clearTimeout(timer);
    }

    this.playerCleanupTimeouts.clear();
  }

  dispose() {
    this.clearAllReconnects();
    this.clearAllCleanups();
  }
}
