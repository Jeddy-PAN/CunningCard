import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

import { env } from "../config/env.js";
import { authRouter } from "../modules/auth/auth.router.js";

export function createApp() {
  const app = express();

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

  app.use("/api/v1/auth", authRouter);

  return app;
}
