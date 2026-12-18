import { randomUUID } from "node:crypto";

const CAPTCHA_TTL_MS = 5 * 60 * 1000;

type CaptchaEntry = {
  answer: string;
  expiresAt: number;
};

const captchaStore = new Map<string, CaptchaEntry>();

const charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createAnswer(length = 4) {
  return Array.from({ length }, () => charset[Math.floor(Math.random() * charset.length)]).join("");
}

function toDataUri(svg: string) {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function buildSvg(answer: string) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="132" height="48" viewBox="0 0 132 48">
      <rect width="132" height="48" rx="12" fill="#10211d" />
      <path d="M12 36 C32 12, 54 40, 76 18 S112 12, 120 28" stroke="#d3b25b" stroke-width="2" fill="none" opacity="0.4" />
      <text x="66" y="31" text-anchor="middle" font-size="22" font-family="Segoe UI, sans-serif" fill="#f2efe8" letter-spacing="6">${answer}</text>
    </svg>
  `.trim();
}

function pruneExpired() {
  const now = Date.now();
  for (const [id, entry] of captchaStore.entries()) {
    if (entry.expiresAt <= now) {
      captchaStore.delete(id);
    }
  }
}

export const captchaService = {
  issue() {
    pruneExpired();

    const captchaId = randomUUID();
    const answer = createAnswer();

    captchaStore.set(captchaId, {
      answer,
      expiresAt: Date.now() + CAPTCHA_TTL_MS,
    });

    return {
      captchaId,
      captchaImage: toDataUri(buildSvg(answer)),
    };
  },

  verify(captchaId: string, captchaAnswer: string) {
    pruneExpired();

    if (typeof captchaId !== "string" || typeof captchaAnswer !== "string" || !captchaId.trim()) {
      return { ok: false as const, code: "INVALID_CAPTCHA" };
    }

    const entry = captchaStore.get(captchaId);

    if (!entry) {
      return { ok: false as const, code: "CAPTCHA_EXPIRED" };
    }

    captchaStore.delete(captchaId);

    if (entry.answer !== captchaAnswer.trim().toUpperCase()) {
      return { ok: false as const, code: "INVALID_CAPTCHA" };
    }

    return { ok: true as const };
  },
};
