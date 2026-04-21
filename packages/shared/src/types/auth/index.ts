import type { IdentityType } from "../../enums/identity-type.js";
import type { SecurityQuestionId } from "../../enums/security-question-id.js";

export type AuthIdentity = {
  id: string;
  identityType: IdentityType;
  accountName?: string;
  nickname: string;
};

export type AuthSession = {
  user: AuthIdentity | null;
  isAuthenticated: boolean;
};

export type UserGameStats = {
  totalMatches: number;
  wins: number;
  losses: number;
  lastCompletedMatchAt: string | null;
};

export type SecurityQuestionOption = {
  id: SecurityQuestionId;
  label: string;
};
