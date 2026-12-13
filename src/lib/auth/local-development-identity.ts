import "server-only";
import { ApiError } from "@/lib/api/handler";
import { getDatabaseClient } from "@/lib/db/client";

const LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";
const LOCAL_USER_EMAIL = "vibesync-local-dev@localhost.invalid";

export async function getLocalDevelopmentUserId(): Promise<string> {
  if (process.env.NODE_ENV !== "development") {
    throw new ApiError(
      403,
      "LOCAL_AUTH_DISABLED",
      "The local development identity is only available in development mode.",
    );
  }

  const user = await getDatabaseClient().user.upsert({
    where: { email: LOCAL_USER_EMAIL },
    create: {
      id: LOCAL_USER_ID,
      email: LOCAL_USER_EMAIL,
      name: "VibeSync Local Developer",
    },
    update: {},
    select: { id: true },
  });

  return user.id;
}
