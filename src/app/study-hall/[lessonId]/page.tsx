import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { lessonProgress, studyLessons } from "@/lib/db/schema";
import { LessonPlayerClient } from "./lesson-player-client";

async function LessonBody({ params }: { params: Promise<{ lessonId: string }> }) {
  await connection();
  const { lessonId } = await params;
  const db = getDb();

  const [lesson] = await db
    .select()
    .from(studyLessons)
    .where(eq(studyLessons.id, lessonId));

  if (!lesson) {
    notFound();
  }

  const user = await getCurrentUser();
  let initialLockedIn = false;
  if (user) {
    const [prog] = await db
      .select()
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, user.id),
          eq(lessonProgress.lessonId, lesson.id),
        ),
      );
    initialLockedIn = prog?.status === "locked_in";
  }

  return (
    <LessonPlayerClient
      lesson={{
        id: lesson.id,
        domain: lesson.domain,
        titleHe: lesson.titleHe,
        estimatedMinutes: lesson.estimatedMinutes,
        contentJson: lesson.contentJson,
      }}
      signedIn={Boolean(user)}
      initialLockedIn={initialLockedIn}
    />
  );
}

export default function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            color: "var(--dim)",
          }}
        >
          טוען שיעור…
        </div>
      }
    >
      <LessonBody params={params} />
    </Suspense>
  );
}
