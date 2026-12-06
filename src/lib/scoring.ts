import type { AutoDiagnosis, DifficultyTier, SubtopicSlug } from "./db/schema";

export interface ConversionPoint {
  rawScore: number;
  scaledScore: number;
}

export const FALLBACK_VERBAL_SCALED = [
  50, 51, 52, 53, 54, 55, 56, 57, 59, 61, 63, 65, 67, 69, 71, 73,
  76, 78, 81, 83, 86, 89, 92, 94, 97, 100, 103, 106, 108, 111, 114, 117,
  119, 122, 124, 127, 130, 132, 135, 137, 140, 142, 144, 145, 147, 148, 150,
];

export const FALLBACK_QUANT_SCALED = [
  50, 52, 54, 56, 58, 60, 63, 65, 68, 70, 73, 76, 79, 81, 84, 87,
  90, 93, 95, 98, 101, 104, 107, 110, 113, 116, 119, 122, 124, 127, 130, 132,
  135, 137, 140, 142, 144, 145, 147, 148, 150,
];

const GENERAL_BANDS: Array<[number, number, number, number]> = [
  [50, 50, 200, 200],
  [50.5, 55, 201, 233],
  [55.5, 60, 234, 267],
  [60.5, 65, 268, 300],
  [65.5, 70, 301, 334],
  [70.5, 75, 335, 367],
  [75.5, 80, 368, 395],
  [80.5, 85, 396, 421],
  [85.5, 90, 422, 448],
  [90.5, 95, 449, 474],
  [95.5, 100, 475, 501],
  [100.5, 105, 502, 527],
  [105.5, 110, 528, 554],
  [110.5, 115, 555, 580],
  [115.5, 120, 581, 607],
  [120.5, 125, 608, 634],
  [125.5, 130, 635, 660],
  [130.5, 135, 661, 687],
  [135.5, 140, 688, 713],
  [140.5, 145, 714, 751],
  [145.5, 149.5, 752, 795],
  [150, 150, 800, 800],
];

export const TARGET_PACE_SECONDS: Record<SubtopicSlug, number> = {
  analogies: 45,
  sentence_completion: 55,
  logic_inference: 75,
  reading_comprehension: 80,
  algebra: 70,
  geometry: 75,
  word_problems: 80,
  chart_inference: 75,
  arithmetic_properties: 70,
  essay: 600,
};

export const SUBTOPIC_LABELS_HE: Record<SubtopicSlug, string> = {
  analogies: "אנלוגיות",
  sentence_completion: "השלמת משפטים",
  logic_inference: "הבנה והסקה",
  reading_comprehension: "הבנת הנקרא",
  algebra: "אלגברה",
  geometry: "גאומטריה",
  word_problems: "בעיות מילוליות",
  chart_inference: "הסקה מתרשים",
  arithmetic_properties: "תכונות מספרים",
  essay: "מטלת כתיבה",
};

function interpolateTable(points: ConversionPoint[], x: number): number {
  const sorted = [...points].sort((a, b) => a.rawScore - b.rawScore);
  if (sorted.length === 0) return 50;
  if (x <= sorted[0].rawScore) return sorted[0].scaledScore;
  const last = sorted[sorted.length - 1];
  if (x >= last.rawScore) return last.scaledScore;

  for (let i = 0; i < sorted.length - 1; i++) {
    const lo = sorted[i];
    const hi = sorted[i + 1];
    if (x >= lo.rawScore && x <= hi.rawScore) {
      if (hi.rawScore === lo.rawScore) return lo.scaledScore;
      const t = (x - lo.rawScore) / (hi.rawScore - lo.rawScore);
      return Math.round(lo.scaledScore + t * (hi.scaledScore - lo.scaledScore));
    }
  }
  return last.scaledScore;
}

export function estimateDomainScaled(
  rawCorrect: number,
  totalQuestions: number,
  domain: "verbal" | "quantitative",
  tableRows?: ConversionPoint[],
): number | null {
  if (totalQuestions <= 0) return null;
  const fullMax = domain === "verbal" ? 46 : 40;
  const clamped = Math.max(0, Math.min(rawCorrect, totalQuestions));
  const projectedRaw = (clamped / totalQuestions) * fullMax;

  const points: ConversionPoint[] =
    tableRows && tableRows.length > 0
      ? tableRows
      : (domain === "verbal" ? FALLBACK_VERBAL_SCALED : FALLBACK_QUANT_SCALED).map(
          (scaledScore, rawScore) => ({ rawScore, scaledScore }),
        );

  return Math.max(50, Math.min(150, interpolateTable(points, projectedRaw)));
}

