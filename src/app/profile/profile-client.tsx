"use client";

import Link from "next/link";
import { useState } from "react";
import type { UserAnalyticsPayload } from "@/lib/analytics";

export function ProfileClient({
  user,
  analytics,
}: {
  user: { name: string; email: string; emailVerified: boolean };
  analytics: UserAnalyticsPayload;
}) {
  const [simsOnly, setSimsOnly] = useState(false);
  const [selectedAxisIdx, setSelectedAxisIdx] = useState<number | null>(null);

  const initials = (user.name || user.email || "נב")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const axes = analytics.axes;
  const cx = 220;
  const cy = 200;
  const R = 130;
  const fmt = (n: number) => n.toFixed(1);
  const pt = (i: number, r: number): [number, number] => {
    const angle = ((-90 + i * (360 / axes.length)) * Math.PI) / 180;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  let gridPath = "";
  [0.25, 0.5, 0.75, 1].forEach((k) => {
    gridPath +=
      axes
        .map((_, i) => `${i ? "L" : "M"}${pt(i, R * k).map(fmt).join(" ")}`)
        .join("") + "Z";
  });
  axes.forEach((_, i) => {
    gridPath += `M${cx} ${cy}L${pt(i, R).map(fmt).join(" ")}`;
  });

  const getVal = (idx: number) => {
    const ax = axes[idx];
    const v = simsOnly ? ax.simOnlyPct : ax.allPct;
    return ax.totalAttempts > 0 ? Math.max(12, v) : 10;
  };

  const polygonPoints = axes
    .map((_, i) => pt(i, (R * getVal(i)) / 100).map(fmt).join(","))
    .join(" ");

  const activeAxis = selectedAxisIdx !== null ? axes[selectedAxisIdx] ?? null : null;

  return (
    <div style={{ position: "relative", overflow: "hidden" }}>
      <main
        style={{
          maxWidth: "34rem",
          margin: "0 auto",
          padding: "40px 20px 72px",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <section style={{ display: "flex", gap: "18px", alignItems: "center" }}>
          <span
            style={{
              width: "68px",
              height: "68px",
              borderRadius: "99px",
              background: "var(--line)",
              display: "grid",
              placeItems: "center",
              fontSize: "24px",
              fontWeight: 700,
              flex: "none",
            }}
          >
            {initials}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: "26px", fontWeight: 700 }}>{user.name || "נבחן"}</h1>
            <div style={{ display: "flex", gap: "6px", marginTop: "6px", flexWrap: "wrap" }}>
              <span
                dir="ltr"
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--soft)",
                  border: "1px solid var(--line)",
                  borderRadius: "999px",
                  padding: "3px 10px",
                }}
              >
                {user.email}
              </span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: user.emailVerified ? "var(--correct)" : "var(--dim)",
                  border: "1px solid var(--line)",
                  borderRadius: "999px",
                  padding: "3px 10px",
                }}
              >
                {user.emailVerified ? "חשבון מאומת" : "אימייל ממתין לאימות"}
              </span>
            </div>
          </div>
        </section>

        <section
          style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px" }}
        >
          <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
            <div style={{ fontSize: "12px", color: "var(--dim)" }}>רצף</div>
            <div style={{ fontSize: "24px", fontWeight: 700, color: "var(--accent-soft)" }}>
              {analytics.streakDays} ימים
            </div>
          </div>
          <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
            <div style={{ fontSize: "12px", color: "var(--dim)" }}>שאלות מאל״ו</div>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>
              {analytics.totalQuestionsSolved}
            </div>
          </div>
          <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
            <div style={{ fontSize: "12px", color: "var(--dim)" }}>סימולציות</div>
            <div style={{ fontSize: "24px", fontWeight: 700 }}>
              {analytics.totalSimulations}
            </div>
          </div>
        </section>

        {/* Clickable 8-axis Polygon */}
        <section
          aria-label="מצולע מיומנויות"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderRadius: "1.25rem",
            padding: "22px 24px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <h2 style={{ fontSize: "17px", fontWeight: 700 }}>מצולע מיומנויות</h2>
            <div
              role="radiogroup"
              aria-label="מקור נתונים"
              style={{
                display: "flex",
                border: "1px solid var(--line)",
                borderRadius: "999px",
                padding: "3px",
                gap: "3px",
              }}
            >
              {[
                { val: false, label: "סימולציות + תרגול" },
                { val: true, label: "סימולציות בלבד" },
              ].map((f) => {
                const on = simsOnly === f.val;
                return (
                  <button
                    key={f.label}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setSimsOnly(f.val)}
                    style={{
                      minHeight: "34px",
                      borderRadius: "999px",
                      border: 0,
                      background: on ? "var(--line)" : "transparent",
                      color: on ? "var(--ink)" : "var(--dim)",
                      fontSize: "13px",
                      fontWeight: 600,
                      padding: "0 12px",
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center", marginTop: "14px" }}>
            <div style={{ position: "relative", width: "440px", height: "400px", maxWidth: "100%" }}>
              <svg
                aria-hidden="true"
                viewBox="0 0 440 400"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              >
                <path d={gridPath} fill="none" stroke="var(--line)" strokeWidth="1" />
                <polygon
                  points={polygonPoints}
                  fill="var(--verbal-wash)"
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>

              {axes.map((ax, i) => {
                const v = simsOnly ? ax.simOnlyPct : ax.allPct;
                const [bx, by] = pt(i, (R * getVal(i)) / 100);
                const [lx, ly] = pt(i, R + 38);
                const on = selectedAxisIdx === i;
                return (
                  <div key={ax.key}>
                    <span
                      style={{
                        position: "absolute",
                        left: `${(lx / 440) * 100}%`,
                        top: `${(ly / 400) * 100}%`,
                        transform: "translate(-50%, -50%)",
                        width: "104px",
                        textAlign: "center",
                        fontSize: "13px",
                        lineHeight: 1.25,
                        color: on ? "var(--ink)" : "var(--soft)",
                        fontWeight: on ? 700 : 500,
                        pointerEvents: "none",
                      }}
                    >
                      {ax.label}
                      <span style={{ display: "block", fontSize: "12px", color: "var(--dim)" }}>
                        {ax.totalAttempts > 0 ? `${v}%` : "—"}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedAxisIdx(i)}
                      aria-label={`${ax.label}, ${v}% דיוק, פתיחת פירוט`}
                      style={{
                        position: "absolute",
                        left: `${(bx / 440) * 100}%`,
                        top: `${(by / 400) * 100}%`,
                        width: "36px",
                        height: "36px",
                        margin: "-18px 0 0 -18px",
                        borderRadius: "99px",
                        border: 0,
                        background: "transparent",
                        display: "grid",
                        placeItems: "center",
                        padding: 0,
                      }}
                    >
                      <span
                        style={{
                          width: on ? "18px" : "13px",
                          height: on ? "18px" : "13px",
                          borderRadius: "99px",
                          background: ax.accent,
                          border: "3px solid var(--surface)",
                          boxShadow: `0 0 0 1.5px ${on ? "var(--ink)" : "transparent"}`,
                        }}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          <p style={{ margin: "6px 0 0", textAlign: "center", fontSize: "13px", color: "var(--dim)" }}>
            לחצו על קודקוד לפירוט הנושא
          </p>
        </section>

        {/* Test History */}
        <section aria-label="היסטוריית סימולציות">
          <h2 style={{ margin: "0 0 10px", fontSize: "17px", fontWeight: 700 }}>
            היסטוריית סימולציות
          </h2>
          <div
            style={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: "1.25rem",
              overflow: "hidden",
            }}
          >
            {analytics.history.length > 0 ? (
              analytics.history.map((h, i) => (
                <div
                  key={h.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    padding: "14px 20px",
                    borderTop: i ? "1px solid var(--line)" : "0",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "15px", fontWeight: 700 }}>
                      {h.dateLabel} · {h.durationMinutes} דק׳
                    </div>
                    <div style={{ fontSize: "13px", color: "var(--dim)" }}>{h.domainsLabel}</div>
                  </div>
                  <span style={{ fontSize: "22px", fontWeight: 700 }}>
                    {h.estimatedTotalScore ?? "—"}
                  </span>
                  <Link
                    href={`/review/${h.id}`}
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      border: "1px solid var(--line)",
                      borderRadius: "999px",
                      padding: "9px 14px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    צפייה בתחקור
                  </Link>
                </div>
              ))
            ) : (
              <div style={{ padding: "20px", fontSize: "14px", color: "var(--dim)" }}>
                עדיין אין סימולציות שהושלמו.{" "}
                <Link href="/exam/new" style={{ color: "var(--accent-soft)" }}>
                  בנו את הסימולציה הראשונה ←
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Sub-topic Drill-Down Drawer */}
      {activeAxis && (
        <>
          <button
            type="button"
            aria-label="סגירת המגירה"
            onClick={() => setSelectedAxisIdx(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "var(--scrim)",
              border: 0,
              zIndex: 45,
            }}
          />
          <aside
            aria-label={activeAxis.label}
            style={{
              position: "fixed",
              top: 0,
              bottom: 0,
              left: 0,
              width: "26rem",
              maxWidth: "100%",
              background: "var(--surface-alt)",
              borderRight: "1px solid var(--line)",
              padding: "28px 26px",
              overflowY: "auto",
              zIndex: 50,
              animation: "drawerSlide 0.35s cubic-bezier(0.2, 0.8, 0.2, 1)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: "12px", fontWeight: 700, color: activeAxis.accent }}>
                  {activeAxis.domainLabel}
                </div>
                <h2 style={{ margin: "2px 0 0", fontSize: "26px", fontWeight: 700 }}>
                  {activeAxis.label}
                </h2>
              </div>
              <button
                type="button"
                aria-label="סגירה"
                onClick={() => setSelectedAxisIdx(null)}
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "99px",
                  border: "1px solid var(--line)",
                  background: "none",
                  color: "var(--soft)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div style={{ fontSize: "44px", fontWeight: 700, marginTop: "14px" }}>
              {activeAxis.totalAttempts > 0
                ? `${simsOnly ? activeAxis.simOnlyPct : activeAxis.allPct}%`
                : "—"}
              <span style={{ fontSize: "14px", color: "var(--dim)", fontWeight: 400 }}>
                {" "}
                דיוק כולל ({activeAxis.totalAttempts} ניסיונות)
              </span>
            </div>

            <h3 style={{ margin: "22px 0 10px", fontSize: "14px", color: "var(--soft)" }}>
              דיוק לפי רמת קושי
            </h3>
            {[
              { label: "קל", val: activeAxis.byDifficulty.easy },
              { label: "בינוני", val: activeAxis.byDifficulty.medium },
              { label: "קשה", val: activeAxis.byDifficulty.hard },
            ].map((x) => {
              const barColor =
                x.val >= 70 ? "var(--correct)" : x.val >= 50 ? "var(--partial)" : "var(--wrong)";
              return (
                <div
                  key={x.label}
                  style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}
                >
                  <span style={{ width: "52px", fontSize: "14px", color: "var(--soft)" }}>
                    {x.label}
                  </span>
                  <span
                    style={{
                      flex: 1,
                      height: "8px",
                      borderRadius: "999px",
                      background: "var(--line)",
                      overflow: "hidden",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        width: `${x.val}%`,
                        height: "100%",
                        background: barColor,
                      }}
                    />
                  </span>
                  <b style={{ width: "40px", textAlign: "left", fontSize: "14px" }}>{x.val}%</b>
                </div>
              );
            })}

            {activeAxis.targetPaceSec > 0 && (
              <div
                style={{
                  border: "1px solid var(--line)",
                  borderRadius: "1rem",
                  padding: "14px 16px",
                  marginTop: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                }}
              >
                <span style={{ fontSize: "14px", color: "var(--soft)" }}>קצב ממוצע</span>
                <span>
                  <b
                    style={{
                      fontSize: "20px",
                      color:
                        activeAxis.avgPaceSec > activeAxis.targetPaceSec
                          ? "var(--wrong)"
                          : "var(--correct)",
                    }}
                  >
                    {activeAxis.avgPaceSec} שנ׳
                  </b>
                  <span style={{ fontSize: "13px", color: "var(--dim)" }}>
                    {" "}
                    · יעד מאל״ו {activeAxis.targetPaceSec} שנ׳
                  </span>
                </span>
              </div>
            )}

            <h3 style={{ margin: "22px 0 4px", fontSize: "14px", color: "var(--soft)" }}>
              טעויות אחרונות
            </h3>
            {activeAxis.recentMisses.length > 0 ? (
              activeAxis.recentMisses.map((m) => (
                <div
                  key={m.questionId}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "12px 0",
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <span style={{ flex: 1, fontSize: "14px" }}>{m.label}</span>
                  <a
                    href={`${m.pdfUrl}#page=${m.pageNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: "13px", whiteSpace: "nowrap", color: "var(--accent-soft)" }}
                  >
                    עמ׳ {m.pageNumber} ↗
                  </a>
                </div>
              ))
            ) : (
              <p style={{ fontSize: "13px", color: "var(--dim)", padding: "8px 0" }}>
                אין טעויות מתועדות בנושא זה.
              </p>
            )}

            <Link
              href={`/study-hall/${activeAxis.recommendedLessonId}`}
              style={{
                marginTop: "22px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: "54px",
                borderRadius: "999px",
                background: "var(--accent-fill)",
                color: "var(--on-accent)",
                fontSize: "15px",
                fontWeight: 700,
                padding: "0 16px",
                textAlign: "center",
              }}
            >
              שיעור 5 דק׳: {activeAxis.recommendedLessonTitle} ←
            </Link>
          </aside>
        </>
      )}
    </div>
  );
}
