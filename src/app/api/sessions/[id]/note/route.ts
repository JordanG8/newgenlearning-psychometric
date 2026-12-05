import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { sessionAnswers, testSessions } from "@/lib/db/schema";

const NoteSchema = z.object({
  answerId: z.number().int().positive(),
  userNote: z.string().max(400),
});

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/sessions/[id]/note">,
) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;
  const db = getDb();

  const [session] = await db
    .select({ id: testSessions.id })
    .from(testSessions)
    .where(and(eq(testSessions.id, id), eq(testSessions.userId, authResult.user.id)));

  if (!session) {
    return Response.json({ error: "הסימולציה לא נמצאה." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = NoteSchema.parse(body);

    await db
      .update(sessionAnswers)
      .set({ userNote: parsed.userNote.trim() || null })
      .where(
        and(
          eq(sessionAnswers.id, parsed.answerId),
          eq(sessionAnswers.sessionId, id),
        ),
      );

    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "שגיאה בשמירת ההערה." }, { status: 400 });
  }
}
