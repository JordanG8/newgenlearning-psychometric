import { generateText, Output } from "ai";
import { z } from "zod";
import { mapEssayRubricToScaled } from "./scoring";
import { getAiGatewayModel } from "./ai-gateway-check";

const EssayRubricSchema = z.object({
  contentScore: z
    .number()
    .int()
    .min(1)
    .max(6)
    .describe("ציון ממד התוכן לפי מחוון מאל״ו (1–6)"),
  languageScore: z
    .number()
    .int()
    .min(1)
    .max(6)
    .describe("ציון ממד הלשון לפי מחוון מאל״ו (1–6)"),
  contentSummary: z
    .string()
    .describe("סיכום קצר בעברית של איכות הטיעון, העמדה, הנימוקים וההתייחסות לטיעון נגדי"),
  languageSummary: z
    .string()
    .describe("סיכום קצר בעברית של המשלב, הדיוק הדקדוקי, מילות הקישור והלכידות"),
  strengths: z
    .array(z.string())
    .min(1)
    .max(3)
    .describe("1 עד 3 חוזקות ממוקדות בעברית"),
  improvements: z
    .array(z.string())
    .min(1)
    .max(3)
    .describe("1 עד 3 המלצות קונקרטיות לשיפור בעברית"),
  recommendedLessonId: z
    .enum([
      "writing-counter-argument",
      "writing-opening-thesis",
      "writing-academic-register",
    ])
    .describe("מזהה שיעור הכתיבה המומלץ ביותר לסגירת הפער המרכזי בחיבור"),
});

export type GradedEssayResult = z.infer<typeof EssayRubricSchema> & {
  scaledScore: number;
  modelUsed: string;
};

export async function gradeEssay(params: {
  promptHe: string;
  essayText: string;
  wordCount: number;
  mode: "short" | "full";
}): Promise<GradedEssayResult> {
  const { promptHe, essayText, wordCount, mode } = params;
  const modelId = getAiGatewayModel();

  const expectedLengthGuidance =
    mode === "short"
      ? "זוהי סימולציה מקוצרת (10–15 דקות, יעד 12–18 שורות / כ-130–220 מילים). אל תוריד ניקוד על היקף מקוצר כל עוד החיבור מפותח וממוקד."
      : "זוהי מטלה מלאה (30 דקות, יעד מאל״ו 25–35 שורות / כ-280–420 מילים).";

  const systemPrompt = [
    "אתה מעריך מומחה של מטלת הכתיבה בבחינה הפסיכומטרית של מאל״ו (NITE).",
    "תפקידך להעריך חיבור עיוני בעברית לפי שני הממדים הרשמיים של מאל״ו בלבד (בסקאלה של 1 עד 6 לכל ממד):",
    "1. תוכן (contentScore 1–6): הצגה ברורה של הדילמה ועמדה חדה בפתיחה, נימוקים מפותחים ורלוונטיים, חשיבה ביקורתית, התייחסות לטיעון נגדי והפרכתו, לכידות רעיונית ומבנה.",
    "2. לשון (languageScore 1–6): משלב עיוני אקדמי, עושר אוצר מילים, דיוק דקדוקי ותחבירי, פיסוק תקין, ומילות קישור וארגון מגוונות.",
    expectedLengthGuidance,
    "כל הטקסט בתשובה חייב להיות בעברית ברורה, חדה, עניינית ומכבדת.",
    "הגדר recommendedLessonId לשיעור שהכי יעזור לכותב:",
    "- writing-counter-argument: אם חסר טיעון נגדי מנומק והפרכה.",
    "- writing-opening-thesis: אם חסרה עמדה ברורה בפתיחה או שהמבנה מפוזר.",
    "- writing-academic-register: אם הלשון יומיומית, חזרתיות במילות קישור או שגיאות תחביר.",
  ].join("\n");

  const { output } = await generateText({
    model: modelId,
    system: systemPrompt,
    output: Output.object({ schema: EssayRubricSchema }),
    prompt: JSON.stringify({
      mode,
      wordCount,
      promptHe,
      essayText,
    }),
  });

  const scaledScore = mapEssayRubricToScaled(output.contentScore, output.languageScore);

  return {
    ...output,
    scaledScore,
    modelUsed: modelId,
  };
}
