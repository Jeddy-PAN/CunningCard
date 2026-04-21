import type { MatchEndReason } from "../../enums/match-end-reason.js";
import type { MatchPlayerResult } from "../../enums/match-player-result.js";

export type MatchRecordSummary = {
  id: string;
  startedAt: string;
  endedAt: string;
  endReason: MatchEndReason;
  playerANickname: string;
  playerAResult: MatchPlayerResult;
  playerAFinalChips: number;
  playerBNickname: string;
  playerBResult: MatchPlayerResult;
  playerBFinalChips: number;
};
