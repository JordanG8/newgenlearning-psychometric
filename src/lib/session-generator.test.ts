import { describe, expect, it } from "vitest";
import {
  buildGeneratedPlan,
  type QuestionCandidate,
  type QuestionExposure,
} from "./session-generator";

function makeCandidates(): QuestionCandidate[] {
  return [
    {
      id: "essay-1",
      examId: "2026-autumn",
      clusterId: null,
      domain: "verbal",
      subtopic: "essay",
      chapterNumber: 0,
      questionNumber: 1,
      difficultyTier: "medium",
    },
    {
      id: "v-1",
      examId: "2026-autumn",
      clusterId: null,
      domain: "verbal",
      subtopic: "analogies",
      chapterNumber: 1,
      questionNumber: 1,
      difficultyTier: "easy",
    },
    // Atomic 5-question reading passage cluster
    ...[19, 20, 21, 22, 23].map((n) => ({
      id: `v-rc-${n}`,
      examId: "2026-autumn",
      clusterId: "rc-1",
      domain: "verbal" as const,
      subtopic: "reading_comprehension" as const,
      chapterNumber: 1,
      questionNumber: n,
      difficultyTier: "medium" as const,
    })),
    {
      id: "q-10",
      examId: "2026-autumn",
      clusterId: null,
      domain: "quantitative",
      subtopic: "word_problems",
      chapterNumber: 1,
      questionNumber: 10,
      difficultyTier: "medium",
    },
    {
      id: "q-13",
      examId: "2026-autumn",
      clusterId: null,
      domain: "quantitative",
      subtopic: "algebra",
      chapterNumber: 1,
      questionNumber: 13,
      difficultyTier: "medium",
    },
    // Atomic 5-question chart inference cluster
    ...[1, 2, 3, 4, 5].map((n) => ({
      id: `q-chart-${n}`,
      examId: "2026-autumn",
      clusterId: "chart-1",
      domain: "quantitative" as const,
      subtopic: "chart_inference" as const,
      chapterNumber: 1,
      questionNumber: n,
      difficultyTier: "easy" as const,
    })),
  ];
}

