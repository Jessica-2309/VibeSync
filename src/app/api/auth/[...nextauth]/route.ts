import { NextResponse, type NextRequest } from "next/server";
import { authConfigurationReady, handlers } from "@/lib/auth";

function unavailableResponse() {
  return NextResponse.json(
    {
      error: {
        code: "AUTHENTICATION_UNAVAILABLE",
        message: "Authentication is not configured.",
      },
    },
    { status: 503 },
  );
}

export async function GET(request: NextRequest) {
  if (!authConfigurationReady) return unavailableResponse();
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (!authConfigurationReady) return unavailableResponse();
  return handlers.POST(request);
}
