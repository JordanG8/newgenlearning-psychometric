import { connection } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { lessonProgress, studyLessons } from "@/lib/db/schema";

export async function GET() {
  await connection();
  const db = getDb();
  const user = await getCurrentUser();

  const lessons = await db
    .select()
    .from(studyLessons)
    .orderBy(asc(studyLessons.sortOrder));

  const progressRows = user
    ? await db
        .select()
        .from(lessonProgress)
        .where(eq(lessonProgress.userId, user.id))
    : [];

  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

  return Response.json({
    lessons: lessons.map((l) => {
      const prog = progressMap.get(l.id);
      return {
        ...l,
        progressStatus: prog?.status ?? "not_started",
        lockInScore: prog?.lockInScore ?? null,
        completedAt: prog?.completedAt ?? null,
      };
    }),
  });
}
