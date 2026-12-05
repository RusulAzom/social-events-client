import { createAuthClient } from "better-auth/react";

const PROD_CLIENT_URL = "https://social-events-client-pied.vercel.app";

function normalizeOrigin(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

function isLocalhostOrigin(origin?: string): boolean {
  if (!origin) return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function resolveClientBaseURL(): string {
  // In the browser, always use window.location.origin so BetterAuth calls and
  // OAuth state/session cookies stay bound to the active origin (never localhost).
  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  const isVercel = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.VERCEL_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL
  );
  const isProd = process.env.NODE_ENV === "production" || isVercel;

  const getServerOrigin = (value?: string | null): string | undefined => {
    const normalized = normalizeOrigin(value);
    if (!normalized) return undefined;
    if (isProd && isLocalhostOrigin(normalized)) return undefined;
    return normalized;
  };

  return (
    getServerOrigin(process.env.NEXT_PUBLIC_BETTER_AUTH_URL) ||
    getServerOrigin(process.env.BETTER_AUTH_URL) ||
    getServerOrigin(process.env.NEXT_PUBLIC_APP_URL) ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : undefined) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : undefined) ||
    (isProd ? PROD_CLIENT_URL : "http://localhost:3000")
  );
}

export const authClient = createAuthClient({
  baseURL: resolveClientBaseURL(),
  fetchOptions: {
    credentials: "include",
  },
});

export const { signOut } = authClient;

export function getSocialSignInErrorDescription(
  error: unknown,
  provider = "Google"
): string {
  const err = error as { code?: unknown; message?: unknown } | null | undefined;
  const envPrefix = provider.toUpperCase().replace(/[^A-Z0-9]+/g, "_");

  if (
    err?.code === "PROVIDER_NOT_FOUND" ||
    err?.code === "CLIENT_ID_AND_SECRET_REQUIRED"
  ) {
    return `${provider} sign-in is not configured on this deployment. Set ${envPrefix}_CLIENT_ID and ${envPrefix}_CLIENT_SECRET in the environment.`;
  }

  return typeof err?.message === "string" && err.message.trim()
    ? err.message
    : `Unable to start ${provider} sign-in`;
}

export type Session = typeof authClient.$Infer.Session;
