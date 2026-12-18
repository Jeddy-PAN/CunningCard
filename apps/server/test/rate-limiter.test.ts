import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Request, Response } from "express";

import { createRateLimiter } from "../src/app/rate-limiter.js";

function createMockRequest(ip: string) {
  return {
    ip,
    socket: { remoteAddress: ip },
  } as unknown as Request;
}

function createMockResponse() {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown = null;

  const response = {
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
      return response;
    },
    status(code: number) {
      statusCode = code;
      return response;
    },
    json(payload: unknown) {
      body = payload;
      return response;
    },
  } as unknown as Response;

  return {
    response,
    getStatus: () => statusCode,
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    getBody: () => body,
  };
}

describe("createRateLimiter", () => {
  it("allows requests within limit, returns 429 with Retry-After on excess, isolates IPs, and resets after window", (t) => {
    t.mock.timers.enable({ apis: ["Date"] });

    const limiter = createRateLimiter({
      windowMs: 10_000,
      maxRequests: 2,
      keyPrefix: "test",
      message: "Too many test requests",
    });

    for (let i = 0; i < 2; i += 1) {
      const mockRes = createMockResponse();
      let nextCalled = false;
      limiter(createMockRequest("10.0.0.1"), mockRes.response, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
      assert.equal(mockRes.getStatus(), 200);
    }

    const blockedRes = createMockResponse();
    let blockedNext = false;
    limiter(createMockRequest("10.0.0.1"), blockedRes.response, () => {
      blockedNext = true;
    });
    assert.equal(blockedNext, false);
    assert.equal(blockedRes.getStatus(), 429);
    assert.equal(Number(blockedRes.getHeader("retry-after")), 10);
    assert.deepEqual(blockedRes.getBody(), {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many test requests",
      },
    });

    // Different IP remains unaffected
    const otherIpRes = createMockResponse();
    let otherNext = false;
    limiter(createMockRequest("10.0.0.2"), otherIpRes.response, () => {
      otherNext = true;
    });
    assert.equal(otherNext, true);

    // Advance past windowMs -> limit resets
    t.mock.timers.tick(10_001);
    const afterWindowRes = createMockResponse();
    let afterNext = false;
    limiter(createMockRequest("10.0.0.1"), afterWindowRes.response, () => {
      afterNext = true;
    });
    assert.equal(afterNext, true);

    // Explicit reset() clears all buckets
    limiter.reset();
    const afterResetRes = createMockResponse();
    let resetNext = false;
    limiter(createMockRequest("10.0.0.1"), afterResetRes.response, () => {
      resetNext = true;
    });
    assert.equal(resetNext, true);
  });
});
