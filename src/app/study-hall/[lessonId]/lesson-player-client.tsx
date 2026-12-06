"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Rich } from "@/components/Tex";
import type { LessonContentJson } from "@/lib/db/schema";

export function LessonPlayerClient({
  lesson,
  signedIn,
  initialLockedIn,
}: {
  lesson: {
    id: string;
    domain: string;
    titleHe: string;
    estimatedMinutes: number;
    contentJson: LessonContentJson;
  };
  signedIn: boolean;
  initialLockedIn: boolean;
}) {
  const { contentJson } = lesson;
  const [beat, setBeat] = useState<1 | 2 | 3>(1);
  const [qi, setQi] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [showHint, setShowHint] = useState(false);

  // Beat 3: 60-second lock-in test
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(60);
  const [lockedIn, setLockedIn] = useState(initialLockedIn);
  const savedLockRef = useRef(initialLockedIn);

  useEffect(() => {
    if (beat !== 3) return;
    const id = setInterval(() => {
      setTimeLeft((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [beat]);

  const quizItems = contentJson.lockInTest;
  const allQuizAnswered = quizItems.every((_, idx) => quizPicks[idx] !== undefined);
  const allQuizCorrect =
    quizItems.length > 0 &&
    quizItems.every((z, idx) => quizPicks[idx] === z.correctOption);

  useEffect(() => {
    if (allQuizCorrect && !savedLockRef.current) {
      savedLockRef.current = true;
      setLockedIn(true);
      if (signedIn) {
        void fetch(`/api/lessons/${lesson.id}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "locked_in", lockInScore: 100 }),
        });
      }
    }
  }, [allQuizCorrect, lesson.id, signedIn]);

  const beats: Array<{ num: 1 | 2 | 3; label: string; dur: string }> = [
    { num: 1, label: "הרעיון המרכזי", dur: "2 דק׳" },
    { num: 2, label: "תרגול מונחה", dur: "2 דק׳" },
    { num: 3, label: "בדיקת דקה", dur: "1 דק׳" },
  ];

  const guidedList = contentJson.guidedPractice;
  const curGuided = guidedList[qi];
  const guidedPick = picks[qi];
  const guidedAnswered = guidedPick !== undefined;
  const guidedRight = curGuided ? guidedPick === curGuided.correctOption : false;

  const isQuant = lesson.domain === "quantitative";
  const stepBorder = isQuant ? "var(--quant-deep)" : "var(--verbal-line)";
  const stepAccent = isQuant ? "var(--quant-soft)" : "var(--verbal)";

  const ringOffset = (175.9 * (1 - timeLeft / 60)).toFixed(1);
  const ringColor = timeLeft > 15 ? "var(--accent)" : "var(--wrong)";
  const clockLabel = `0:${String(timeLeft).padStart(2, "0")}`;

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--ink)" }}>
      <header style={{ borderBottom: "1px solid var(--line)" }}>
        <div
          style={{
            maxWidth: "34rem",
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <Link
            href="/study-hall"
            style={{
              fontSize: "14px",
              color: "var(--soft)",
              minHeight: "44px",
              display: "flex",
              alignItems: "center",
              whiteSpace: "nowrap",
            }}
          >
            → חדר לימוד
          </Link>
          <span
            style={{
              flex: 1,
              textAlign: "center",
              fontSize: "15px",
              fontWeight: 700,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {lesson.titleHe}
          </span>
          <span
            style={{
              fontSize: "12px",
              color: "var(--dim)",
              border: "1px solid var(--line)",
              borderRadius: "999px",
              padding: "3px 10px",
              whiteSpace: "nowrap",
            }}
          >
            {lesson.estimatedMinutes} דק׳
          </span>
        </div>
      </header>

      <main style={{ maxWidth: "34rem", margin: "0 auto", padding: "24px 20px 72px" }}>
        {/* 3-Beat Navigation */}
        <nav
          aria-label="שלבי השיעור"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "6px",
            marginBottom: "24px",
          }}
        >
          {beats.map((b) => {
            const bar =
              beat > b.num
                ? "var(--correct)"
                : beat === b.num
                  ? "var(--verbal)"
                  : "var(--line)";
            return (
              <button
                key={b.num}
                type="button"
                aria-current={beat === b.num ? "step" : undefined}
                onClick={() => {
                  setBeat(b.num);
                  if (b.num === 3 && timeLeft === 0) setTimeLeft(60);
                }}
                style={{
                  background: "none",
                  border: 0,
                  padding: 0,
                  textAlign: "right",
                  minHeight: "44px",
                }}
              >
                <span
                  style={{
                    display: "block",
                    height: "5px",
                    borderRadius: "999px",
                    background: bar,
                  }}
                />
                <span
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 700,
                    marginTop: "8px",
                    color: beat === b.num ? "var(--ink)" : "var(--dim)",
                  }}
                >
                  {b.label}
                </span>
                <span style={{ display: "block", fontSize: "12px", color: "var(--dim)" }}>
                  {b.dur}
                </span>
              </button>
            );
          })}
        </nav>

        {/* BEAT 1: Core Idea + Worked Example + NITE Trap */}
        {beat === 1 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div
              style={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "22px 24px",
              }}
            >
              <h1 style={{ margin: "0 0 12px", fontSize: "21px", fontWeight: 700 }}>
                הרעיון המרכזי
              </h1>
              <p
                style={{
                  fontSize: "16px",
                  lineHeight: 1.7,
                  color: "var(--soft)",
                  whiteSpace: "pre-line",
                }}
              >
                <Rich text={contentJson.coreIdea} />
              </p>
            </div>

            <div
              style={{
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "20px 24px",
              }}
            >
              <div style={{ fontSize: "12px", color: "var(--dim)", marginBottom: "6px" }}>
                דוגמה פתורה
              </div>
              <p
                style={{
                  margin: "0 0 14px",
                  fontSize: "16px",
                  fontWeight: 600,
                  lineHeight: 1.6,
                }}
              >
                <Rich text={contentJson.workedExample.promptHe} />
              </p>
              <ol
                style={{
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {contentJson.workedExample.solutionStepsHe.map((step, idx) => {
                  const isLast = idx === contentJson.workedExample.solutionStepsHe.length - 1;
                  return (
                    <li
                      key={idx}
                      style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}
                    >
                      <span
                        style={{
                          width: "22px",
                          height: "22px",
                          borderRadius: "99px",
                          flex: "none",
                          border: isLast ? 0 : `1px solid ${stepBorder}`,
                          background: isLast ? stepAccent : "transparent",
                          color: isLast ? "var(--background)" : stepAccent,
                          fontSize: "12px",
                          fontWeight: 700,
                          display: "grid",
                          placeItems: "center",
                          marginTop: "2px",
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span style={{ flex: 1, color: "var(--soft)", fontSize: "15px" }}>
                        <Rich text={step} />
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div
                style={{
                  marginTop: "14px",
                  paddingTop: "12px",
                  borderTop: "1px solid var(--line)",
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "var(--correct)",
                }}
              >
                תשובה סופית: <Rich text={contentJson.workedExample.answerHe} />
              </div>
            </div>

            <div
              style={{
                background: "var(--verbal-wash)",
                border: "1px solid var(--verbal-line-strong)",
                borderRadius: "1.25rem",
                padding: "18px 22px",
              }}
            >
              <div
                style={{
                  fontSize: "15px",
                  fontWeight: 800,
                  color: "var(--verbal)",
                  marginBottom: "6px",
                }}
              >
                המלכודת הקלאסית של מאל״ו
              </div>
              <p style={{ fontSize: "15px", lineHeight: 1.65, color: "var(--ink)" }}>
                <Rich text={contentJson.niteTrap} />
              </p>
            </div>

            <button
              type="button"
              onClick={() => setBeat(2)}
              style={{
                minHeight: "56px",
                borderRadius: "999px",
                border: 0,
                background: "var(--accent-fill)",
                color: "var(--on-accent)",
                fontSize: "17px",
                fontWeight: 700,
              }}
            >
              לתרגול מונחה ←
            </button>
          </section>
        )}

        {/* BEAT 2: Guided Practice */}
        {beat === 2 && curGuided && (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--dim)" }}>
              <span>תרגול מונחה</span>
              <span>
                שאלה {qi + 1} מתוך {guidedList.length}
              </span>
            </div>

            <p style={{ fontSize: "19px", lineHeight: 1.6, fontWeight: 600 }}>
              <Rich text={curGuided.promptHe} />
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: curGuided.options.some((o) => o.length > 24)
                  ? "1fr"
                  : "repeat(2, minmax(0, 1fr))",
                gap: "10px",
              }}
            >
              {curGuided.options.map((optText, idx) => {
                const num = idx + 1;
                const isCorrectOpt = num === curGuided.correctOption;
                const isPicked = num === guidedPick;
                const bd = guidedAnswered
                  ? isCorrectOpt
                    ? "var(--correct)"
                    : isPicked
                      ? "var(--wrong)"
                      : "var(--line)"
                  : "var(--line)";
                const bg = guidedAnswered
                  ? isCorrectOpt
                    ? "var(--correct-wash)"
                    : isPicked
                      ? "var(--wrong-wash)"
                      : "var(--surface)"
                  : "var(--surface)";

                return (
                  <button
                    key={num}
                    type="button"
                    disabled={guidedAnswered}
                    onClick={() => setPicks((p) => ({ ...p, [qi]: num }))}
                    style={{
                      minHeight: "60px",
                      borderRadius: "1rem",
                      border: `1px solid ${bd}`,
                      background: bg,
                      color: "var(--ink)",
                      padding: "12px 16px",
                      fontSize: "17px",
                      textAlign: "center",
                    }}
                  >
                    <Rich text={optText} />
                  </button>
                );
              })}
            </div>

            {!guidedAnswered && (
              <>
                <button
                  type="button"
                  aria-expanded={showHint}
                  onClick={() => setShowHint((h) => !h)}
                  style={{
                    alignSelf: "flex-start",
                    minHeight: "44px",
                    background: "none",
                    border: "1px dashed var(--line)",
                    borderRadius: "999px",
                    color: "var(--soft)",
                    fontSize: "14px",
                    padding: "0 16px",
                  }}
                >
                  {showHint ? "הסתרת רמז" : "רמז"}
                </button>
                {showHint && (
                  <p style={{ fontSize: "14px", color: "var(--soft)", lineHeight: 1.6 }}>
                    <Rich text={curGuided.hintHe} />
                  </p>
                )}
              </>
            )}

            {guidedAnswered && (
              <>
                <div
                  style={{
                    border: `1px solid ${
                      guidedRight
                        ? "var(--correct-line)"
                        : "var(--wrong-line)"
                    }`,
                    borderRadius: "1.25rem",
                    padding: "16px 20px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 700,
                      color: guidedRight ? "var(--correct)" : "var(--wrong)",
                      marginBottom: "8px",
                    }}
                  >
                    {guidedRight ? "נכון. ככה פותרים:" : "לא בדיוק. הנה ההסבר:"}
                  </div>
                  <p style={{ fontSize: "14.5px", lineHeight: 1.65, color: "var(--soft)" }}>
                    <Rich text={curGuided.explanationHe} />
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowHint(false);
                    if (qi + 1 < guidedList.length) {
                      setQi((x) => x + 1);
                    } else {
                      setTimeLeft(60);
                      setQuizPicks({});
                      setBeat(3);
                    }
                  }}
                  style={{
                    minHeight: "56px",
                    borderRadius: "999px",
                    border: 0,
                    background: "var(--accent-fill)",
                    color: "var(--on-accent)",
                    fontSize: "17px",
                    fontWeight: 700,
                  }}
                >
                  {qi + 1 < guidedList.length ? "לשאלה הבאה ←" : "לבדיקת דקה ←"}
                </button>
              </>
            )}
          </section>
        )}

        {/* BEAT 3: 1-Minute Lock-In Quiz */}
        {beat === 3 && (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "16px 20px",
              }}
            >
              <div style={{ position: "relative", width: "64px", height: "64px", flex: "none" }}>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 64 64"
                  style={{ width: "64px", height: "64px", transform: "rotate(-90deg)" }}
                >
                  <circle cx="32" cy="32" r="28" fill="none" stroke="var(--line)" strokeWidth="5" />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="175.9"
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                    fontSize: "17px",
                    fontWeight: 700,
                  }}
                >
                  {clockLabel}
                </span>
              </div>
              <div>
                <div style={{ fontSize: "16px", fontWeight: 700 }}>בדיקת דקה</div>
                <div style={{ fontSize: "13px", color: "var(--dim)" }}>
                  {quizItems.length} שאלות מהירות. מענה נכון על כולן סוגר את הדליפה.
                </div>
              </div>
            </div>

            {quizItems.map((z, zi) => {
              const choice = quizPicks[zi];
              const done = choice !== undefined;
              return (
                <div
                  key={zi}
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: "1.25rem",
                    padding: "16px 18px",
                  }}
                >
                  <p style={{ margin: "0 0 10px", fontSize: "16px", fontWeight: 600 }}>
                    <Rich text={z.promptHe} />
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: z.options.some((o) => o.length > 18)
                        ? "repeat(2, minmax(0, 1fr))"
                        : "repeat(4, minmax(0, 1fr))",
                      gap: "6px",
                    }}
                  >
                    {z.options.map((optText, idx) => {
                      const num = idx + 1;
                      const isAns = num === z.correctOption;
                      const isMine = num === choice;
                      const bd = done
                        ? isAns
                          ? "var(--correct)"
                          : isMine
                            ? "var(--wrong)"
                            : "var(--line)"
                        : "var(--line)";
                      const bg = done && isAns ? "var(--correct-wash)" : "var(--background)";
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={done || timeLeft === 0}
                          onClick={() => setQuizPicks((qp) => ({ ...qp, [zi]: num }))}
                          style={{
                            minHeight: "48px",
                            borderRadius: "12px",
                            border: `1px solid ${bd}`,
                            background: bg,
                            color: "var(--ink)",
                            padding: "6px 10px",
                            fontSize: "15px",
                          }}
                        >
                          <Rich text={optText} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {lockedIn && (
              <div
                style={{
                  border: "1px solid var(--correct)",
                  background: "var(--correct-wash)",
                  borderRadius: "1.25rem",
                  padding: "20px 22px",
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                }}
              >
                <span
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "99px",
                    background: "var(--correct)",
                    color: "var(--background)",
                    display: "grid",
                    placeItems: "center",
                    flex: "none",
                  }}
                >
                  <svg
                    aria-hidden="true"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "var(--correct)" }}>
                    נסגר
                  </div>
                  <div style={{ fontSize: "14px", color: "var(--soft)" }}>
                    הנושא סומן כסגור. נבדוק את השליטה מחדש בסימולציה הבאה.
                  </div>
                </div>
                <Link
                  href="/study-hall"
                  style={{ fontSize: "14px", fontWeight: 700, whiteSpace: "nowrap" }}
                >
                  לחדר הלימוד ←
                </Link>
              </div>
            )}

            {(timeLeft === 0 || (allQuizAnswered && !allQuizCorrect)) && !lockedIn && (
              <button
                type="button"
                onClick={() => {
                  setTimeLeft(60);
                  setQuizPicks({});
                }}
                style={{
                  minHeight: "52px",
                  borderRadius: "999px",
                  border: "1px solid var(--accent-line)",
                  background: "var(--accent-wash)",
                  color: "var(--accent-soft)",
                  fontSize: "15px",
                  fontWeight: 700,
                }}
              >
                ניסיון נוסף לבדיקת דקה ↻
              </button>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
