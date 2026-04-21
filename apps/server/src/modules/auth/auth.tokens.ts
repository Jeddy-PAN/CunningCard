import { IdentityType } from "@cunning-card/shared";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";
import type { AuthPayload } from "./auth.types.js";

const AUTH_COOKIE_NAME = "cc_auth";
const TOKEN_TTL_SEC = 7 * 24 * 60 * 60;

export const authTokens = {
  cookieName: AUTH_COOKIE_NAME,

  sign(payload: AuthPayload) {
    return jwt.sign(payload, env.jwtSecret, {
      expiresIn: TOKEN_TTL_SEC,
    });
  },

  verify(token?: string | null): AuthPayload | null {
    if (!token) {
      return null;
    }

    try {
      const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;

      if (
        payload.identityType === IdentityType.Registered ||
        payload.identityType === IdentityType.Guest
      ) {
        return payload;
      }

      return null;
    } catch {
      return null;
    }
  },
};
