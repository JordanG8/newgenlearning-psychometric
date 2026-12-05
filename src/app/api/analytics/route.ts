import { connection } from "next/server";
import { getUserAnalytics } from "@/lib/analytics";
import { requireUser } from "@/lib/auth-session";

export async function GET() {
  await connection();
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const payload = await getUserAnalytics(authResult.user.id);
  return Response.json(payload);
}
