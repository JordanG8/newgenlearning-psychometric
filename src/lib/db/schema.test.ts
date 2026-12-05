import { describe, expect, it } from "vitest";
import { niteExams, questions, studyLessons, testSessions } from "./schema";

describe("database schema tables", () => {
  it("exports the core tables for the 2-domain psychometric simulator", () => {
    expect(niteExams).toBeDefined();
    expect(questions).toBeDefined();
    expect(studyLessons).toBeDefined();
    expect(testSessions).toBeDefined();
  });
});
