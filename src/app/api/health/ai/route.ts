import { getCurrentUser } from "@/lib/auth-session";
import { checkAiGateway } from "@/lib/ai-gateway-check";

/**
 * Live AI Gateway check: makes one real (tiny) model call.
 * Production: signed-in users only, so the public can't spend gateway credits.
 * Preview / development: open (previews sit behind Vercel deployment protection).
 */
export async function GET(request: Request) {
  if (process.env.VERCEL_ENV === "production") {
    const user = await getCurrentUser();
    if (!user) {
      return Response.json({ error: "נדרשת התחברות למערכת." }, { status: 401 });
    }
  }

  const result = await checkAiGateway(request.headers.get("x-vercel-oidc-token"));
  return Response.json(result, { status: result.ok ? 200 : 503 });
}