export function blendVerbalWithEssay(
  verbalMcScaled: number | null,
  essayScaled: number | null,
): number | null {
  if (verbalMcScaled !== null && essayScaled !== null) {
    return Math.round(0.75 * verbalMcScaled + 0.25 * essayScaled);
  }
  return verbalMcScaled ?? essayScaled;
}

export function estimateGeneralScore(
  verbalScaled: number | null,
  quantScaled: number | null,
  generalRows?: ConversionPoint[],
): number {
  let weighted = 100;
  if (verbalScaled !== null && quantScaled !== null) {
    weighted = (verbalScaled + quantScaled) / 2;
  } else if (verbalScaled !== null) {
    weighted = verbalScaled;
  } else if (quantScaled !== null) {
    weighted = quantScaled;
  }

  const clamped = Math.max(50, Math.min(150, weighted));
  if (generalRows && generalRows.length > 0) {
    return Math.max(200, Math.min(800, interpolateTable(generalRows, clamped)));
  }

  for (const [lo, hi, glo, ghi] of GENERAL_BANDS) {
    if (clamped <= hi || hi === 150) {
      const bandLo = Math.max(lo, 50);
      if (hi <= bandLo) return glo;
      const t = Math.max(0, Math.min(1, (clamped - bandLo) / (hi - bandLo)));
      return Math.round(glo + t * (ghi - glo));
    }
  }
  return 500;
}

export function mapEssayRubricToScaled(contentScore: number, languageScore: number): number {
  const sum = Math.max(2, Math.min(12, contentScore + languageScore));
  // 2..12 -> 50..150 (each rubric point = 10 scaled points)
  return Math.round(50 + ((sum - 2) / 10) * 100);
}

export function diagnoseAnswer(params: {
  isCorrect: boolean;
  timeSpentMs: number;
  targetPaceMs: number;
  difficultyTier: DifficultyTier;
  answerChanges: number;
  isLastTwoMinutes: boolean;
  unanswered?: boolean;
}): AutoDiagnosis {
  const {
    isCorrect,
    timeSpentMs,
    targetPaceMs,
    difficultyTier,
    answerChanges,
    isLastTwoMinutes,
    unanswered,
  } = params;

  if (isCorrect) {
    if (timeSpentMs > targetPaceMs * 1.9) {
      return "time_sink";
    }
    return "solid";
  }

  if (unanswered || timeSpentMs < 10_000 || isLastTwoMinutes) {
    return "time_squeeze";
  }

  if (difficultyTier === "easy" || answerChanges >= 1) {
    return "blunder";
  }

  return "gap";
}

export interface FlowSummary {
  accuracyPct: number;
  pacePct: number;
  zone: "too_hard" | "flow" | "too_easy" | "empty";
  zoneLabelHe: string;
  insightHe: string;
}

export function computeFlowState(
  answers: Array<{
    isCorrect: boolean | null;
    timeSpentMs: number;
    subtopic: SubtopicSlug;
  }>,
): FlowSummary {
  const graded = answers.filter((a) => a.isCorrect !== null);
  if (graded.length === 0) {
    return {
      accuracyPct: 0,
      pacePct: 100,
      zone: "empty",
      zoneLabelHe: "ממתין לנתונים",
      insightHe: "השלימו סימולציה ראשונה כדי למפות את אזור הזרימה והקצב שלכם.",
    };
  }

  const correctCount = graded.filter((a) => a.isCorrect).length;
  const accuracyPct = Math.round((correctCount / graded.length) * 100);

  let totalTime = 0;
  let totalTarget = 0;
  for (const a of graded) {
    totalTime += Math.max(0, a.timeSpentMs);
    totalTarget += (TARGET_PACE_SECONDS[a.subtopic] ?? 70) * 1000;
  }
  const pacePct = totalTarget > 0 ? Math.round((totalTime / totalTarget) * 100) : 100;

  let zone: FlowSummary["zone"] = "flow";
  let zoneLabelHe = "בתוך האזור";
  if (accuracyPct < 60) {
    zone = "too_hard";
    zoneLabelHe = "קשה מדי";
  } else if (accuracyPct > 80) {
    zone = "too_easy";
    zoneLabelHe = "קל מדי";
  }

  const paceNote =
    pacePct > 115
      ? `קצב איטי מהיעד (${pacePct}%)`
      : pacePct < 75
        ? `קצב מהיר מאוד (${pacePct}% מהיעד)`
        : `בקצב ${pacePct}% מהיעד`;

  const insightHe =
    zone === "flow"
      ? `דיוק של ${accuracyPct}% ${paceNote} — אתם באזור האופטימלי ללמידה ולשיפור ציון.`
      : zone === "too_hard"
        ? `דיוק של ${accuracyPct}% ${paceNote}. מומלץ לקצר פרקים או לחזק נושאי בסיס בחדר הלימוד.`
        : `דיוק של ${accuracyPct}% ${paceNote}. כדאי להעלות את אתגר הזמן או לעבור לפרקים מלאים יותר.`;

  return { accuracyPct, pacePct, zone, zoneLabelHe, insightHe };
}

