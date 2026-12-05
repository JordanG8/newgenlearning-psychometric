import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "./db";
import {
  essaySubmissions,
  lessonProgress,
  niteExams,
  questions,
  sessionAnswers,
  studyLessons,
  testSessions,
  type SubtopicSlug,
} from "./db/schema";
import {
  buildPolygonAndLeaks,
  computeFlowState,
  SUBTOPIC_LABELS_HE,
  type AnalyticsAnswerRecord,
  type FlowSummary,
  type PointLeak,
  type PolygonAxis,
} from "./scoring";

export interface TestHistoryItem {
  id: string;
  dateLabel: string;
  durationMinutes: number;
  domainsLabel: string;
  estimatedTotalScore: number | null;
  verbalScaled: number | null;
  quantScaled: number | null;
  essayScaled: number | null;
  status: string;
}

export interface UserAnalyticsPayload {
  hasData: boolean;
  totalQuestionsSolved: number;
  totalSimulations: number;
  streakDays: number;
  latestScore: number | null;
  scoreDelta: number | null;
  latestDateLabel: string | null;
  latestSessionId: string | null;
  verbalScaled: number | null;
  quantScaled: number | null;
  essayScaled: number | null;
  flow: FlowSummary;
  axes: PolygonAxis[];
  leaks: PointLeak[];
  history: TestHistoryItem[];
}

function formatHeDate(date: Date): string {
  return date.toLocaleDateString("he-IL", {
    day: "numeric",
    month: "short",
  });
}

