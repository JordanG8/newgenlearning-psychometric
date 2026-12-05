import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "./db";
import {
  niteExams,
  questionClusters,
  questions,
  sessionAnswers,
  testSessions,
  type DifficultyTier,
  type SubtopicSlug,
} from "./db/schema";

export interface SessionConfigInput {
  minutes: number;
  includeVerbal: boolean;
  includeQuant: boolean;
  verbalSubtopics?: SubtopicSlug[];
  quantSubtopics?: SubtopicSlug[];
  includeEssay: boolean;
  essayMode?: "short" | "full";
}

export interface QuestionCandidate {
  id: string;
  examId: string;
  clusterId: string | null;
  domain: "verbal" | "quantitative";
  subtopic: SubtopicSlug;
  chapterNumber: number;
  questionNumber: number;
  difficultyTier: DifficultyTier;
}

export interface PlannedSectionItem {
  questionId: string;
  sectionIndex: number;
  orderInSection: number;
  domain: "verbal" | "quantitative";
}

export interface GeneratedSessionPlan {
  essayQuestionId: string | null;
  essayMinutes: number;
  mcItems: PlannedSectionItem[];
  sectionDefinitions: Array<{
    sectionIndex: number;
    domain: "verbal" | "quantitative" | "essay";
    titleHe: string;
    minutes: number;
    questionIds: string[];
  }>;
}

function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function selectDomainQuestions(
  candidates: QuestionCandidate[],
  targetCount: number,
  rng: () => number,
): QuestionCandidate[] {
  if (targetCount <= 0 || candidates.length === 0) return [];

  // Group into atomic units: standalone questions OR complete cluster arrays
  const clusterMap = new Map<string, QuestionCandidate[]>();
  const units: QuestionCandidate[][] = [];

  for (const q of candidates) {
    if (q.clusterId) {
      const list = clusterMap.get(q.clusterId) ?? [];
      list.push(q);
      clusterMap.set(q.clusterId, list);
    } else {
      units.push([q]);
    }
  }

  for (const clusterQuestions of clusterMap.values()) {
    clusterQuestions.sort((a, b) => a.questionNumber - b.questionNumber);
    units.push(clusterQuestions);
  }

  // Shuffle units, prioritizing non-cluster first only if targetCount is tiny (< 4) so user gets variety
  const shuffled = shuffleArray(units, rng);
  const selected: QuestionCandidate[] = [];

  // First pass: pick units that fit within targetCount (keep clusters atomic!)
  for (const unit of shuffled) {
    if (selected.length >= targetCount) break;
    if (selected.length + unit.length <= targetCount) {
      selected.push(...unit);
    }
  }

  // Fallback if targetCount was smaller than every cluster and nothing fit yet
  if (selected.length === 0 && shuffled.length > 0) {
    const smallest = [...shuffled].sort((a, b) => a.length - b.length)[0];
    selected.push(...smallest);
  }

  return selected;
}

