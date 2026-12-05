import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { MongoClient } from "mongodb";

const PROD_CLIENT_URL = "https://social-events-client-pied.vercel.app";
const PROD_SERVER_URL = "https://social-events-server-puce.vercel.app";

const isProd = process.env.NODE_ENV === "production";
const isVercel = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.VERCEL_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL
);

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

function getEnvOrigin(value?: string | null): string | undefined {
  const normalized = normalizeOrigin(value);
  if (!normalized) return undefined;
  // Prevent a copied .env.local localhost URL from breaking Vercel deployments
  if (isVercel && isLocalhostOrigin(normalized)) return undefined;
  return normalized;
}

const globalForMongo = globalThis as typeof globalThis & {
  __mongoClientPromise?: Promise<MongoClient>;
};

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  throw new Error("MONGODB_URI is not configured.");
}

if (!globalForMongo.__mongoClientPromise) {
  const client = new MongoClient(mongoUri);
  globalForMongo.__mongoClientPromise = client.connect();
}

const client = await globalForMongo.__mongoClientPromise;
const db = client.db("social-events");

// Resolve a canonical baseURL so OAuth redirect_uri matches the registered
// GitHub OAuth callback URL (https://social-events-client-pied.vercel.app/api/auth/callback/github)
// and state cookies stay bound to the same host.
const baseURL =
  getEnvOrigin(process.env.BETTER_AUTH_URL) ||
  getEnvOrigin(process.env.NEXT_PUBLIC_BETTER_AUTH_URL) ||
  getEnvOrigin(process.env.NEXT_PUBLIC_APP_URL) ||
  getEnvOrigin(process.env.CLIENT_URL) ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
    : undefined) ||
  (isVercel || isProd ? PROD_CLIENT_URL : "http://localhost:3000");

const trustedOrigins = Array.from(
  new Set(
    [
      baseURL,
      getEnvOrigin(process.env.CLIENT_URL),
      getEnvOrigin(process.env.NEXT_PUBLIC_APP_URL),
      getEnvOrigin(process.env.NEXT_PUBLIC_BETTER_AUTH_URL),
      getEnvOrigin(process.env.BETTER_AUTH_URL),
      getEnvOrigin(process.env.NEXT_PUBLIC_API_URL),
      PROD_CLIENT_URL,
      PROD_SERVER_URL,
      "https://social-events-client-*.vercel.app",
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
        : undefined,
      process.env.VERCEL_BRANCH_URL
        ? `https://${process.env.VERCEL_BRANCH_URL.trim()}`
        : undefined,
      process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL.trim()}`
        : undefined,
      ...(isVercel ? [] : ["http://localhost:3000", "http://127.0.0.1:3000"]),
    ].filter((o): o is string => Boolean(o))
  )
);

const useSecure = isProd || isVercel || baseURL.startsWith("https://");

export const auth = betterAuth({
  database: mongodbAdapter(db),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      redirectURI: `${baseURL}/api/auth/callback/github`,
    },
  },
  advanced: {
    trustedProxyHeaders: true,
    useSecureCookies: useSecure,
    defaultCookieAttributes: {
      sameSite: "lax",
      secure: useSecure,
      httpOnly: true,
      path: "/",
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
