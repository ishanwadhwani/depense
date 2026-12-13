/**
 * All API calls go to "/api/..." on this same site. Next.js forwards them to
 * the backend (see `rewrites` in next.config.ts).
 *
 * Login lives in an httpOnly cookie that the browser attaches automatically
 * to these same-origin requests. Page JavaScript never sees the token, so an
 * XSS bug cannot steal it. Never store tokens in localStorage.
 */
export const API_URL = "/api";

/** Fired when the backend says the session is gone, so the app can log out. */
export const UNAUTHORIZED_EVENT = "depense:unauthorized";

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function fallbackMessage(status: number) {
  if (status === 401) return "Please log in to continue.";
  if (status === 403) return "You do not have access to this.";
  if (status === 404) return "We could not find that.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return "Something went wrong. Please try again.";
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "same-origin",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError(
      "Could not reach Depense. Check your connection and try again.",
      0
    );
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !endpoint.startsWith("/auth/") && typeof window !== "undefined") {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : fallbackMessage(res.status);
    throw new ApiError(message, res.status, data);
  }
  return data as T;
}

const withBody = (method: string, body?: unknown, signal?: AbortSignal): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
  signal,
});

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiFetch<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => apiFetch<T>(path, withBody("POST", body)),
  patch: <T>(path: string, body?: unknown) => apiFetch<T>(path, withBody("PATCH", body)),
  del: <T>(path: string, body?: unknown) => apiFetch<T>(path, withBody("DELETE", body)),
};

/** Readable message for any thrown value. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again.") {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function isAbort(err: unknown) {
  return err instanceof DOMException && err.name === "AbortError";
}
