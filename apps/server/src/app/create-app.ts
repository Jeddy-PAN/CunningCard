import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";

import { env } from "../config/env.js";
import { authRouter } from "../modules/auth/auth.router.js";
import { prisma } from "../services/prisma.js";

export function createApp() {
  const app = express();

  if (env.trustProxy > 0) {
    app.set("trust proxy", env.trustProxy);
  }

  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.get("/api/v1/health", (_request, response) => {
    response.json({
      success: true,
      data: {
        status: "ok",
      },
    });
  });

  app.get("/api/v1/ready", async (_request, response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      response.json({
        success: true,
        data: {
          status: "ready",
          database: "ok",
        },
      });
    } catch {
      response.status(503).json({
        success: false,
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "数据库连接不可用",
        },
      });
    }
  });

  app.use("/api/v1/auth", authRouter);

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (
      error instanceof SyntaxError &&
      "status" in error &&
      (error as { status?: number }).status === 400
    ) {
      response.status(400).json({
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "请求体 JSON 格式错误",
        },
      });
      return;
    }

    console.error("[server] unhandled HTTP error", error);
    response.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "服务器内部错误",
      },
    });
  });

  return app;
}