describe("session generator", () => {
  it("keeps reading and chart clusters atomic without partial splitting", () => {
    const candidates = makeCandidates();
    const plan = buildGeneratedPlan(
      {
        minutes: 30,
        includeVerbal: true,
        includeQuant: true,
        includeEssay: true,
        essayMode: "short",
      },
      candidates,
      () => 0.42,
    );

    expect(plan.essayQuestionId).toBe("essay-1");
    expect(plan.essayMinutes).toBe(10);

    const rcSelected = plan.mcItems.filter((i) => i.questionId.startsWith("v-rc-"));
    expect(rcSelected.length === 0 || rcSelected.length === 5).toBe(true);

    const chartSelected = plan.mcItems.filter((i) => i.questionId.startsWith("q-chart-"));
    expect(chartSelected.length === 0 || chartSelected.length === 5).toBe(true);

    // Zero duplicate questions
    const uniqueIds = new Set(plan.mcItems.map((i) => i.questionId));
    expect(uniqueIds.size).toBe(plan.mcItems.length);
  });

  it("prioritizes unseen MC questions and clusters ahead of seen ones", () => {
    const standalone = Array.from({ length: 12 }, (_, idx) => ({
      id: `v-${idx + 1}`,
      examId: idx < 6 ? "2026-autumn" : "2026-summer",
      clusterId: null,
      domain: "verbal" as const,
      subtopic: "analogies" as const,
      chapterNumber: 1,
      questionNumber: (idx % 6) + 1,
      difficultyTier: "easy" as const,
    }));
    const seenCluster = [19, 20, 21, 22, 23].map((n) => ({
      id: `v-c1-${n}`,
      examId: "2026-autumn",
      clusterId: "rc-seen",
      domain: "verbal" as const,
      subtopic: "reading_comprehension" as const,
      chapterNumber: 1,
      questionNumber: n,
      difficultyTier: "medium" as const,
    }));
    const unseenCluster = [19, 20, 21, 22, 23].map((n) => ({
      id: `v-c2-${n}`,
      examId: "2026-summer",
      clusterId: "rc-unseen",
      domain: "verbal" as const,
      subtopic: "reading_comprehension" as const,
      chapterNumber: 1,
      questionNumber: n,
      difficultyTier: "medium" as const,
    }));
    const candidates = [...standalone, ...seenCluster, ...unseenCluster];

    const exposure = new Map<string, QuestionExposure>();
    for (let i = 1; i <= 6; i++) {
      exposure.set(`v-${i}`, { seenCount: 1, lastSeenAtMs: 1_000 });
    }
    for (const q of seenCluster) {
      exposure.set(q.id, { seenCount: 1, lastSeenAtMs: 1_000 });
    }

    // 10 mins verbal-only => ~9 MC items (6 unseen standalone + 5 unseen cluster, fits greedily <= 9? 9 => 6 + 3? No, 5-unit won't fit after 6 unless target >= 11)
    // Use 13 mins verbal-only => target 11 MC items: picks all 6 unseen standalone + all 5 unseen cluster = 11 with ZERO repeats!
    const plan = buildGeneratedPlan(
      {
        minutes: 13,
        includeVerbal: true,
        includeQuant: false,
        includeEssay: false,
      },
      candidates,
      () => 0.37,
      exposure,
    );

    expect(plan.mcItems).toHaveLength(11);
    for (const item of plan.mcItems) {
      expect(exposure.has(item.questionId)).toBe(false);
    }
    const c2Count = plan.mcItems.filter((i) => i.questionId.startsWith("v-c2-")).length;
    expect(c2Count).toBe(5);
  });

  it("prioritizes unseen essays first, then oldest-seen when all essays were seen", () => {
    const essays: QuestionCandidate[] = ["e-1", "e-2", "e-3"].map((id) => ({
      id,
      examId: id,
      clusterId: null,
      domain: "verbal",
      subtopic: "essay",
      chapterNumber: 0,
      questionNumber: 1,
      difficultyTier: "medium",
    }));

    const partialExposure = new Map<string, QuestionExposure>([
      ["e-1", { seenCount: 1, lastSeenAtMs: 2_000 }],
      ["e-2", { seenCount: 1, lastSeenAtMs: 1_000 }],
    ]);

    const firstPlan = buildGeneratedPlan(
      {
        minutes: 10,
        includeVerbal: false,
        includeQuant: false,
        includeEssay: true,
        essayMode: "short",
      },
      essays,
      () => 0.1,
      partialExposure,
    );
    expect(firstPlan.essayQuestionId).toBe("e-3");

    const allSeenExposure = new Map<string, QuestionExposure>([
      ["e-1", { seenCount: 1, lastSeenAtMs: 3_000 }],
      ["e-2", { seenCount: 1, lastSeenAtMs: 1_000 }], // oldest!
      ["e-3", { seenCount: 2, lastSeenAtMs: 2_000 }],
    ]);

    const repeatPlan = buildGeneratedPlan(
      {
        minutes: 10,
        includeVerbal: false,
        includeQuant: false,
        includeEssay: true,
        essayMode: "short",
      },
      essays,
      () => 0.1,
      allSeenExposure,
    );
    expect(repeatPlan.essayQuestionId).toBe("e-2");
  });

  it("prefers least-seen and oldest-seen questions when unseen pool is exhausted and never splits clusters across long sections", () => {
    const standalone: QuestionCandidate[] = Array.from({ length: 24 }, (_, idx) => ({
      id: `q-${idx + 1}`,
      examId: "2026-autumn",
      clusterId: null,
      domain: "quantitative",
      subtopic: "algebra",
      chapterNumber: 1,
      questionNumber: idx + 1,
      difficultyTier: "medium",
    }));
    const cluster: QuestionCandidate[] = [1, 2, 3, 4].map((n) => ({
      id: `q-chart-${n}`,
      examId: "2026-autumn",
      clusterId: "chart-1",
      domain: "quantitative",
      subtopic: "chart_inference",
      chapterNumber: 1,
      questionNumber: n,
      difficultyTier: "easy",
    }));
    const candidates = [...standalone, ...cluster];

    // Mark q-1..q-6 as seen recently (seenCount=2, lastSeenAtMs=9000),
    // q-7..q-18 as seen once recently (lastSeenAtMs=5000),
    // q-19..q-24 and chart-1 as seen once oldest (lastSeenAtMs=1000).
    const exposure = new Map<string, QuestionExposure>();
    for (let i = 1; i <= 6; i++) {
      exposure.set(`q-${i}`, { seenCount: 2, lastSeenAtMs: 9_000 });
    }
    for (let i = 7; i <= 18; i++) {
      exposure.set(`q-${i}`, { seenCount: 1, lastSeenAtMs: 5_000 });
    }
    for (let i = 19; i <= 24; i++) {
      exposure.set(`q-${i}`, { seenCount: 1, lastSeenAtMs: 1_000 });
    }
    for (const c of cluster) {
      exposure.set(c.id, { seenCount: 1, lastSeenAtMs: 1_000 });
    }

    // Long simulation (100 mins quant-only -> ~87 target capped at 28 available -> splits into 2 chapters)
    const plan = buildGeneratedPlan(
      {
        minutes: 100,
        includeVerbal: false,
        includeQuant: true,
        includeEssay: false,
      },
      candidates,
      () => 0.5,
      exposure,
    );

    expect(plan.sectionDefinitions).toHaveLength(2);
    const ch1ChartCount = plan.sectionDefinitions[0].questionIds.filter((id) =>
      id.startsWith("q-chart-"),
    ).length;
    const ch2ChartCount = plan.sectionDefinitions[1].questionIds.filter((id) =>
      id.startsWith("q-chart-"),
    ).length;
    expect(ch1ChartCount === 4 || ch2ChartCount === 4).toBe(true);
    expect(ch1ChartCount === 0 || ch2ChartCount === 0).toBe(true);

    // Also verify a smaller draw (10 questions) avoids seenCount=2 & lastSeenAtMs=5000 entirely
    const smallPlan = buildGeneratedPlan(
      {
        minutes: 12,
        includeVerbal: false,
        includeQuant: true,
        includeEssay: false,
      },
      candidates,
      () => 0.5,
      exposure,
    );
    expect(smallPlan.mcItems).toHaveLength(10);
    for (const item of smallPlan.mcItems) {
      const exp = exposure.get(item.questionId);
      expect(exp?.seenCount).toBe(1);
      expect(exp?.lastSeenAtMs).toBe(1_000);
    }
  });
});
