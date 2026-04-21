import type { ApiError, ApiSuccess } from "@cunning-card/shared";

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ??
  "http://localhost:2567";

type ApiEnvelope<T> = ApiSuccess<T> | ApiError;

export class HttpRequestError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    status: number,
  ) {
    super(message);
    this.name = "HttpRequestError";
    this.code = code;
    this.status = status;
  }
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || !payload || !payload.success) {
    const status = response.status || 500;
    const code = payload && !payload.success ? payload.error.code : "HTTP_REQUEST_FAILED";
    const message =
      payload && !payload.success ? payload.error.message : `请求失败，状态码 ${status}`;

    throw new HttpRequestError(code, message, status);
  }

  return payload.data;
}
