import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { essaySubmissions, questions } from "@/lib/db/schema";
import { gradeEssay } from "@/lib/essay-grader";

const GradeEssaySchema = z.object({
  promptQuestionId: z.string().min(1),
  essayText: z.string().min(40),
  timeSpentMs: z.number().int().min(0).max(3_600_000).default(0),
  mode: z.enum(["short", "full"]).default("short"),
  sessionId: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const db = getDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [rateRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(essaySubmissions)
    .where(
      and(
        eq(essaySubmissions.userId, authResult.user.id),
        gte(essaySubmissions.createdAt, since),
      ),
    );

  if ((rateRow?.count ?? 0) >= 10) {
    return Response.json(
      { error: "הגעתם למגבלה היומית של 10 בדיקות חיבור (הגנה מפני עומס על AI Gateway)." },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const parsed = GradeEssaySchema.parse(body);

    const [promptQ] = await db
      .select()
      .from(questions)
      .where(eq(questions.id, parsed.promptQuestionId));

    if (!promptQ) {
      return Response.json({ error: "נושא החיבור לא נמצא." }, { status: 404 });
    }

    const words = parsed.essayText.trim().split(/\s+/).filter(Boolean);
    const graded = await gradeEssay({
      promptHe: promptQ.stemHe,
      essayText: parsed.essayText.trim(),
      wordCount: words.length,
      mode: parsed.mode,
    });

    const submissionId = `ess_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    await db.insert(essaySubmissions).values({
      id: submissionId,
      sessionId: parsed.sessionId ?? null,
      userId: authResult.user.id,
      promptQuestionId: promptQ.id,
      essayText: parsed.essayText.trim(),
      wordCount: words.length,
      timeSpentMs: parsed.timeSpentMs,
      contentScore: graded.contentScore,
      languageScore: graded.languageScore,
      scaledScore: graded.scaledScore,
      feedbackJson: {
        contentSummary: graded.contentSummary,
        languageSummary: graded.languageSummary,
        strengths: graded.strengths,
        improvements: graded.improvements,
        recommendedLessonId: graded.recommendedLessonId,
      },
      modelUsed: graded.modelUsed,
    });

    return Response.json({ submissionId, ...graded });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "החיבור קצר מדי או לא תקין." }, { status: 400 });
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "שגיאה בהערכת החיבור." },
      { status: 500 },
    );
  }
}
