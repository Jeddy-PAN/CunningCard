export const env = {
  appUrl: process.env.APP_URL ?? "http://localhost:5173",
  cookieSecure:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production" ||
        (process.env.APP_URL ?? "").startsWith("https://"),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET ?? "replace_me",
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 2567),
  trustProxy:
    process.env.TRUST_PROXY !== undefined
      ? Number(process.env.TRUST_PROXY)
      : process.env.NODE_ENV === "production"
        ? 1
        : 0,
};

if (env.nodeEnv === "production" && (!env.jwtSecret || env.jwtSecret === "replace_me")) {
  throw new Error("JWT_SECRET must be set to a strong secret in production.");
}
