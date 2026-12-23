/**
 * Shared API client for Passline POS.
 * Uses credentials: 'include' for httpOnly JWT cookies and parses { success, data, error }.
 */

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?:
    | {
        code?: string;
        message?: string;
        details?: unknown;
      }
    | string
    | null;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code = "API_ERROR", details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TOKEN_STORAGE_KEY = "passline_auth_token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configured) {
    return "";
  }
  return configured.replace(/\/+$/, "");
}

function extractErrorInfo(
  payload: unknown,
  fallbackStatus: number
): { message: string; code: string; details?: unknown } {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const rawError = record.error;

    if (typeof rawError === "string" && rawError.trim().length > 0) {
      return {
        message: rawError,
        code: typeof record.code === "string" ? record.code : `HTTP_${fallbackStatus}`,
      };
    }

    if (rawError && typeof rawError === "object") {
      const errObj = rawError as Record<string, unknown>;
      const message =
        typeof errObj.message === "string" && errObj.message.trim().length > 0
          ? errObj.message
          : `Request failed with status ${fallbackStatus}`;
      const code =
        typeof errObj.code === "string" && errObj.code.trim().length > 0
          ? errObj.code
          : `HTTP_${fallbackStatus}`;
      return { message, code, details: errObj.details };
    }

    if (typeof record.message === "string" && record.message.trim().length > 0) {
      return {
        message: record.message,
        code: typeof record.code === "string" ? record.code : `HTTP_${fallbackStatus}`,
      };
    }
  }

  return {
    message: `Request failed with status ${fallbackStatus}`,
    code: `HTTP_${fallbackStatus}`,
  };
}

export async function requestJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: "include",
      headers,
    });
  } catch (networkError) {
    const msg =
      networkError instanceof Error
        ? networkError.message
        : "Unable to reach the restaurant server";
    throw new ApiClientError(msg, 0, "NETWORK_ERROR");
  }

  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    parsedBody = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const info = extractErrorInfo(parsedBody, response.status);
    throw new ApiClientError(info.message, response.status, info.code, info.details);
  }

  if (parsedBody && typeof parsedBody === "object" && "success" in parsedBody) {
    const envelope = parsedBody as ApiEnvelope<T>;
    if (!envelope.success) {
      const info = extractErrorInfo(parsedBody, response.status);
      throw new ApiClientError(info.message, response.status, info.code, info.details);
    }
    return envelope.data;
  }

  return parsedBody as T;
}

export const api = {
  get: <T>(path: string, init?: RequestInit) =>
    requestJson<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    requestJson<T>(path, {
      ...init,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T>(path: string, body?: unknown, init?: RequestInit) =>
    requestJson<T>(path, {
      ...init,
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
    requestJson<T>(path, {
      ...init,
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  delete: <T>(path: string, init?: RequestInit) =>
    requestJson<T>(path, { ...init, method: "DELETE" }),
};