export interface PolygonAxis {
  key: string;
  label: string;
  domainLabel: string;
  accent: string;
  subtopics: SubtopicSlug[];
  allPct: number;
  simOnlyPct: number;
  totalAttempts: number;
  byDifficulty: { easy: number; medium: number; hard: number };
  avgPaceSec: number;
  targetPaceSec: number;
  recommendedLessonId: string;
  recommendedLessonTitle: string;
  recentMisses: Array<{
    questionId: string;
    label: string;
    pageNumber: number;
    pdfUrl: string;
  }>;
}

export interface PointLeak {
  rank: number;
  titleHe: string;
  detailHe: string;
  estimatedPointsLost: number;
  accent: string;
  lessonId: string;
  subtopic: string;
}

export interface LessonMeta {
  id: string;
  subtopic: SubtopicSlug;
  titleHe: string;
}

export const POLYGON_AXIS_DEFS: Array<{
  key: string;
  label: string;
  domainLabel: string;
  accent: string;
  subtopics: SubtopicSlug[];
  targetPaceSec: number;
  defaultLessonId: string;
}> = [
  {
    key: "analogies",
    label: "אנלוגיות",
    domainLabel: "מילולי",
    accent: "var(--verbal)",
    subtopics: ["analogies"],
    targetPaceSec: 45,
    defaultLessonId: "verbal-analogies-cause-def",
  },
  {
    key: "sentence_completion",
    label: "השלמת משפטים",
    domainLabel: "מילולי",
    accent: "var(--verbal)",
    subtopics: ["sentence_completion"],
    targetPaceSec: 55,
    defaultLessonId: "verbal-sc-contrast",
  },
  {
    key: "logic_inference",
    label: "הבנה והסקה",
    domainLabel: "מילולי",
    accent: "var(--verbal)",
    subtopics: ["logic_inference"],
    targetPaceSec: 75,
    defaultLessonId: "verbal-logic-experiments",
  },
  {
    key: "reading_comprehension",
    label: "הבנת הנקרא",
    domainLabel: "מילולי",
    accent: "var(--verbal)",
    subtopics: ["reading_comprehension"],
    targetPaceSec: 80,
    defaultLessonId: "verbal-rc-author-stance",
  },
  {
    key: "essay",
    label: "כתיבה",
    domainLabel: "כתיבה",
    accent: "var(--verbal)",
    subtopics: ["essay"],
    targetPaceSec: 0,
    defaultLessonId: "writing-counter-argument",
  },
  {
    key: "algebra",
    label: "אלגברה",
    domainLabel: "כמותי",
    accent: "var(--quant)",
    subtopics: ["algebra"],
    targetPaceSec: 70,
    defaultLessonId: "quant-algebra-quadratics",
  },
  {
    key: "geometry",
    label: "גאומטריה",
    domainLabel: "כמותי",
    accent: "var(--quant)",
    subtopics: ["geometry"],
    targetPaceSec: 75,
    defaultLessonId: "quant-geometry-polygons",
  },
  {
    key: "word_and_charts",
    label: "בעיות ותרשימים",
    domainLabel: "כמותי",
    accent: "var(--quant)",
    subtopics: ["word_problems", "chart_inference", "arithmetic_properties"],
    targetPaceSec: 78,
    defaultLessonId: "quant-word-work-motion",
  },
];

export interface AnalyticsAnswerRecord {
  questionId: string;
  questionNumber: number;
  pageNumber: number;
  pdfUrl: string;
  examTitleHe: string;
  subtopic: SubtopicSlug;
  difficultyTier: DifficultyTier;
  isCorrect: boolean | null;
  timeSpentMs: number;
  sessionMode: string;
  sessionDateLabel: string;
}

export interface AnalyticsEssayRecord {
  contentScore: number | null;
  languageScore: number | null;
  recommendedLessonId: string | null;
}

