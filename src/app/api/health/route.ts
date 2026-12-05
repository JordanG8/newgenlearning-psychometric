import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { niteExams, questions, studyLessons } from "@/lib/db/schema";

export async function GET(request: Request) {
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const neonAuthConfigured = Boolean(
    process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_COOKIE_SECRET,
  );
  const aiGatewayConfigured = Boolean(
    process.env.VERCEL_OIDC_TOKEN ||
      process.env.AI_GATEWAY_API_KEY ||
      request.headers.get("x-vercel-oidc-token"),
  );

  if (!databaseConfigured) {
    return Response.json(
      {
        ok: false,
        databaseConnected: false,
        databaseConfigured,
        neonAuthConfigured,
        aiGatewayConfigured,
        counts: null,
      },
      { status: 503 },
    );
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    const [examCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(niteExams);
    const [questionCountRow] = await db
      .select({
        total: sql<number>`count(*)::int`,
        verified: sql<number>`count(*) filter (where ${questions.qaVerified} = true)::int`,
      })
      .from(questions);
    const [lessonCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(studyLessons);

    return Response.json({
      ok: true,
      databaseConnected: true,
      databaseConfigured,
      neonAuthConfigured,
      aiGatewayConfigured,
      counts: {
        exams: examCountRow?.count ?? 0,
        questionsTotal: questionCountRow?.total ?? 0,
        questionsVerified: questionCountRow?.verified ?? 0,
        studyLessons: lessonCountRow?.count ?? 0,
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        databaseConnected: false,
        databaseConfigured,
        neonAuthConfigured,
        aiGatewayConfigured,
        error: error instanceof Error ? error.message : "Database error",
      },
      { status: 503 },
    );
  }
}
