import "server-only";
import { ApiError } from "@/lib/api/handler";
import { auth, authConfigurationReady } from "@/lib/auth";
import { getLocalDevelopmentUserId } from "@/lib/auth/local-development-identity";

export async function requireUserId(): Promise<string> {
  if (process.env.NODE_ENV === "development") {
    return getLocalDevelopmentUserId();
  }

  if (!authConfigurationReady) {
    throw new ApiError(
      503,
      "AUTHENTICATION_UNAVAILABLE",
      "Authentication is not configured.",
    );
  }

  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiError(
      401,
      "AUTHENTICATION_REQUIRED",
      "Sign in to access playlists and recommendations.",
    );
  }

  return session.user.id;
}
