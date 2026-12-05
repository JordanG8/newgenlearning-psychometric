import { describe, expect, it } from "vitest";
import { buildGeneratedPlan, type QuestionCandidate } from "./session-generator";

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
});
