import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { essaySubmissions, studyLessons } from "@/lib/db/schema";
import { SUBTOPIC_LABELS_HE, TARGET_PACE_SECONDS } from "@/lib/scoring";
import { loadExamPayloadForSession } from "@/lib/session-generator";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/sessions/[id]">,
) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;
  const payload = await loadExamPayloadForSession(id, authResult.user.id);
  if (!payload) {
    return Response.json({ error: "הסימולציה לא נמצאה." }, { status: 404 });
  }

  const { session, answerRows, qMap, cMap, eMap, isCompleted, config } = payload;

  const essayQuestion = config.essayQuestionId
    ? qMap.get(config.essayQuestionId) ?? null
    : null;
  const essayExam = essayQuestion ? eMap.get(essayQuestion.examId) : null;

  let essaySubmission = null;
  let recommendedLesson = null;
  if (isCompleted) {
    const db = getDb();
    const [sub] = await db
      .select()
      .from(essaySubmissions)
      .where(eq(essaySubmissions.sessionId, id))
      .orderBy(desc(essaySubmissions.createdAt));
    essaySubmission = sub ?? null;

    // Determine primary leak lesson for this session
    const missedSubtopics = new Map<string, number>();
    for (const ans of answerRows) {
      if (ans.isCorrect === false) {
        const q = qMap.get(ans.questionId);
        if (q) {
          missedSubtopics.set(q.subtopic, (missedSubtopics.get(q.subtopic) ?? 0) + 1);
        }
      }
    }
    const topMissed = Array.from(missedSubtopics.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topMissed) {
      const [lesson] = await db
        .select({
          id: studyLessons.id,
          titleHe: studyLessons.titleHe,
          subtopic: studyLessons.subtopic,
        })
        .from(studyLessons)
        .where(eq(studyLessons.subtopic, topMissed as never));
      recommendedLesson = lesson ?? null;
    }
  }

  const items = answerRows.map((ans) => {
    const q = qMap.get(ans.questionId)!;
    const cluster = q.clusterId ? cMap.get(q.clusterId) ?? null : null;
    const exam = eMap.get(q.examId);

    return {
      answerId: ans.id,
      questionId: q.id,
      sectionIndex: ans.sectionIndex,
      orderInSection: ans.orderInSection,
      domain: q.domain,
      subtopic: q.subtopic,
      subtopicHe: SUBTOPIC_LABELS_HE[q.subtopic],
      targetPaceSec: TARGET_PACE_SECONDS[q.subtopic] ?? 70,
      difficultyTier: q.difficultyTier,
      stemHe: q.stemHe,
      options: q.optionsJson,
      assetUrl: q.assetId ? `/api/assets/${q.assetId}` : null,
      cluster: cluster
        ? {
            id: cluster.id,
            clusterType: cluster.clusterType,
            titleHe: cluster.titleHe,
            bodyHe: cluster.bodyHe,
            assetUrl: cluster.assetId ? `/api/assets/${cluster.assetId}` : null,
          }
        : null,
      selectedOption: ans.selectedOption,
      timeSpentMs: ans.timeSpentMs,
      answerChanges: ans.answerChanges,
      flagged: ans.flagged,
      // Security: NEVER expose correctOption or answer key while exam is in_progress
      ...(isCompleted
        ? {
            correctOption: q.correctOption,
            isCorrect: ans.isCorrect,
            autoDiagnosis: ans.autoDiagnosis,
            userNote: ans.userNote,
            pageNumber: q.pageNumber,
            examTitleHe: exam?.titleHe ?? "מאל״ו",
            pdfDeepLink: `${exam?.pdfUrl ?? "https://www.nite.org.il/practice-tests/"}#page=${q.pageNumber}`,
          }
        : {}),
    };
  });

  return Response.json({
    session: {
      id: session.id,
      mode: session.mode,
      status: session.status,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      estimatedTotalScore: session.estimatedTotalScore,
      verbalScaled: session.verbalScaled,
      quantScaled: session.quantScaled,
      essayScaled: session.essayScaled,
      minutes: config.minutes ?? 30,
      essayMode: config.essayMode ?? "short",
      essayMinutes: config.essayMinutes ?? 10,
      sectionDefinitions: config.sectionDefinitions ?? [],
    },
    essayPrompt: essayQuestion
      ? {
          questionId: essayQuestion.id,
          stemHe: essayQuestion.stemHe,
          pageNumber: essayQuestion.pageNumber,
          pdfDeepLink: `${essayExam?.pdfUrl ?? "https://www.nite.org.il/practice-tests/"}#page=${essayQuestion.pageNumber}`,
        }
      : null,
    essaySubmission,
    recommendedLesson,
    items,
  });
}
