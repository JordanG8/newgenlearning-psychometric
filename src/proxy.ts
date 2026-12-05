import type { NextRequest } from "next/server";
import { getNeonAuth } from "@/lib/neon-auth";

export function proxy(request: NextRequest) {
  return getNeonAuth()?.middleware({
    publicRoutes: [
      "/",
      "/sign-in",
      "/setup-check",
      "/exam",
      "/review",
      "/profile",
      "/study-hall",
    ],
  })(request);
}

export const config = {
  matcher: [
    {
      source: "/",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/sign-in",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/setup-check",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/exam",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/review",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/profile",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/study-hall",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
  ],
};
