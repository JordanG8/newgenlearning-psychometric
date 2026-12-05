import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { lessonProgress, studyLessons } from "@/lib/db/schema";

const ProgressSchema = z.object({
  status: z.enum(["not_started", "in_progress", "locked_in"]),
  lockInScore: z.number().int().min(0).max(100).optional(),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/lessons/[id]/progress">,
) {
  const authResult = await requireUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;
  const db = getDb();

  const [lesson] = await db
    .select({ id: studyLessons.id })
    .from(studyLessons)
    .where(eq(studyLessons.id, id));

  if (!lesson) {
    return Response.json({ error: "השיעור לא נמצא." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = ProgressSchema.parse(body);

    await db
      .insert(lessonProgress)
      .values({
        userId: authResult.user.id,
        lessonId: id,
        status: parsed.status,
        lockInScore: parsed.lockInScore ?? null,
        completedAt: parsed.status === "locked_in" ? new Date() : null,
      })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          status: parsed.status,
          lockInScore: parsed.lockInScore ?? null,
          completedAt: parsed.status === "locked_in" ? new Date() : null,
        },
      });

    return Response.json({ ok: true, status: parsed.status });
  } catch {
    return Response.json({ error: "שגיאה בעדכון התקדמות השיעור." }, { status: 400 });
  }
}
