import { z } from "zod";
import { requireUser } from "@/lib/auth-session";
import { createTestSessionInDb } from "@/lib/session-generator";
import type { SubtopicSlug } from "@/lib/db/schema";

const SubtopicEnum = z.enum([
  "analogies",
  "sentence_completion",
  "logic_inference",
  "reading_comprehension",
  "algebra",
  "geometry",
  "word_problems",
  "chart_inference",
  "arithmetic_properties",
]);

const CreateSessionSchema = z.object({
  minutes: z.number().int().min(5).max(180).default(30),
  includeVerbal: z.boolean().default(true),
  includeQuant: z.boolean().default(true),
  verbalSubtopics: z.array(SubtopicEnum).optional(),
  quantSubtopics: z.array(SubtopicEnum).optional(),
  includeEssay: z.boolean().default(false),
  essayMode: z.enum(["short", "full"]).default("short"),
});

export async function POST(request: Request) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const body = await request.json();
    const parsed = CreateSessionSchema.parse(body);

    if (!parsed.includeVerbal && !parsed.includeQuant && !parsed.includeEssay) {
      return Response.json(
        { error: "יש לבחור לפחות תחום אחד לסימולציה." },
        { status: 400 },
      );
    }

    const { sessionId } = await createTestSessionInDb(authResult.user.id, {
      minutes: parsed.minutes,
      includeVerbal: parsed.includeVerbal,
      includeQuant: parsed.includeQuant,
      verbalSubtopics: parsed.verbalSubtopics as SubtopicSlug[] | undefined,
      quantSubtopics: parsed.quantSubtopics as SubtopicSlug[] | undefined,
      includeEssay: parsed.includeEssay,
      essayMode: parsed.essayMode,
    });

    return Response.json({ sessionId }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json({ error: "הגדרות סימולציה לא תקינות." }, { status: 400 });
    }
    return Response.json(
      { error: error instanceof Error ? error.message : "שגיאה ביצירת סימולציה." },
      { status: 500 },
    );
  }
}
