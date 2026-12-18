import { ErrorCode, IdentityType, type AuthIdentity, type UserGameStats } from "@cunning-card/shared";
import type { Request, Response } from "express";

import { env } from "../../config/env.js";
import { authTokens } from "./auth.tokens.js";
import type { AuthPayload } from "./auth.types.js";

export function setAuthCookie(response: Response, token: string) {
  response.cookie(authTokens.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(response: Response) {
  response.clearCookie(authTokens.cookieName, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
  });
}

export function getAuthPayload(request: Request) {
  const cookieToken = request.cookies?.[authTokens.cookieName] as string | undefined;
  const bearerToken = request.headers.authorization?.startsWith("Bearer ")
    ? request.headers.authorization.slice(7)
    : undefined;

  return authTokens.verify(cookieToken ?? bearerToken ?? null);
}

export function sendSuccess<T>(response: Response, data: T) {
  return response.json({
    success: true,
    data,
  });
}

export function sendError(response: Response, code: ErrorCode | string, message: string, status = 400) {
  return response.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}

export function toAuthIdentity(payload: AuthPayload): AuthIdentity {
  if (payload.identityType === IdentityType.Guest) {
    return {
      id: payload.guestId,
      identityType: IdentityType.Guest,
      nickname: payload.nickname,
    };
  }

  return {
    id: payload.userId,
    identityType: IdentityType.Registered,
    nickname: "",
  };
}

export function toAuthMeData(user: AuthIdentity, stats: UserGameStats | null) {
  return {
    user,
    stats,
  };
}
