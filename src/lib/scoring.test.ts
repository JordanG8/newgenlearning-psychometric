import { describe, expect, it } from "vitest";
import {
  blendVerbalWithEssay,
  buildPolygonAndLeaks,
  computeFlowState,
  diagnoseAnswer,
  estimateDomainScaled,
  estimateGeneralScore,
  mapEssayRubricToScaled,
} from "./scoring";

describe("NITE 2-domain scoring engine", () => {
  it("projects shortened raw scores onto 50-150 domain scale", () => {
    expect(estimateDomainScaled(0, 10, "verbal")).toBe(50);
    expect(estimateDomainScaled(10, 10, "verbal")).toBe(150);
    expect(estimateDomainScaled(20, 20, "quantitative")).toBe(150);
    expect(estimateDomainScaled(10, 20, "quantitative")).toBe(101);
  });

  it("blends Verbal MC (75%) and Essay (25%) accurately", () => {
    expect(blendVerbalWithEssay(131, 119)).toBe(128);
    expect(blendVerbalWithEssay(131, null)).toBe(131);
  });

  it("maps weighted V/Q average onto official 200-800 scale", () => {
    expect(estimateGeneralScore(50, 50)).toBe(200);
    expect(estimateGeneralScore(150, 150)).toBe(800);
    const mid = estimateGeneralScore(128, 121);
    expect(mid).toBeGreaterThanOrEqual(608);
    expect(mid).toBeLessThanOrEqual(634);
  });

  it("maps essay 2..12 rubric sum to 50..150", () => {
    expect(mapEssayRubricToScaled(1, 1)).toBe(50);
    expect(mapEssayRubricToScaled(6, 6)).toBe(150);
    expect(mapEssayRubricToScaled(4, 5)).toBe(120);
  });

  it("diagnoses Chess.com-style mistake & pace tags correctly", () => {
    expect(
      diagnoseAnswer({
        isCorrect: true,
        timeSpentMs: 40_000,
        targetPaceMs: 75_000,
        difficultyTier: "medium",
        answerChanges: 0,
        isLastTwoMinutes: false,
      }),
    ).toBe("solid");

    expect(
      diagnoseAnswer({
        isCorrect: true,
        timeSpentMs: 160_000,
        targetPaceMs: 75_000,
        difficultyTier: "hard",
        answerChanges: 0,
        isLastTwoMinutes: false,
      }),
    ).toBe("time_sink");

    expect(
      diagnoseAnswer({
        isCorrect: false,
        timeSpentMs: 7_000,
        targetPaceMs: 75_000,
        difficultyTier: "hard",
        answerChanges: 0,
        isLastTwoMinutes: false,
      }),
    ).toBe("time_squeeze");

    expect(
      diagnoseAnswer({
        isCorrect: false,
        timeSpentMs: 45_000,
        targetPaceMs: 75_000,
        difficultyTier: "easy",
        answerChanges: 0,
        isLastTwoMinutes: false,
      }),
    ).toBe("blunder");

    expect(
      diagnoseAnswer({
        isCorrect: false,
        timeSpentMs: 85_000,
        targetPaceMs: 75_000,
        difficultyTier: "hard",
        answerChanges: 0,
        isLastTwoMinutes: false,
      }),
    ).toBe("gap");
  });

  it("identifies flow state and ranks top point leaks", () => {
    const flow = computeFlowState([
      { isCorrect: true, timeSpentMs: 70_000, subtopic: "geometry" },
      { isCorrect: true, timeSpentMs: 70_000, subtopic: "geometry" },
      { isCorrect: true, timeSpentMs: 70_000, subtopic: "geometry" },
      { isCorrect: false, timeSpentMs: 80_000, subtopic: "geometry" },
    ]);
    expect(flow.zone).toBe("flow");
    expect(flow.accuracyPct).toBe(75);

    const { axes, leaks } = buildPolygonAndLeaks(
      [
        {
          questionId: "q1",
          questionNumber: 15,
          pageNumber: 26,
          pdfUrl: "https://example.com/test.pdf",
          examTitleHe: "סתיו 2026",
          subtopic: "geometry",
          difficultyTier: "medium",
          isCorrect: false,
          timeSpentMs: 95_000,
          sessionMode: "simulation",
          sessionDateLabel: "3 בדצמ׳",
        },
      ],
      [],
      [{ id: "quant-geometry-polygons", subtopic: "geometry", titleHe: "זוויות במצולעים" }],
    );

    expect(axes).toHaveLength(8);
    expect(leaks[0]?.subtopic).toBe("geometry");
    expect(leaks[0]?.lessonId).toBe("quant-geometry-polygons");
  });
});
