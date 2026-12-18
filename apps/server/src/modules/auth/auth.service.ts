import {
  ACCOUNT_NAME_MAX_LENGTH,
  ACCOUNT_NAME_MIN_LENGTH,
  ErrorCode,
  IdentityType,
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  type AuthIdentity,
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  SecurityQuestionId,
  type UpgradeGuestRequest,
} from "@cunning-card/shared";
import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";

import { prisma } from "../../services/prisma.js";
import { authTokens } from "./auth.tokens.js";
import { captchaService } from "./captcha.service.js";
import { securityQuestions } from "./security-questions.js";
import type { AuthPayload, GuestAuthPayload, RegisteredAuthPayload } from "./auth.types.js";

const ACCOUNT_NAME_REGEX = /^[A-Za-z0-9_.@-]+$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; status?: number };

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidSecurityQuestionId(value: string): value is SecurityQuestionId {
  return securityQuestions.some((question) => question.id === value);
}

function normalizeRegisteredIdentity(
  payload: RegisteredAuthPayload,
  nickname: string,
  accountName: string,
): AuthIdentity {
  return {
    id: payload.userId,
    identityType: IdentityType.Registered,
    accountName,
    nickname,
  };
}

function normalizeGuestIdentity(payload: GuestAuthPayload): AuthIdentity {
  return {
    id: payload.guestId,
    identityType: IdentityType.Guest,
    nickname: payload.nickname,
  };
}

function validateAccountName(accountName: string) {
  return (
    accountName.length >= ACCOUNT_NAME_MIN_LENGTH &&
    accountName.length <= ACCOUNT_NAME_MAX_LENGTH &&
    ACCOUNT_NAME_REGEX.test(accountName)
  );
}

function validateNickname(nickname: string) {
  return nickname.length >= NICKNAME_MIN_LENGTH && nickname.length <= NICKNAME_MAX_LENGTH;
}

function validatePassword(password: string) {
  return PASSWORD_REGEX.test(password);
}

function validateCaptcha(captchaId: string, captchaAnswer: string) {
  return captchaService.verify(captchaId, captchaAnswer);
}