function computeStreakDays(dates: Date[]): number {
  if (dates.length === 0) return 0;
  const dayKeys = Array.from(
    new Set(
      dates.map((d) => {
        const iso = d.toISOString().slice(0, 10);
        return iso;
      }),
    ),
  ).sort((a, b) => (a > b ? -1 : 1));

  if (dayKeys.length === 0) return 0;
  let streak = 1;
  for (let i = 0; i < dayKeys.length - 1; i++) {
    const cur = new Date(dayKeys[i] + "T00:00:00Z").getTime();
    const next = new Date(dayKeys[i + 1] + "T00:00:00Z").getTime();
    const diffDays = Math.round((cur - next) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export async function getUserAnalytics(userId: string): Promise<UserAnalyticsPayload> {
  const db = getDb();

  const [sessions, essays, lessons, progressRows] = await Promise.all([
    db
      .select()
      .from(testSessions)
      .where(eq(testSessions.userId, userId))
      .orderBy(desc(testSessions.startedAt)),
    db
      .select()
      .from(essaySubmissions)
      .where(eq(essaySubmissions.userId, userId))
      .orderBy(desc(essaySubmissions.createdAt)),
    db
      .select({
        id: studyLessons.id,
        subtopic: studyLessons.subtopic,
        titleHe: studyLessons.titleHe,
      })
      .from(studyLessons),
    db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId)),
  ]);

  const completedSessions = sessions.filter((s) => s.status === "completed");
  const sessionIds = completedSessions.map((s) => s.id);

  const rawAnswers =
    sessionIds.length > 0
      ? await db
          .select()
          .from(sessionAnswers)
          .where(inArray(sessionAnswers.sessionId, sessionIds))
      : [];

  const qIds = Array.from(new Set(rawAnswers.map((a) => a.questionId)));
  const qRows =
    qIds.length > 0
      ? await db.select().from(questions).where(inArray(questions.id, qIds))
      : [];
  const qMap = new Map(qRows.map((q) => [q.id, q]));

  const examIds = Array.from(new Set(qRows.map((q) => q.examId)));
  const eRows =
    examIds.length > 0
      ? await db.select().from(niteExams).where(inArray(niteExams.id, examIds))
      : [];
  const eMap = new Map(eRows.map((e) => [e.id, e]));

  const sMap = new Map(completedSessions.map((s) => [s.id, s]));

  const answerRecords: AnalyticsAnswerRecord[] = [];
  const flowInputs: Array<{
    isCorrect: boolean | null;
    timeSpentMs: number;
    subtopic: SubtopicSlug;
  }> = [];

  for (const ans of rawAnswers) {
    const q = qMap.get(ans.questionId);
    const s = sMap.get(ans.sessionId);
    if (!q || !s) continue;
    const exam = eMap.get(q.examId);
    answerRecords.push({
      questionId: q.id,
      questionNumber: q.questionNumber,
      pageNumber: q.pageNumber,
      pdfUrl: exam?.pdfUrl ?? "https://www.nite.org.il/practice-tests/",
      examTitleHe: exam?.titleHe ?? "מאל״ו",
      subtopic: q.subtopic,
      difficultyTier: q.difficultyTier,
      isCorrect: ans.isCorrect,
      timeSpentMs: ans.timeSpentMs,
      sessionMode: s.mode,
      sessionDateLabel: formatHeDate(s.completedAt ?? s.startedAt),
    });
    flowInputs.push({
      isCorrect: ans.isCorrect,
      timeSpentMs: ans.timeSpentMs,
      subtopic: q.subtopic,
    });
  }

  const flow = computeFlowState(flowInputs);

  const lockedLessonIds = new Set(
    progressRows.filter((p) => p.status === "locked_in").map((p) => p.lessonId),
  );
  const { axes, leaks } = buildPolygonAndLeaks(
    answerRecords,
    essays.map((e) => ({
      contentScore: e.contentScore,
      languageScore: e.languageScore,
      recommendedLessonId: e.feedbackJson?.recommendedLessonId ?? null,
    })),
    lessons,
  );

  // Demote leaks already locked in via Study Hall unless no other leaks exist
  const activeLeaks = leaks.filter((l) => !lockedLessonIds.has(l.lessonId));
  const finalLeaks = (activeLeaks.length > 0 ? activeLeaks : leaks).map((l, idx) => ({
    ...l,
    rank: idx + 1,
    titleHe: `${SUBTOPIC_LABELS_HE[l.subtopic as SubtopicSlug] ?? l.titleHe}`,
  }));

  const latest = completedSessions[0] ?? null;
  const previous = completedSessions[1] ?? null;
  const scoreDelta =
    latest?.estimatedTotalScore != null && previous?.estimatedTotalScore != null
      ? latest.estimatedTotalScore - previous.estimatedTotalScore
      : null;

  const history: TestHistoryItem[] = completedSessions.slice(0, 20).map((s) => {
    const cfg = s.configJson as {
      minutes?: number;
      includeVerbal?: boolean;
      includeQuant?: boolean;
      includeEssay?: boolean;
    };
    const doms: string[] = [];
    if (cfg.includeVerbal) doms.push("מילולי");
    if (cfg.includeQuant) doms.push("כמותי");
    if (cfg.includeEssay) doms.push("כתיבה");

    return {
      id: s.id,
      dateLabel: formatHeDate(s.completedAt ?? s.startedAt),
      durationMinutes: cfg.minutes ?? 30,
      domainsLabel: doms.length > 0 ? doms.join(" · ") : "סימולציה",
      estimatedTotalScore: s.estimatedTotalScore,
      verbalScaled: s.verbalScaled,
      quantScaled: s.quantScaled,
      essayScaled: s.essayScaled,
      status: s.status,
    };
  });

  const streakDays = computeStreakDays(
    completedSessions.map((s) => s.completedAt ?? s.startedAt),
  );

  return {
    hasData: completedSessions.length > 0,
    totalQuestionsSolved: answerRecords.filter((a) => a.isCorrect !== null).length,
    totalSimulations: completedSessions.length,
    streakDays,
    latestScore: latest?.estimatedTotalScore ?? null,
    scoreDelta,
    latestDateLabel: latest ? formatHeDate(latest.completedAt ?? latest.startedAt) : null,
    latestSessionId: latest?.id ?? null,
    verbalScaled: latest?.verbalScaled ?? null,
    quantScaled: latest?.quantScaled ?? null,
    essayScaled: latest?.essayScaled ?? null,
    flow,
    axes,
    leaks: finalLeaks,
    history,
  };
}
