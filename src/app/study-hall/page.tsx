import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { TopBar } from "@/components/TopBar";
import { getUserAnalytics } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { lessonProgress, studyLessons } from "@/lib/db/schema";
import styles from "./study-hall.module.css";

async function StudyHallBody() {
  await connection();
  const user = await getCurrentUser();
  const db = getDb();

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

  const analytics = user ? await getUserAnalytics(user.id) : null;
  const recommendedIds = new Set(analytics?.leaks.map((l) => l.lessonId) ?? []);
  const doneIds = new Set(
    progressRows.filter((p) => p.status === "locked_in").map((p) => p.lessonId),
  );

  const groups: Array<{
    key: "verbal" | "quantitative" | "writing";
    title: string;
    color: string;
  }> = [
    { key: "verbal", title: "מילולי", color: "var(--verbal)" },
    { key: "quantitative", title: "כמותי", color: "var(--quant)" },
    { key: "writing", title: "כתיבה", color: "var(--verbal)" },
  ];

  const lockedCount = lessons.filter((l) => doneIds.has(l.id)).length;
  const pct = lessons.length > 0 ? Math.round((lockedCount / lessons.length) * 100) : 0;

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--ink)" }}>
      <TopBar active="study" user={user ? { name: user.name, email: user.email } : null} />

      <main style={{ maxWidth: "34rem", margin: "0 auto", padding: "40px 20px 72px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700 }}>חדר לימוד</h1>
        <p style={{ margin: "6px 0 20px", fontSize: "15px", color: "var(--dim)" }}>
          שיעורים ממוקדים של 5 דקות. כל שיעור סוגר דליפה אחת.
        </p>

        <div
          style={{
            border: "1px solid var(--line)",
            borderRadius: "1.25rem",
            padding: "16px 20px",
            display: "flex",
            alignItems: "center",
            gap: "16px",
            marginBottom: "28px",
          }}
        >
          <div style={{ flex: 1 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "13px",
                marginBottom: "8px",
              }}
            >
              <span style={{ color: "var(--soft)", fontWeight: 600 }}>שליטה בחדר הלימוד</span>
              <span style={{ color: "var(--dim)" }}>
                {lockedCount} מתוך {lessons.length} נסגרו
              </span>
            </div>
            <div
              style={{
                height: "8px",
                borderRadius: "999px",
                background: "var(--line)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: "var(--correct)",
                  transition: "width 300ms var(--ease)",
                }}
              />
            </div>
          </div>
        </div>

        {groups.map((g) => {
          const items = lessons.filter((l) => l.domain === g.key);
          return (
            <section key={g.key} style={{ marginBottom: "28px" }}>
              <h2
                style={{
                  margin: "0 0 10px",
                  fontSize: "15px",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "var(--soft)",
                }}
              >
                <span
                  style={{
                    width: "9px",
                    height: "9px",
                    borderRadius: "9px",
                    background: g.color,
                  }}
                />
                {g.title}
                <span style={{ fontWeight: 400, color: "var(--dim)" }}>
                  · {items.length} שיעורים
                </span>
              </h2>

              <div
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: "1.25rem",
                  overflow: "hidden",
                }}
              >
                {items.map((it, idx) => {
                  const done = doneIds.has(it.id);
                  const rec = !done && recommendedIds.has(it.id);
                  const ring = done
                    ? "var(--correct)"
                    : rec
                      ? "var(--verbal)"
                      : "var(--faint)";
                  return (
                    <Link
                      key={it.id}
                      href={`/study-hall/${it.id}`}
                      className={styles.rowLink}
                      style={{
                        borderTop: idx === 0 ? "0" : "1px solid var(--line)",
                      }}
                    >
                      <span
                        style={{
                          width: "26px",
                          height: "26px",
                          borderRadius: "99px",
                          flex: "none",
                          display: "grid",
                          placeItems: "center",
                          border: `1.5px solid ${ring}`,
                          background: done ? "var(--correct)" : "transparent",
                          color: "var(--background)",
                        }}
                      >
                        {done && (
                          <svg
                            aria-hidden="true"
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                          >
                            <path d="M20 6L9 17l-5-5" />
                          </svg>
                        )}
                      </span>

                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "15px", fontWeight: 700 }}>
                          {it.titleHe}
                        </span>
                        <span
                          style={{
                            display: "block",
                            fontSize: "13px",
                            color: "var(--dim)",
                            marginTop: "1px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {it.contentJson.niteTrap}
                        </span>
                      </span>

                      {rec && (
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "var(--background)",
                            background: "var(--verbal)",
                            borderRadius: "999px",
                            padding: "3px 10px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          מומלץ עבורך
                        </span>
                      )}

                      {done && (
                        <span
                          style={{
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "var(--correct)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          נסגר
                        </span>
                      )}

                      <span
                        style={{
                          fontSize: "12px",
                          color: "var(--dim)",
                          border: "1px solid var(--line)",
                          borderRadius: "999px",
                          padding: "3px 9px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {it.estimatedMinutes} דק׳
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

export default function StudyHallPage() {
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
          טוען חדר לימוד…
        </div>
      }
    >
      <StudyHallBody />
    </Suspense>
  );
}