function buildGuestName() {
  return `游客${randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function getCaptchaError(result: { ok: false; code: string }): ServiceResult<never> {
  return {
    ok: false,
    code: result.code,
    message: result.code === "CAPTCHA_EXPIRED" ? "验证码已过期" : "验证码错误",
  };
}

export const authService = {
  getSecurityQuestions() {
    return securityQuestions;
  },

  issueCaptcha() {
    return captchaService.issue();
  },

  async register(input: RegisterRequest): Promise<ServiceResult<{ token: string; user: AuthIdentity }>> {
    if (!isPlainRecord(input)) {
      return { ok: false, code: ErrorCode.InvalidAccountName, message: "请求参数格式错误" };
    }

    const accountName = asString(input.accountName);
    const password = asString(input.password);
    const confirmPassword = asString(input.confirmPassword);
    const nickname = asString(input.nickname);
    const securityQuestionId = asString(input.securityQuestionId);
    const securityAnswer = asString(input.securityAnswer);
    const captchaId = asString(input.captchaId);
    const captchaAnswer = asString(input.captchaAnswer);

    if (!validateAccountName(accountName)) {
      return { ok: false, code: ErrorCode.InvalidAccountName, message: "账号名不符合规则" };
    }

    if (!validatePassword(password)) {
      return { ok: false, code: ErrorCode.InvalidPassword, message: "密码至少 8 位且包含字母和数字" };
    }

    if (password !== confirmPassword) {
      return { ok: false, code: "PASSWORD_CONFIRM_MISMATCH", message: "两次输入的密码不一致" };
    }

    if (!validateNickname(nickname)) {
      return { ok: false, code: ErrorCode.InvalidNickname, message: "昵称长度不符合规则" };
    }

    if (!isValidSecurityQuestionId(securityQuestionId)) {
      return { ok: false, code: "SECURITY_QUESTION_REQUIRED", message: "安全问题无效" };
    }

    if (securityAnswer.trim().length < 2) {
      return { ok: false, code: "INVALID_SECURITY_ANSWER", message: "安全问题答案长度过短" };
    }

    const captchaResult = validateCaptcha(captchaId, captchaAnswer);
    if (!captchaResult.ok) {
      return getCaptchaError(captchaResult);
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ accountName }, { nickname }],
      },
      select: {
        accountName: true,
        nickname: true,
      },
    });

    if (existing?.accountName === accountName) {
      return { ok: false, code: ErrorCode.AccountNameExists, message: "账号名已存在" };
    }

    if (existing?.nickname === nickname) {
      return { ok: false, code: ErrorCode.NicknameExists, message: "昵称已存在" };
    }

    const passwordHash = await hash(password, 10);
    const securityAnswerHash = await hash(securityAnswer.trim().toLowerCase(), 10);

    const user = await prisma.user.create({
      data: {
        accountName,
        passwordHash,
        nickname,
        securityQuestionId,
        securityAnswerHash,
        gameStats: {
          create: {},
        },
      },
      select: {
        id: true,
        accountName: true,
        nickname: true,
      },
    });

    const payload: RegisteredAuthPayload = {
      identityType: IdentityType.Registered,
      userId: user.id,
    };

    return {
      ok: true,
      data: {
        token: authTokens.sign(payload),
        user: normalizeRegisteredIdentity(payload, user.nickname, user.accountName),
      },
    };
  },

  async login(input: LoginRequest): Promise<ServiceResult<{ token: string; user: AuthIdentity }>> {
    if (!isPlainRecord(input)) {
      return { ok: false, code: ErrorCode.InvalidCredentials, message: "请求参数格式错误" };
    }

    const accountName = asString(input.accountName);
    const password = asString(input.password);
    const captchaId = asString(input.captchaId);
    const captchaAnswer = asString(input.captchaAnswer);

    if (!accountName || !password) {
      return { ok: false, code: ErrorCode.InvalidCredentials, message: "请输入账号和密码" };
    }

    const captchaResult = validateCaptcha(captchaId, captchaAnswer);
    if (!captchaResult.ok) {
      return getCaptchaError(captchaResult);
    }

    const user = await prisma.user.findUnique({
      where: {
        accountName,
      },
      select: {
        id: true,
        accountName: true,
        nickname: true,
        passwordHash: true,
        status: true,
      },
    });

    if (!user) {
      return {
        ok: false,
        code: ErrorCode.InvalidCredentials,
        message: "账号或密码错误",
        status: 401,
      };
    }

    if (user.status !== "ACTIVE") {
      return {
        ok: false,
        code: ErrorCode.Unauthorized,
        message: "账号已被禁用",
        status: 403,
      };
    }

    const passwordMatches = await compare(password, user.passwordHash);
    if (!passwordMatches) {
      return {
        ok: false,
        code: ErrorCode.InvalidCredentials,
        message: "账号或密码错误",
        status: 401,
      };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    });

    const payload: RegisteredAuthPayload = {
      identityType: IdentityType.Registered,
      userId: user.id,
    };

    return {
      ok: true,
      data: {
        token: authTokens.sign(payload),
        user: normalizeRegisteredIdentity(payload, user.nickname, user.accountName),
      },
    };
  },

  guestEnter(): ServiceResult<{ token: string; user: AuthIdentity }> {
    const payload: GuestAuthPayload = {
      identityType: IdentityType.Guest,
      guestId: randomUUID(),
      nickname: buildGuestName(),
    };

    return {
      ok: true,
      data: {
        token: authTokens.sign(payload),
        user: normalizeGuestIdentity(payload),
      },
    };
  },

  async getMe(payload: AuthPayload | null): Promise<ServiceResult<{ user: AuthIdentity; stats: unknown }>> {
    if (!payload) {
      return { ok: false, code: ErrorCode.Unauthorized, message: "未登录", status: 401 };
    }

    if (payload.identityType === IdentityType.Guest) {
      return {
        ok: true,
        data: {
          user: normalizeGuestIdentity(payload),
          stats: null,
        },
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        accountName: true,
        nickname: true,
        status: true,
        gameStats: {
          select: {
            totalMatches: true,
            wins: true,
            losses: true,
            lastCompletedMatchAt: true,
          },
        },
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return { ok: false, code: ErrorCode.Unauthorized, message: "账号不可用", status: 401 };
    }

    return {
      ok: true,
      data: {
        user: normalizeRegisteredIdentity(payload, user.nickname, user.accountName),
        stats: user.gameStats
          ? {
              ...user.gameStats,
              lastCompletedMatchAt: user.gameStats.lastCompletedMatchAt?.toISOString() ?? null,
            }
          : null,
      },
    };
  },

  async upgradeGuest(
    payload: AuthPayload | null,
    input: UpgradeGuestRequest,
  ): Promise<ServiceResult<{ token: string; user: AuthIdentity }>> {
    if (!payload || payload.identityType !== IdentityType.Guest) {
      return {
        ok: false,
        code: ErrorCode.GuestUpgradeNotAllowed,
        message: "当前身份不能升级账号",
        status: 403,
      };
    }

    return this.register(input);
  },

  async changePassword(
    payload: AuthPayload | null,
    input: ChangePasswordRequest,
  ): Promise<ServiceResult<Record<string, never>>> {
    if (!payload || payload.identityType !== IdentityType.Registered) {
      return {
        ok: false,
        code: ErrorCode.Unauthorized,
        message: "未登录正式账号",
        status: 401,
      };
    }

    if (!isPlainRecord(input)) {
      return { ok: false, code: ErrorCode.InvalidPassword, message: "请求参数格式错误" };
    }

    const currentPassword = asString(input.currentPassword);
    const newPassword = asString(input.newPassword);
    const confirmNewPassword = asString(input.confirmNewPassword);

    if (!validatePassword(newPassword)) {
      return { ok: false, code: ErrorCode.InvalidPassword, message: "新密码不符合规则" };
    }

    if (newPassword !== confirmNewPassword) {
      return {
        ok: false,
        code: "PASSWORD_CONFIRM_MISMATCH",
        message: "两次输入的新密码不一致",
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return { ok: false, code: ErrorCode.Unauthorized, message: "账号不可用", status: 401 };
    }

    const passwordMatches = await compare(currentPassword, user.passwordHash);
    if (!passwordMatches) {
      return {
        ok: false,
        code: ErrorCode.InvalidCredentials,
        message: "当前密码错误",
        status: 401,
      };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hash(newPassword, 10),
      },
    });

    return {
      ok: true,
      data: {},
    };
  },

  async forgotPassword(input: ForgotPasswordRequest): Promise<ServiceResult<Record<string, never>>> {
    if (!isPlainRecord(input)) {
      return { ok: false, code: ErrorCode.InvalidCredentials, message: "请求参数格式错误" };
    }

    const accountName = asString(input.accountName);
    const securityQuestionId = asString(input.securityQuestionId);
    const securityAnswer = asString(input.securityAnswer);
    const newPassword = asString(input.newPassword);
    const confirmNewPassword = asString(input.confirmNewPassword);
    const captchaId = asString(input.captchaId);
    const captchaAnswer = asString(input.captchaAnswer);

    if (!accountName) {
      return { ok: false, code: ErrorCode.InvalidAccountName, message: "请输入账号名" };
    }

    const captchaResult = validateCaptcha(captchaId, captchaAnswer);
    if (!captchaResult.ok) {
      return getCaptchaError(captchaResult);
    }

    if (!validatePassword(newPassword)) {
      return { ok: false, code: ErrorCode.InvalidPassword, message: "新密码不符合规则" };
    }

    if (newPassword !== confirmNewPassword) {
      return {
        ok: false,
        code: "PASSWORD_CONFIRM_MISMATCH",
        message: "两次输入的新密码不一致",
      };
    }

    if (!isValidSecurityQuestionId(securityQuestionId)) {
      return { ok: false, code: "SECURITY_QUESTION_REQUIRED", message: "安全问题无效" };
    }

    const user = await prisma.user.findUnique({
      where: {
        accountName,
      },
      select: {
        id: true,
        status: true,
        securityQuestionId: true,
        securityAnswerHash: true,
      },
    });

    if (!user) {
      return {
        ok: false,
        code: ErrorCode.InvalidCredentials,
        message: "账号不存在",
        status: 404,
      };
    }

    if (user.status !== "ACTIVE") {
      return {
        ok: false,
        code: ErrorCode.Unauthorized,
        message: "账号已被禁用",
        status: 403,
      };
    }

    if (user.securityQuestionId !== securityQuestionId) {
      return {
        ok: false,
        code: "INVALID_SECURITY_ANSWER",
        message: "安全问题与账号不匹配",
        status: 401,
      };
    }

    const answerMatches = await compare(securityAnswer.trim().toLowerCase(), user.securityAnswerHash);
    if (!answerMatches) {
      return {
        ok: false,
        code: "INVALID_SECURITY_ANSWER",
        message: "安全问题答案错误",
        status: 401,
      };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hash(newPassword, 10),
      },
    });

    return {
      ok: true,
      data: {},
    };
  },
};
