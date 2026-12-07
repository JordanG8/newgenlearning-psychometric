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

export interface QuestionExposure {
  seenCount: number;
  lastSeenAtMs: number;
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

function sortUnitsByFreshness(
  units: QuestionCandidate[][],
  exposureByQuestionId: ReadonlyMap<string, QuestionExposure>,
  rng: () => number,
): QuestionCandidate[][] {
  const ranked = units.map((unit) => {
    let seenCount = 0;
    let lastSeenAtMs = 0;
    for (const q of unit) {
      const exp = exposureByQuestionId.get(q.id);
      if (exp) {
        if (exp.seenCount > seenCount) seenCount = exp.seenCount;
        if (exp.lastSeenAtMs > lastSeenAtMs) lastSeenAtMs = exp.lastSeenAtMs;
      }
    }
    return { unit, seenCount, lastSeenAtMs, tie: rng() };
  });

  ranked.sort((a, b) => {
    if (a.seenCount !== b.seenCount) return a.seenCount - b.seenCount;
    if (a.seenCount === 0) return a.tie - b.tie;
    if (a.lastSeenAtMs !== b.lastSeenAtMs) return a.lastSeenAtMs - b.lastSeenAtMs;
    return a.tie - b.tie;
  });

  return ranked.map((r) => r.unit);
}

function selectDomainUnits(
  candidates: QuestionCandidate[],
  targetCount: number,
  rng: () => number,
  exposureByQuestionId: ReadonlyMap<string, QuestionExposure>,
): QuestionCandidate[][] {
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

  // Strictly prioritize unseen -> least-seen -> oldest-seen units while preserving atomic clusters
  const prioritized = sortUnitsByFreshness(units, exposureByQuestionId, rng);
  const selectedUnits: QuestionCandidate[][] = [];
  let selectedCount = 0;

  for (const unit of prioritized) {
    if (selectedCount >= targetCount) break;
    if (selectedCount + unit.length <= targetCount) {
      selectedUnits.push(unit);
      selectedCount += unit.length;
    }
  }

  // Fallback if targetCount was smaller than every cluster and nothing fit yet
  if (selectedUnits.length === 0 && prioritized.length > 0) {
    const smallest = [...prioritized].sort((a, b) => a.length - b.length)[0];
    selectedUnits.push(smallest);
  }

  // Shuffle selected units so the test order feels mixed without breaking atomic clusters
  return shuffleArray(selectedUnits, rng);
}

export function buildGeneratedPlan(
  config: SessionConfigInput,
  allVerifiedQuestions: QuestionCandidate[],
  rng: () => number = Math.random,
  exposureByQuestionId: ReadonlyMap<string, QuestionExposure> = new Map(),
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
      ? sortUnitsByFreshness(
          essayPrompts.map((q) => [q]),
          exposureByQuestionId,
          rng,
        )[0][0]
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

  const verbalUnits = selectDomainUnits(
    verbalPool,
    verbalTarget,
    rng,
    exposureByQuestionId,
  );
  const quantUnits = selectDomainUnits(
    quantPool,
    quantTarget,
    rng,
    exposureByQuestionId,
  );
  const verbalPicked = verbalUnits.flat();
  const quantPicked = quantUnits.flat();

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
    units: QuestionCandidate[][],
    totalItems: number,
    domain: "verbal" | "quantitative",
    titlePrefix: string,
    totalDomMinutes: number,
  ) => {
    if (totalItems === 0 || units.length === 0) return;
    // Split into 2 chapters only for long simulations (>= 100 mins and >= 24 items), on unit boundaries
    const splitTwo = config.minutes >= 100 && totalItems >= 24 && units.length >= 2;
    if (splitTwo) {
      const targetMid = totalItems / 2;
      let running = 0;
      let splitUnitIdx = 1;
      let bestDiff = Number.POSITIVE_INFINITY;
      for (let idx = 0; idx < units.length - 1; idx++) {
        running += units[idx].length;
        const diff = Math.abs(running - targetMid);
        if (diff < bestDiff) {
          bestDiff = diff;
          splitUnitIdx = idx + 1;
        }
      }
      const chunks = [
        units.slice(0, splitUnitIdx).flat(),
        units.slice(splitUnitIdx).flat(),
      ];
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
      const items = units.flat();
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

  addDomainSections(verbalUnits, verbalPicked.length, "verbal", "חשיבה מילולית", perDomainMinutes);
  addDomainSections(quantUnits, quantPicked.length, "quantitative", "חשיבה כמותית", perDomainMinutes);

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

  const priorSessions = await db
    .select({
      id: testSessions.id,
      startedAt: testSessions.startedAt,
      configJson: testSessions.configJson,
    })
    .from(testSessions)
    .where(eq(testSessions.userId, userId));

  const exposureMap = new Map<string, QuestionExposure>();
  const recordExposure = (questionId: string, seenAtMs: number) => {
    const prev = exposureMap.get(questionId);
    if (prev) {
      prev.seenCount += 1;
      if (seenAtMs > prev.lastSeenAtMs) prev.lastSeenAtMs = seenAtMs;
    } else {
      exposureMap.set(questionId, { seenCount: 1, lastSeenAtMs: seenAtMs });
    }
  };

  if (priorSessions.length > 0) {
    const startedMsBySessionId = new Map<string, number>();
    for (const s of priorSessions) {
      const startedMs =
        s.startedAt instanceof Date
          ? s.startedAt.getTime()
          : new Date(s.startedAt).getTime();
      startedMsBySessionId.set(s.id, Number.isFinite(startedMs) ? startedMs : 0);

      const cfg = s.configJson as { essayQuestionId?: unknown } | null;
      if (typeof cfg?.essayQuestionId === "string" && cfg.essayQuestionId.length > 0) {
        recordExposure(cfg.essayQuestionId, startedMsBySessionId.get(s.id) ?? 0);
      }
    }

    const priorSessionIds = priorSessions.map((s) => s.id);
    const priorAnswers = await db
      .select({
        sessionId: sessionAnswers.sessionId,
        questionId: sessionAnswers.questionId,
      })
      .from(sessionAnswers)
      .where(inArray(sessionAnswers.sessionId, priorSessionIds));

    for (const row of priorAnswers) {
      recordExposure(row.questionId, startedMsBySessionId.get(row.sessionId) ?? 0);
    }
  }

  const plan = buildGeneratedPlan(config, candidates, Math.random, exposureMap);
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
