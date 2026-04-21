import {
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type UpgradeGuestRequest,
} from "@cunning-card/shared";
import { Router } from "express";

import {
  clearAuthCookie,
  getAuthPayload,
  sendError,
  sendSuccess,
  setAuthCookie,
} from "./auth.http.js";
import { authService } from "./auth.service.js";

export const authRouter = Router();

authRouter.get("/captcha", (_request, response) => {
  return sendSuccess(response, authService.issueCaptcha());
});

authRouter.get("/security-questions", (_request, response) => {
  return sendSuccess(response, {
    questions: authService.getSecurityQuestions(),
  });
});

authRouter.post("/register", async (request, response) => {
  const result = await authService.register(request.body as RegisterRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/login", async (request, response) => {
  const result = await authService.login(request.body as LoginRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/guest", (_request, response) => {
  const result = authService.guestEnter();
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  setAuthCookie(response, result.data.token);
  return sendSuccess(response, {
    user: result.data.user,
  });
});

authRouter.post("/upgrade", async (request, response) => {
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

authRouter.post("/change-password", async (request, response) => {
  const payload = getAuthPayload(request);
  const result = await authService.changePassword(payload, request.body as ChangePasswordRequest);
  if (!result.ok) {
    return sendError(response, result.code, result.message, result.status);
  }

  return sendSuccess(response, {});
});

authRouter.post("/forgot-password", async (request, response) => {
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
