import {
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type UpgradeGuestRequest,
} from "@cunning-card/shared";
import { Router } from "express";

import { createRateLimiter } from "../../app/rate-limiter.js";
import {
  clearAuthCookie,
  getAuthPayload,
  sendError,
  sendSuccess,
  setAuthCookie,
} from "./auth.http.js";
import { authService } from "./auth.service.js";

export const authRouter = Router();

const authMutationLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: "auth-mutation",
  message: "操作过于频繁，请 1 分钟后再试。",
});

const authPublicLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 40,
  keyPrefix: "auth-public",
  message: "请求过于频繁，请稍后再试。",
});

authRouter.get("/captcha", authPublicLimiter, (_request, response) => {
  return sendSuccess(response, authService.issueCaptcha());
});

authRouter.get("/security-questions", (_request, response) => {
  return sendSuccess(response, {
    questions: authService.getSecurityQuestions(),
  });
});

authRouter.post("/register", authMutationLimiter, async (request, response) => {
  const result = await authService.register(request.body as RegisterRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/login", authMutationLimiter, async (request, response) => {
  const result = await authService.login(request.body as LoginRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/guest", authPublicLimiter, (_request, response) => {
  const result = authService.guestEnter();
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/upgrade", authMutationLimiter, async (request, response) => {
  const payload = getAuthPayload(request);
  const result = await authService.upgradeGuest(payload, request.body as UpgradeGuestRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/logout", (_request, response) => {
  clearAuthCookie(response);
  return sendSuccess(response, {});
});

authRouter.post("/change-password", authMutationLimiter, async (request, response) => {
  const payload = getAuthPayload(request);
  const result = await authService.changePassword(payload, request.body as ChangePasswordRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  return sendSuccess(response, {});
});

authRouter.post("/forgot-password", authMutationLimiter, async (request, response) => {
  const result = await authService.forgotPassword(request.body as ForgotPasswordRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  return sendSuccess(response, {});
});

authRouter.get("/me", async (request, response) => {
  const payload = getAuthPayload(request);
  const result = await authService.getMe(payload);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  return sendSuccess(response, result.data);
});
