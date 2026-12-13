import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type NextAuthConfig } from "next-auth";
import { env } from "@/config/env";
import { getDatabaseClient } from "@/lib/db/client";

function createOidcProvider(): NextAuthConfig["providers"][number] | null {
  const { AUTH_OIDC_ISSUER, AUTH_OIDC_CLIENT_ID, AUTH_OIDC_CLIENT_SECRET } =
    env;
  if (!AUTH_OIDC_ISSUER || !AUTH_OIDC_CLIENT_ID || !AUTH_OIDC_CLIENT_SECRET) {
    return null;
  }

  return {
    id: "vibesync-oidc",
    name: "OpenID Connect",
    type: "oidc",
    issuer: AUTH_OIDC_ISSUER,
    clientId: AUTH_OIDC_CLIENT_ID,
    clientSecret: AUTH_OIDC_CLIENT_SECRET,
    authorization: {
      params: { scope: "openid email profile" },
    },
  };
}

const oidcProvider = createOidcProvider();
const adapter = env.DATABASE_URL
  ? PrismaAdapter(getDatabaseClient())
  : undefined;

export const authConfigurationReady = Boolean(
  env.AUTH_SECRET && oidcProvider && adapter,
);

export function isLocalDevelopmentAuthEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  providers: oidcProvider ? [oidcProvider] : [],
  secret: env.AUTH_SECRET,
  session: { strategy: "database" },
  trustHost: env.AUTH_TRUST_HOST,
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
});
