import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ErrorCode, IdentityType } from "@cunning-card/shared";

import { authService } from "../src/modules/auth/auth.service.js";
import { authTokens } from "../src/modules/auth/auth.tokens.js";
import { captchaService } from "../src/modules/auth/captcha.service.js";

function extractCaptchaAnswer(captchaImage: string) {
  const base64 = captchaImage.split(",")[1] ?? "";
  const svg = Buffer.from(base64, "base64").toString("utf8");
  const match = svg.match(/>([A-Z0-9]{4})</);
  return match?.[1] ?? "";
}

describe("auth & captcha services", () => {
  it("captchaService issues valid SVG captcha, verifies case-insensitively once, and defends invalid types", () => {
    const issued = captchaService.issue();
    const answer = extractCaptchaAnswer(issued.captchaImage);
    assert.equal(answer.length, 4);

    const badType = captchaService.verify(null as unknown as string, "ABCD");
    assert.deepEqual(badType, { ok: false, code: "INVALID_CAPTCHA" });

    const okResult = captchaService.verify(issued.captchaId, answer.toLowerCase());
    assert.deepEqual(okResult, { ok: true });

    // Single-use: second attempt must expire/fail
    const replayResult = captchaService.verify(issued.captchaId, answer);
    assert.deepEqual(replayResult, { ok: false, code: "CAPTCHA_EXPIRED" });
  });

  it("authTokens signs and verifies Guest and Registered payloads", () => {
    const guestToken = authTokens.sign({
      identityType: IdentityType.Guest,
      guestId: "g-1",
      nickname: "游客TEST",
    });
    const guestPayload = authTokens.verify(guestToken);
    assert.equal(guestPayload?.identityType, IdentityType.Guest);

    const regToken = authTokens.sign({
      identityType: IdentityType.Registered,
      userId: "u-1",
    });
    const regPayload = authTokens.verify(regToken);
    assert.equal(regPayload?.identityType, IdentityType.Registered);

    assert.equal(authTokens.verify("invalid.jwt.token"), null);
    assert.equal(authTokens.verify(null), null);
  });

  it("authService handles guestEnter, getMe, and malformed inputs without throwing", async () => {
    const guestRes = authService.guestEnter();
    assert.equal(guestRes.ok, true);
    if (guestRes.ok) {
      assert.equal(guestRes.data.user.identityType, IdentityType.Guest);
      assert.ok(guestRes.data.user.nickname.startsWith("游客"));
      const verified = authTokens.verify(guestRes.data.token);
      assert.ok(verified);

      const me = await authService.getMe(verified);
      assert.equal(me.ok, true);
      if (me.ok) {
        assert.equal(me.data.stats, null);
      }
    }

    const unauthMe = await authService.getMe(null);
    assert.equal(unauthMe.ok, false);
    if (!unauthMe.ok) {
      assert.equal(unauthMe.code, ErrorCode.Unauthorized);
      assert.equal(unauthMe.status, 401);
    }

    const emptyLogin = await authService.login({} as never);
    assert.equal(emptyLogin.ok, false);

    const emptyRegister = await authService.register({} as never);
    assert.equal(emptyRegister.ok, false);

    const emptyForgot = await authService.forgotPassword({} as never);
    assert.equal(emptyForgot.ok, false);
  });
});