export function buildGeneratedPlan(
  config: SessionConfigInput,
  allVerifiedQuestions: QuestionCandidate[],
  rng: () => number = Math.random,
): GeneratedSessionPlan {
  const essayPrompts = allVerifiedQuestions.filter((q) => q.subtopic === "essay");
  const essayMinutes = config.includeEssay
    ? config.essayMode === "full" || config.minutes >= 150
      ? 30
      : config.minutes >= 60
        ? 15
        : 10
    : 0;

  const pickedEssay =
    config.includeEssay && essayPrompts.length > 0
      ? shuffleArray(essayPrompts, rng)[0]
      : null;

  const mcMinutes = Math.max(0, config.minutes - (pickedEssay ? essayMinutes : 0));
  const totalTargetMc = Math.max(
    config.includeVerbal || config.includeQuant ? 2 : 0,
    Math.round(mcMinutes / 1.15),
  );

  const verbalPool = allVerifiedQuestions.filter(
    (q) =>
      q.domain === "verbal" &&
      q.subtopic !== "essay" &&
      (!config.verbalSubtopics ||
        config.verbalSubtopics.length === 0 ||
        config.verbalSubtopics.includes(q.subtopic)),
  );

  const quantPool = allVerifiedQuestions.filter(
    (q) =>
      q.domain === "quantitative" &&
      (!config.quantSubtopics ||
        config.quantSubtopics.length === 0 ||
        config.quantSubtopics.includes(q.subtopic)),
  );

  const useVerbal = config.includeVerbal && verbalPool.length > 0;
  const useQuant = config.includeQuant && quantPool.length > 0;

  let verbalTarget = 0;
  let quantTarget = 0;
  if (useVerbal && useQuant) {
    verbalTarget = Math.ceil(totalTargetMc / 2);
    quantTarget = Math.max(1, totalTargetMc - verbalTarget);
  } else if (useVerbal) {
    verbalTarget = totalTargetMc;
  } else if (useQuant) {
    quantTarget = totalTargetMc;
  }

  const verbalPicked = selectDomainQuestions(verbalPool, verbalTarget, rng);
  const quantPicked = selectDomainQuestions(quantPool, quantTarget, rng);

  const sectionDefinitions: GeneratedSessionPlan["sectionDefinitions"] = [];
  const mcItems: PlannedSectionItem[] = [];
  let secIdx = 0;

  if (pickedEssay) {
    sectionDefinitions.push({
      sectionIndex: secIdx,
      domain: "essay",
      titleHe: "חשיבה מילולית · מטלת כתיבה",
      minutes: essayMinutes,
      questionIds: [pickedEssay.id],
    });
    secIdx++;
  }

  const addDomainSections = (
    items: QuestionCandidate[],
    domain: "verbal" | "quantitative",
    titlePrefix: string,
    totalDomMinutes: number,
  ) => {
    if (items.length === 0) return;
    // Split into 2 chapters only for long simulations (>= 100 mins and >= 24 items)
    const splitTwo = config.minutes >= 100 && items.length >= 24;
    if (splitTwo) {
      const mid = Math.ceil(items.length / 2);
      const chunks = [items.slice(0, mid), items.slice(mid)];
      chunks.forEach((chunk, idx) => {
        if (chunk.length === 0) return;
        chunk.forEach((q, qIdx) => {
          mcItems.push({
            questionId: q.id,
            sectionIndex: secIdx,
            orderInSection: qIdx + 1,
            domain,
          });
        });
        sectionDefinitions.push({
          sectionIndex: secIdx,
          domain,
          titleHe: `${titlePrefix} · פרק ${idx + 1}`,
          minutes: Math.max(5, Math.round(totalDomMinutes / 2)),
          questionIds: chunk.map((q) => q.id),
        });
        secIdx++;
      });
    } else {
      items.forEach((q, qIdx) => {
        mcItems.push({
          questionId: q.id,
          sectionIndex: secIdx,
          orderInSection: qIdx + 1,
          domain,
        });
      });
      sectionDefinitions.push({
        sectionIndex: secIdx,
        domain,
        titleHe: titlePrefix,
        minutes: Math.max(5, totalDomMinutes),
        questionIds: items.map((q) => q.id),
      });
      secIdx++;
    }
  };

  const activeDomainCount = (verbalPicked.length > 0 ? 1 : 0) + (quantPicked.length > 0 ? 1 : 0);
  const perDomainMinutes = activeDomainCount > 0 ? Math.round(mcMinutes / activeDomainCount) : 0;

  addDomainSections(verbalPicked, "verbal", "חשיבה מילולית", perDomainMinutes);
  addDomainSections(quantPicked, "quantitative", "חשיבה כמותית", perDomainMinutes);

  return {
    essayQuestionId: pickedEssay?.id ?? null,
    essayMinutes,
    mcItems,
    sectionDefinitions,
  };
}