export function buildPolygonAndLeaks(
  answers: AnalyticsAnswerRecord[],
  essays: AnalyticsEssayRecord[],
  lessons: LessonMeta[],
): { axes: PolygonAxis[]; leaks: PointLeak[] } {
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));

  const axes: PolygonAxis[] = POLYGON_AXIS_DEFS.map((def) => {
    if (def.key === "essay") {
      const gradedEssays = essays.filter(
        (e) => e.contentScore !== null && e.languageScore !== null,
      );
      const pct =
        gradedEssays.length > 0
          ? Math.round(
              (gradedEssays.reduce(
                (acc, e) => acc + ((e.contentScore! + e.languageScore!) / 12) * 100,
                0,
              ) /
                gradedEssays.length),
            )
          : 0;
      const recId =
        gradedEssays.find((e) => e.recommendedLessonId)?.recommendedLessonId ??
        def.defaultLessonId;
      const lesson = lessonMap.get(recId) ?? lessonMap.get(def.defaultLessonId);
      return {
        key: def.key,
        label: def.label,
        domainLabel: def.domainLabel,
        accent: def.accent,
        subtopics: def.subtopics,
        allPct: pct,
        simOnlyPct: pct,
        totalAttempts: gradedEssays.length,
        byDifficulty: { easy: pct, medium: pct, hard: pct },
        avgPaceSec: 0,
        targetPaceSec: 0,
        recommendedLessonId: lesson?.id ?? def.defaultLessonId,
        recommendedLessonTitle: lesson?.titleHe ?? "פסקת טיעון נגדי והפרכתו",
        recentMisses: [],
      };
    }

    const matching = answers.filter(
      (a) => def.subtopics.includes(a.subtopic) && a.isCorrect !== null,
    );
    const simMatching = matching.filter((a) => a.sessionMode === "simulation");
    const calcPct = (rows: AnalyticsAnswerRecord[]) =>
      rows.length > 0
        ? Math.round((rows.filter((r) => r.isCorrect).length / rows.length) * 100)
        : 0;

    const byTier = (tier: DifficultyTier) => {
      const subset = matching.filter((a) => a.difficultyTier === tier);
      return subset.length > 0 ? calcPct(subset) : calcPct(matching);
    };

    const avgPaceSec =
      matching.length > 0
        ? Math.round(
            matching.reduce((sum, a) => sum + a.timeSpentMs, 0) / matching.length / 1000,
          )
        : 0;

    const recentMisses = matching
      .filter((a) => a.isCorrect === false)
      .slice(0, 3)
      .map((a) => ({
        questionId: a.questionId,
        label: `${a.examTitleHe} · שאלה ${a.questionNumber} (${a.sessionDateLabel})`,
        pageNumber: a.pageNumber,
        pdfUrl: a.pdfUrl,
      }));

    const lesson =
      lessonMap.get(def.defaultLessonId) ??
      lessons.find((l) => def.subtopics.includes(l.subtopic));

    return {
      key: def.key,
      label: def.label,
      domainLabel: def.domainLabel,
      accent: def.accent,
      subtopics: def.subtopics,
      allPct: calcPct(matching),
      simOnlyPct: calcPct(simMatching),
      totalAttempts: matching.length,
      byDifficulty: {
        easy: byTier("easy"),
        medium: byTier("medium"),
        hard: byTier("hard"),
      },
      avgPaceSec,
      targetPaceSec: def.targetPaceSec,
      recommendedLessonId: lesson?.id ?? def.defaultLessonId,
      recommendedLessonTitle: lesson?.titleHe ?? def.label,
      recentMisses,
    };
  });

  // Compute Top 3 Point Leaks sorted by (100 - accuracy) * exam weight impact
  const leakCandidates: Array<PointLeak & { weight: number }> = [];
  for (const ax of axes) {
    if (ax.totalAttempts === 0) continue;
    const missRate = Math.max(0, 100 - ax.allPct) / 100;
    if (missRate <= 0.05) continue;
    // Approximate score impact on 200-800 scale
    const impactPts = Math.max(4, Math.round(missRate * (ax.key === "essay" ? 30 : 42)));
    const matchingRows = answers.filter(
      (a) => ax.subtopics.includes(a.subtopic) && a.isCorrect !== null,
    );
    const correctCount = matchingRows.filter((a) => a.isCorrect).length;
    const detailHe =
      ax.key === "essay"
        ? `ציון כתיבה ממוצע ${ax.allPct}% · שיפור במבנה ובטיעון הנגדי`
        : `${correctCount} מתוך ${matchingRows.length} נכונות · קצב ${ax.avgPaceSec} שנ׳ (יעד ${ax.targetPaceSec} שנ׳)`;

    leakCandidates.push({
      rank: 0,
      titleHe: ax.label,
      detailHe,
      estimatedPointsLost: impactPts,
      accent: ax.accent,
      lessonId: ax.recommendedLessonId,
      subtopic: ax.key,
      weight: impactPts,
    });
  }

  leakCandidates.sort((a, b) => b.weight - a.weight);
  const leaks = leakCandidates.slice(0, 3).map((item, idx) => ({
    rank: idx + 1,
    titleHe: item.titleHe,
    detailHe: item.detailHe,
    estimatedPointsLost: item.estimatedPointsLost,
    accent: item.accent,
    lessonId: item.lessonId,
    subtopic: item.subtopic,
  }));

  return { axes, leaks };
}
