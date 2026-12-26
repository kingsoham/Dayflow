import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@/db";
import * as schema from "@/db/schema";

const globalForAuth = globalThis as unknown as {
  dayflowAuth?: ReturnType<typeof createAuth>;
};

function getTrustedOrigins(): string[] {
  const origins = new Set<string>([
    "https://dayflow.cc.cd",
    "https://www.dayflow.cc.cd",
  ]);
  const primary = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (primary) origins.add(primary.replace(/\/+$/, ""));
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }
  return Array.from(origins);
}

function createAuth() {
  const isProd = process.env.NODE_ENV === "production";
  const baseURL =
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (isProd ? "https://dayflow.cc.cd" : "http://localhost:3000");

  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL,
    trustedOrigins: getTrustedOrigins(),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 15,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60, max: 5 },
      },
    },
    advanced: {
      useSecureCookies: isProd,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
    },
    user: {
      additionalFields: {
        ageConfirmed: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: true,
        },
        consentAt: {
          type: "date",
          required: false,
          input: true,
        },
      },
    },
  });
}

export function getAuth() {
  if (!globalForAuth.dayflowAuth) {
    globalForAuth.dayflowAuth = createAuth();
  }
  return globalForAuth.dayflowAuth;
}
