import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import {
  conversionTables,
  essaySubmissions,
  questions,
  sessionAnswers,
  testSessions,
} from "@/lib/db/schema";
import { gradeEssay } from "@/lib/essay-grader";
import {
  blendVerbalWithEssay,
  diagnoseAnswer,
  estimateDomainScaled,
  estimateGeneralScore,
  TARGET_PACE_SECONDS,
} from "@/lib/scoring";

const SubmitPayloadSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      selectedOption: z.number().int().min(1).max(4).nullable(),
      timeSpentMs: z.number().int().min(0).max(3_600_000).default(0),
      answerChanges: z.number().int().min(0).max(100).default(0),
      flagged: z.boolean().default(false),
      isLastTwoMinutes: z.boolean().optional().default(false),
    }),
  ),
  essay: z
    .object({
      promptQuestionId: z.string(),
      essayText: z.string(),
      timeSpentMs: z.number().int().min(0).max(3_600_000).default(0),
      mode: z.enum(["short", "full"]).default("short"),
    })
    .nullable()
    .optional(),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/sessions/[id]/submit">,
) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;
  const db = getDb();

  const [session] = await db
    .select()
    .from(testSessions)
    .where(and(eq(testSessions.id, id), eq(testSessions.userId, authResult.user.id)));

  if (!session) {
    return Response.json({ error: "הסימולציה לא נמצאה." }, { status: 404 });
  }

  if (session.status === "completed") {
    return Response.json({
      sessionId: session.id,
      estimatedTotalScore: session.estimatedTotalScore,
      verbalScaled: session.verbalScaled,
      quantScaled: session.quantScaled,
      essayScaled: session.essayScaled,
    });
  }

  try {
    const body = await request.json();
    const parsed = SubmitPayloadSchema.parse(body);

    const existingAnswers = await db
      .select()
      .from(sessionAnswers)
      .where(eq(sessionAnswers.sessionId, id));

    const questionIds = existingAnswers.map((a) => a.questionId);
    const qRows =
      questionIds.length > 0
        ? await db.select().from(questions).where(inArray(questions.id, questionIds))
        : [];
    const qMap = new Map(qRows.map((q) => [q.id, q]));

    const submittedMap = new Map(parsed.answers.map((a) => [a.questionId, a]));

    let verbalCorrect = 0;
    let verbalTotal = 0;
    let quantCorrect = 0;
    let quantTotal = 0;

    for (const row of existingAnswers) {
      const q = qMap.get(row.questionId);
      if (!q) continue;
      const sub = submittedMap.get(row.questionId);
      const selected = sub?.selectedOption ?? null;
      const isCorrect =
        selected !== null && q.correctOption !== null
          ? selected === q.correctOption
          : false;
      const timeSpentMs = sub?.timeSpentMs ?? 0;
      const answerChanges = sub?.answerChanges ?? 0;
      const flagged = sub?.flagged ?? false;
      const targetPaceMs = (TARGET_PACE_SECONDS[q.subtopic] ?? 70) * 1000;

      const autoDiagnosis = diagnoseAnswer({
        isCorrect,
        timeSpentMs,
        targetPaceMs,
        difficultyTier: q.difficultyTier,
        answerChanges,
        isLastTwoMinutes: Boolean(sub?.isLastTwoMinutes),
        unanswered: selected === null,
      });

      if (q.domain === "verbal") {
        verbalTotal++;
        if (isCorrect) verbalCorrect++;
      } else {
        quantTotal++;
        if (isCorrect) quantCorrect++;
      }

      await db
        .update(sessionAnswers)
        .set({
          selectedOption: selected,
          isCorrect,
          timeSpentMs,
          answerChanges,
          flagged,
          autoDiagnosis,
        })
        .where(eq(sessionAnswers.id, row.id));
    }

    // Load official conversion tables from the primary exam in Neon (if seeded)
    const primaryExamId = qRows[0]?.examId ?? "2026-autumn";
    const convRows = await db
      .select()
      .from(conversionTables)
      .where(eq(conversionTables.examId, primaryExamId));

    const verbalTable = convRows
      .filter((r) => r.domain === "verbal")
      .map((r) => ({ rawScore: r.rawScore, scaledScore: r.scaledScore }));
    const quantTable = convRows
      .filter((r) => r.domain === "quantitative")
      .map((r) => ({ rawScore: r.rawScore, scaledScore: r.scaledScore }));
    const generalTable = convRows
      .filter((r) => r.domain === "general")
      .map((r) => ({ rawScore: r.rawScore, scaledScore: r.scaledScore }));

    const verbalMcScaled = estimateDomainScaled(
      verbalCorrect,
      verbalTotal,
      "verbal",
      verbalTable,
    );
    const quantScaled = estimateDomainScaled(
      quantCorrect,
      quantTotal,
      "quantitative",
      quantTable,
    );

    let essayScaled: number | null = null;
    if (parsed.essay && parsed.essay.essayText.trim().length > 0) {
      const essayText = parsed.essay.essayText.trim();
      const words = essayText.split(/\s+/).filter(Boolean);
      const [promptQ] = await db
        .select()
        .from(questions)
        .where(eq(questions.id, parsed.essay.promptQuestionId));

      if (words.length >= 15 && promptQ) {
        try {
          const graded = await gradeEssay({
            promptHe: promptQ.stemHe,
            essayText,
            wordCount: words.length,
            mode: parsed.essay.mode,
          });
          essayScaled = graded.scaledScore;

          await db.insert(essaySubmissions).values({
            id: `ess_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
            sessionId: id,
            userId: authResult.user.id,
            promptQuestionId: promptQ.id,
            essayText,
            wordCount: words.length,
            timeSpentMs: parsed.essay.timeSpentMs,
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
        } catch {
          // If AI Gateway is temporarily unavailable/unconfigured in local tests, still record the essay cleanly without blocking test completion
          await db.insert(essaySubmissions).values({
            id: `ess_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
            sessionId: id,
            userId: authResult.user.id,
            promptQuestionId: promptQ.id,
            essayText,
            wordCount: words.length,
            timeSpentMs: parsed.essay.timeSpentMs,
            contentScore: null,
            languageScore: null,
            scaledScore: null,
            feedbackJson: {
              contentSummary: "בדיקת ה-AI אינה זמינה כרגע בסביבה זו.",
              languageSummary: "החיבור נשמר וניתן לנסות הערכה חוזרת.",
              strengths: ["החיבור נשמר בהיסטוריית הבחינה"],
              improvements: ["הגישו הערכה חוזרת בסביבת פרודקשן מחוברת ל-AI Gateway"],
              recommendedLessonId: "writing-counter-argument",
            },
            modelUsed: "unavailable",
          });
        }
      }
    }

    const verbalScaled = blendVerbalWithEssay(verbalMcScaled, essayScaled);
    const estimatedTotalScore = estimateGeneralScore(
      verbalScaled,
      quantScaled,
      generalTable,
    );

    await db
      .update(testSessions)
      .set({
        status: "completed",
        completedAt: new Date(),
        estimatedTotalScore,
        verbalScaled,
        quantScaled,
        essayScaled,
      })
      .where(eq(testSessions.id, id));

    return Response.json({
      sessionId: id,
      estimatedTotalScore,
      verbalScaled,
      quantScaled,
      essayScaled,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "נתוני ההגשה אינם תקינים." }, { status: 400 });
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "שגיאה בשמירת הסימולציה." },
      { status: 500 },
    );
  }
}
