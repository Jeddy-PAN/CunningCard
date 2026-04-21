import type { SecurityQuestionId } from "../../enums/security-question-id.js";
import type { AuthIdentity, SecurityQuestionOption, UserGameStats } from "../../types/auth/index.js";

export type ApiSuccess<T> = {
  success: true;
  data: T;
};

export type ApiError = {
  success: false;
  error: {
    code: string;
    message: string;
  };
};

export type RegisterRequest = {
  accountName: string;
  password: string;
  confirmPassword: string;
  nickname: string;
  securityQuestionId: SecurityQuestionId;
  securityAnswer: string;
  captchaId: string;
  captchaAnswer: string;
};

export type LoginRequest = {
  accountName: string;
  password: string;
  captchaId: string;
  captchaAnswer: string;
};

export type UpgradeGuestRequest = {
  accountName: string;
  password: string;
  confirmPassword: string;
  nickname: string;
  securityQuestionId: SecurityQuestionId;
  securityAnswer: string;
  captchaId: string;
  captchaAnswer: string;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
};

export type ForgotPasswordRequest = {
  accountName: string;
  securityQuestionId: SecurityQuestionId;
  securityAnswer: string;
  newPassword: string;
  confirmNewPassword: string;
  captchaId: string;
  captchaAnswer: string;
};

export type GuestEnterResponse = ApiSuccess<{
  user: {
    id: string;
    nickname: string;
    identityType: "GUEST";
  };
}>;

export type AuthMeResponse = ApiSuccess<{
  user: AuthIdentity;
  stats: UserGameStats | null;
}>;

export type CaptchaResponse = ApiSuccess<{
  captchaId: string;
  captchaImage: string;
}>;

export type SecurityQuestionsResponse = ApiSuccess<{
  questions: SecurityQuestionOption[];
}>;