export async function createTestSessionInDb(
  userId: string,
  config: SessionConfigInput,
): Promise<{ sessionId: string }> {
  const db = getDb();

  const verifiedRows = await db
    .select({
      id: questions.id,
      examId: questions.examId,
      clusterId: questions.clusterId,
      domain: questions.domain,
      subtopic: questions.subtopic,
      chapterNumber: questions.chapterNumber,
      questionNumber: questions.questionNumber,
      difficultyTier: questions.difficultyTier,
    })
    .from(questions)
    .where(eq(questions.qaVerified, true));

  const candidates: QuestionCandidate[] = verifiedRows.map((r) => ({
    id: r.id,
    examId: r.examId,
    clusterId: r.clusterId,
    domain: r.domain === "quantitative" ? "quantitative" : "verbal",
    subtopic: r.subtopic,
    chapterNumber: r.chapterNumber,
    questionNumber: r.questionNumber,
    difficultyTier: r.difficultyTier,
  }));

  const plan = buildGeneratedPlan(config, candidates);
  if (plan.mcItems.length === 0 && !plan.essayQuestionId) {
    throw new Error("לא נמצאו שאלות מאומתות המתאימות להגדרות שנבחרו.");
  }

  const sessionId = `sim_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const isTargeted =
    Boolean(config.verbalSubtopics?.length || config.quantSubtopics?.length) ||
    !config.includeVerbal ||
    !config.includeQuant;

  await db.insert(testSessions).values({
    id: sessionId,
    userId,
    mode: isTargeted ? "targeted_drill" : "simulation",
    configJson: {
      ...config,
      essayQuestionId: plan.essayQuestionId,
      essayMinutes: plan.essayMinutes,
      sectionDefinitions: plan.sectionDefinitions,
    },
    status: "in_progress",
  });

  if (plan.mcItems.length > 0) {
    await db.insert(sessionAnswers).values(
      plan.mcItems.map((item) => ({
        sessionId,
        questionId: item.questionId,
        sectionIndex: item.sectionIndex,
        orderInSection: item.orderInSection,
        selectedOption: null,
        isCorrect: null,
        timeSpentMs: 0,
        answerChanges: 0,
        flagged: false,
      })),
    );
  }

  return { sessionId };
}

export async function loadExamPayloadForSession(sessionId: string, userId: string) {
  const db = getDb();
  const [session] = await db
    .select()
    .from(testSessions)
    .where(and(eq(testSessions.id, sessionId), eq(testSessions.userId, userId)));

  if (!session) return null;

  const answerRows = await db
    .select()
    .from(sessionAnswers)
    .where(eq(sessionAnswers.sessionId, sessionId));

  answerRows.sort(
    (a, b) =>
      a.sectionIndex - b.sectionIndex || a.orderInSection - b.orderInSection,
  );

  const config = session.configJson as {
    essayQuestionId?: string | null;
    essayMinutes?: number;
    essayMode?: "short" | "full";
    minutes?: number;
    sectionDefinitions?: GeneratedSessionPlan["sectionDefinitions"];
  };

  const questionIds = [
    ...answerRows.map((a) => a.questionId),
    ...(config.essayQuestionId ? [config.essayQuestionId] : []),
  ];

  const qRows =
    questionIds.length > 0
      ? await db
          .select()
          .from(questions)
          .where(inArray(questions.id, questionIds))
      : [];

  const qMap = new Map(qRows.map((q) => [q.id, q]));

  const clusterIds = Array.from(
    new Set(qRows.map((q) => q.clusterId).filter((id): id is string => Boolean(id))),
  );
  const cRows =
    clusterIds.length > 0
      ? await db
          .select()
          .from(questionClusters)
          .where(inArray(questionClusters.id, clusterIds))
      : [];
  const cMap = new Map(cRows.map((c) => [c.id, c]));

  const examIds = Array.from(new Set(qRows.map((q) => q.examId)));
  const eRows =
    examIds.length > 0
      ? await db.select().from(niteExams).where(inArray(niteExams.id, examIds))
      : [];
  const eMap = new Map(eRows.map((e) => [e.id, e]));

  const isCompleted = session.status === "completed";

  return {
    session,
    answerRows,
    qMap,
    cMap,
    eMap,
    isCompleted,
    config,
  };
}
