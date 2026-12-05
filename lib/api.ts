import { authClient } from "@/lib/auth-client";

const isProd = process.env.NODE_ENV === "production";
const PROD_API_URL = "https://social-events-server-puce.vercel.app";

// Resolve and normalize the backend API URL (strip trailing slashes).
export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  (isProd ? PROD_API_URL : "http://localhost:5000")
).replace(/\/+$/, "");

const cachedTokens = new Map<string, string>();
const tokenPromises = new Map<string, Promise<string>>();

export class AuthenticationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthenticationError";
  }
}

/**
 * Fetches a backend JWT from ${API_URL}/api/jwt
 * for the current BetterAuth session.
 */
async function fetchBackendToken(): Promise<{ token: string; sessionToken: string }> {
  const { data: session, error } = await authClient.getSession();
  const sessionToken = session?.session?.token;
  const email = session?.user?.email;

  if (error || !sessionToken || !email) {
    throw new AuthenticationError("Your sign-in session could not be verified. Please log in again.");
  }

  const cachedToken = cachedTokens.get(sessionToken);
  if (cachedToken) return { token: cachedToken, sessionToken };

  const existingRequest = tokenPromises.get(sessionToken);
  if (existingRequest) return { token: await existingRequest, sessionToken };

  const tokenRequest = (async () => {
    const res = await fetch(`${API_URL}/api/jwt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, sessionToken }),
    });

    if (!res.ok) {
      throw new AuthenticationError("Your sign-in session could not be verified. Please log in again.");
    }

    const data: { token?: string } = await res.json();
    if (!data.token) {
      throw new AuthenticationError("Your sign-in session could not be verified. Please log in again.");
    }

    cachedTokens.set(sessionToken, data.token);
    return data.token;
  })();

  tokenPromises.set(sessionToken, tokenRequest);
  try {
    return { token: await tokenRequest, sessionToken };
  } finally {
    tokenPromises.delete(sessionToken);
  }
}

/**
 * Clear cached token (e.g. on logout)
 */
export function clearCachedToken(): void {
  cachedTokens.clear();
  tokenPromises.clear();
}

/**
 * Wrapper around fetch that attaches a Bearer token when a BetterAuth session
 * is active. Use this for all protected API calls to the backend.
 */
export async function fetchWithAuth(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const credentials = await fetchBackendToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${credentials.token}`);

  const response = await fetch(input, {
    ...init,
    credentials: init?.credentials ?? "include",
    headers,
  });

  if (response.status !== 401) return response;

  cachedTokens.delete(credentials.sessionToken);
  const refreshedCredentials = await fetchBackendToken();
  headers.set("Authorization", `Bearer ${refreshedCredentials.token}`);
  return fetch(input, {
    ...init,
    credentials: init?.credentials ?? "include",
    headers,
  });
}

/**
 * Convenience helpers
 */
export const api = {
  get: (url: string, init?: RequestInit) =>
    fetchWithAuth(url, { ...init, method: "GET" }),
  post: (url: string, body?: unknown, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetchWithAuth(url, {
      ...init,
      method: "POST",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },
  put: (url: string, body?: unknown, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetchWithAuth(url, {
      ...init,
      method: "PUT",
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },
  delete: (url: string, init?: RequestInit) =>
    fetchWithAuth(url, { ...init, method: "DELETE" }),
};
