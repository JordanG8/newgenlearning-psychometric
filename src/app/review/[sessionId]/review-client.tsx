"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NiteDiagram, Rich } from "@/components/Tex";
import type { AutoDiagnosis, EssayFeedbackJson } from "@/lib/db/schema";

import { BrandLoader } from "@/components/BrandLoader";
interface ReviewItem {
  answerId: number;
  questionId: string;
  sectionIndex: number;
  orderInSection: number;
  domain: "verbal" | "quantitative";
  subtopic: string;
  subtopicHe: string;
  targetPaceSec: number;
  stemHe: string;
  options: [string, string, string, string] | null;
  assetUrl: string | null;
  cluster: {
    titleHe: string;
    bodyHe: string;
    assetUrl: string | null;
  } | null;
  selectedOption: number | null;
  correctOption: number | null;
  isCorrect: boolean | null;
  timeSpentMs: number;
  autoDiagnosis: AutoDiagnosis | null;
  userNote: string | null;
  pageNumber: number;
  examTitleHe: string;
  pdfDeepLink: string;
}

interface ReviewPayload {
  session: {
    id: string;
    mode: string;
    status: string;
    completedAt: string | null;
    estimatedTotalScore: number | null;
    verbalScaled: number | null;
    quantScaled: number | null;
    essayScaled: number | null;
    minutes: number;
  };
  essaySubmission: {
    wordCount: number;
    contentScore: number | null;
    languageScore: number | null;
    scaledScore: number | null;
    feedbackJson: EssayFeedbackJson | null;
  } | null;
  recommendedLesson: {
    id: string;
    titleHe: string;
    subtopic: string;
  } | null;
  items: ReviewItem[];
}

const DIAGNOSIS_META: Record<
  AutoDiagnosis,
  { label: string; color: string; radius: string; solid: boolean; why: string }
> = {
  solid: {
    label: "מצוין",
    color: "var(--correct)",
    radius: "99px",
    solid: true,
    why: "נכון ובקצב טוב. אין מה לתקן כאן.",
  },
  blunder: {
    label: "מעידה קלה",
    color: "var(--partial)",
    radius: "99px",
    solid: true,
    why: "טעות בשאלה בסיסית או החלפת תשובה מהירה. כנראה קריאה חפוזה או מסיח קלאסי.",
  },
  time_sink: {
    label: "בור זמן",
    color: "var(--quant)",
    radius: "99px",
    solid: false,
    why: "תשובה נכונה, אבל עלתה כמעט פי 2 מקצב היעד. הזמן הזה יחסר בהמשך הפרק.",
  },
  time_squeeze: {
    label: "לחץ זמן",
    color: "var(--soft)",
    radius: "99px",
    solid: false,
    why: "נענתה בחיפזון (פחות מ-10 שנ׳) או בסוף הפרק. הבעיה כאן בניהול הזמן, לא בחומר.",
  },
  gap: {
    label: "פער בחומר",
    color: "var(--wrong)",
    radius: "3px",
    solid: true,
    why: "טעות בקצב רגיל. כדאי לעבור על שיעור ה-5 דקות בנושא זה.",
  },
};

function mmss(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function ReviewClient({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<ReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selIndex, setSelIndex] = useState(0);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/sessions/${sessionId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("לא ניתן לטעון את התחקור.");
        return (await res.json()) as ReviewPayload;
      })
      .then((payload) => {
        if (!active) return;
        setData(payload);
        const firstWrong = payload.items.findIndex((i) => i.isCorrect === false);
        const initialIdx = firstWrong >= 0 ? firstWrong : 0;
        setSelIndex(initialIdx);
        setNoteDraft(payload.items[initialIdx]?.userNote ?? "");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "שגיאה בטעינת התחקור.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <BrandLoader fullscreen label="מחשב תחקור וסטטיסטיקות…" />
    );
  }

  if (error || !data) {
    return (
      <div style={{ maxWidth: "68rem", margin: "0 auto", padding: "48px 24px", color: "var(--wrong)" }}>
        {error || "התחקור לא נמצא."}
      </div>
    );
  }

  const { session, items, essaySubmission, recommendedLesson } = data;
  const selected = items[selIndex] ?? null;

  const verbalItems = items.filter((i) => i.domain === "verbal");
  const verbalCorrect = verbalItems.filter((i) => i.isCorrect).length;
  const quantItems = items.filter((i) => i.domain === "quantitative");
  const quantCorrect = quantItems.filter((i) => i.isCorrect).length;

  function selectQuestion(idx: number) {
    setSelIndex(idx);
    setNoteDraft(items[idx]?.userNote ?? "");
    setNoteSaved(false);
  }

  async function saveNote() {
    if (!selected) return;
    const res = await fetch(`/api/sessions/${sessionId}/note`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId: selected.answerId, userNote: noteDraft }),
    });
    if (res.ok) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item, idx) =>
                idx === selIndex ? { ...item, userNote: noteDraft } : item,
              ),
            }
          : prev,
      );
      setNoteSaved(true);
    }
  }

  const diag =
    selected && selected.autoDiagnosis
      ? DIAGNOSIS_META[selected.autoDiagnosis]
      : DIAGNOSIS_META.solid;

  const dateLabel = session.completedAt
    ? new Date(session.completedAt).toLocaleDateString("he-IL", {
        day: "numeric",
        month: "short",
      })
    : "היום";

  return (
    <main
      style={{
        maxWidth: "68rem",
        margin: "0 auto",
        padding: "32px 24px 72px",
        display: "flex",
        flexDirection: "column",
        gap: "20px",
      }}
    >
      {/* Score Reveal Header */}
      <section
        aria-label="ציון"
        style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "stretch" }}
      >
        <div
          style={{
            flex: "1 1 260px",
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderRadius: "1.25rem",
            padding: "22px 26px",
          }}
        >
          <div style={{ fontSize: "13px", color: "var(--dim)" }}>
            סימולציה · {session.minutes} דק׳ · {dateLabel}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px", marginTop: "6px" }}>
            <span style={{ fontSize: "80px", fontWeight: 700, lineHeight: 1, letterSpacing: "-0.035em" }}>
              {session.estimatedTotalScore ?? "—"}
            </span>
            <span style={{ fontSize: "18px", color: "var(--dim)" }}>/ 800</span>
          </div>
          <div style={{ fontSize: "13px", color: "var(--soft)", marginTop: "6px" }}>
            אומדן לפי טבלאות ההמרה הרשמיות של מאל״ו
          </div>
        </div>

        <div
          style={{
            flex: "1 1 260px",
            border: "1px solid var(--line)",
            borderRadius: "1.25rem",
            padding: "22px 26px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: "15px", fontWeight: 700 }}>מילולי</span>
            <span>
              <b style={{ fontSize: "40px", color: "var(--verbal)" }}>
                {session.verbalScaled ?? "—"}
              </b>
              <span style={{ fontSize: "13px", color: "var(--dim)" }}> / 150</span>
            </span>
          </div>
          <div
            style={{
              display: "flex",
              height: "8px",
              borderRadius: "999px",
              overflow: "hidden",
              margin: "12px 0 8px",
              gap: "2px",
            }}
          >
            <div style={{ width: session.essayScaled ? "75%" : "100%", background: "var(--verbal)" }} />
            {session.essayScaled && <div style={{ width: "25%", background: "var(--verbal-deep)" }} />}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--soft)" }}>
            <span>
              רב־ברירה: {verbalCorrect}/{verbalItems.length}
            </span>
            {session.essayScaled && <span>כתיבה (25%) · {session.essayScaled}</span>}
          </div>
        </div>

        <div
          style={{
            flex: "1 1 260px",
            border: "1px solid var(--line)",
            borderRadius: "1.25rem",
            padding: "22px 26px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontSize: "15px", fontWeight: 700 }}>כמותי</span>
            <span>
              <b style={{ fontSize: "40px", color: "var(--quant)" }}>
                {session.quantScaled ?? "—"}
              </b>
              <span style={{ fontSize: "13px", color: "var(--dim)" }}> / 150</span>
            </span>
          </div>
          <div
            style={{
              height: "8px",
              borderRadius: "999px",
              background: "var(--line)",
              margin: "12px 0 8px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width:
                  quantItems.length > 0
                    ? `${Math.round((quantCorrect / quantItems.length) * 100)}%`
                    : "0%",
                height: "100%",
                background: "var(--quant)",
              }}
            />
          </div>
          <div style={{ fontSize: "13px", color: "var(--soft)" }}>
            {quantItems.length > 0
              ? `${quantCorrect} מתוך ${quantItems.length} נכונות`
              : "לא נכלל בסימולציה זו"}
          </div>
        </div>
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", alignItems: "flex-start" }}>
        <div
          style={{
            flex: "999 1 560px",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {/* Question-by-question Chess.com timeline */}
          {items.length > 0 && (
            <section
              aria-label="ציר שאלות"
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
                  alignItems: "baseline",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <h2 style={{ fontSize: "17px", fontWeight: 700 }}>דיוק וקצב, שאלה אחר שאלה</h2>
                <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                  גובה העמודה = זמן מול קצב היעד
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "4px",
                  marginTop: "20px",
                  alignItems: "flex-end",
                  position: "relative",
                  overflowX: "auto",
                  paddingBottom: "4px",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    right: 0,
                    left: 0,
                    bottom: "91px",
                    borderTop: "1px dashed var(--faint)",
                  }}
                />
                {items.map((it, idx) => {
                  const meta =
                    DIAGNOSIS_META[it.autoDiagnosis ?? (it.isCorrect ? "solid" : "gap")];
                  const on = idx === selIndex;
                  const timeSec = it.timeSpentMs / 1000;
                  const ratio = it.targetPaceSec > 0 ? timeSec / it.targetPaceSec : 1;
                  const barH = Math.max(Math.min(ratio, 2) * 40, 4);
                  const barC =
                    timeSec > it.targetPaceSec * 1.4
                      ? "var(--quant)"
                      : timeSec < it.targetPaceSec * 0.35
                        ? "var(--soft)"
                        : "var(--faint)";

                  return (
                    <button
                      key={it.answerId}
                      type="button"
                      onClick={() => selectQuestion(idx)}
                      aria-label={`שאלה ${idx + 1}, ${meta.label}`}
                      aria-pressed={on}
                      style={{
                        flex: "1 0 28px",
                        minWidth: "28px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "8px",
                        background: on ? "var(--surface-raised)" : "transparent",
                        border: `1px solid ${on ? "var(--faint)" : "transparent"}`,
                        borderRadius: "10px",
                        padding: "6px 0",
                        color: "var(--dim)",
                      }}
                    >
                      <span
                        style={{
                          height: "80px",
                          display: "flex",
                          alignItems: "flex-end",
                          width: "100%",
                          justifyContent: "center",
                        }}
                      >
                        <span
                          style={{
                            width: "8px",
                            height: `${barH}px`,
                            borderRadius: "3px",
                            background: barC,
                          }}
                        />
                      </span>
                      <span
                        style={{
                          width: "14px",
                          height: "14px",
                          borderRadius: meta.radius,
                          background: meta.solid ? meta.color : "transparent",
                          border: `2.5px solid ${meta.color}`,
                        }}
                      />
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: on ? "var(--ink)" : "var(--dim)",
                        }}
                      >
                        {idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "16px",
                  marginTop: "16px",
                  paddingTop: "14px",
                  borderTop: "1px solid var(--line)",
                  fontSize: "13px",
                  color: "var(--soft)",
                }}
              >
                {(Object.keys(DIAGNOSIS_META) as AutoDiagnosis[]).map((key) => {
                  const m = DIAGNOSIS_META[key];
                  return (
                    <span key={key} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span
                        style={{
                          width: "12px",
                          height: "12px",
                          borderRadius: m.radius,
                          background: m.solid ? m.color : "transparent",
                          border: `2.5px solid ${m.color}`,
                        }}
                      />
                      {m.label}
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {/* Selected Question Inspector */}
          {selected && (
            <section
              aria-label="בודק השאלה"
              style={{
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "22px 24px",
                display: "grid",
                gap: "14px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h2 style={{ fontSize: "20px", fontWeight: 700 }}>שאלה {selIndex + 1}</h2>
                <span style={{ fontSize: "14px", color: "var(--dim)" }}>
                  {selected.subtopicHe} · {selected.examTitleHe}
                </span>
                <span
                  style={{
                    marginInlineStart: "auto",
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "var(--background)",
                    background: diag.color,
                    borderRadius: "999px",
                    padding: "4px 12px",
                  }}
                >
                  {diag.label}
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: "10px",
                }}
              >
                <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
                  <div style={{ fontSize: "12px", color: "var(--dim)" }}>הבחירה שלך</div>
                  <div
                    style={{
                      fontSize: "26px",
                      fontWeight: 700,
                      color:
                        selected.selectedOption === selected.correctOption
                          ? "var(--correct)"
                          : "var(--wrong)",
                    }}
                  >
                    {selected.selectedOption ?? "—"}
                  </div>
                </div>
                <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
                  <div style={{ fontSize: "12px", color: "var(--dim)" }}>תשובת מאל״ו</div>
                  <div style={{ fontSize: "26px", fontWeight: 700, color: "var(--correct)" }}>
                    {selected.correctOption ?? "—"}
                  </div>
                </div>
                <div style={{ border: "1px solid var(--line)", borderRadius: "1rem", padding: "12px 14px" }}>
                  <div style={{ fontSize: "12px", color: "var(--dim)" }}>זמן מול יעד</div>
                  <div style={{ fontSize: "26px", fontWeight: 700 }}>
                    {mmss(selected.timeSpentMs / 1000)}
                    <span style={{ fontSize: "14px", color: "var(--dim)", fontWeight: 400 }}>
                      {" "}
                      / {mmss(selected.targetPaceSec)}
                    </span>
                  </div>
                </div>
              </div>

              <p style={{ fontSize: "15px", lineHeight: 1.65, color: "var(--soft)" }}>{diag.why}</p>

              {/* Question preview + options */}
              <div
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: "1rem",
                  padding: "16px 18px",
                  display: "grid",
                  gap: "12px",
                }}
              >
                {selected.cluster?.bodyHe && (
                  <details>
                    <summary style={{ cursor: "pointer", fontSize: "13px", color: "var(--dim)" }}>
                      {selected.cluster.titleHe} (הצג קטע/הקדמה)
                    </summary>
                    <div
                      style={{
                        marginTop: "10px",
                        fontSize: "14px",
                        lineHeight: 1.65,
                        color: "var(--soft)",
                        whiteSpace: "pre-line",
                      }}
                    >
                      <Rich text={selected.cluster.bodyHe} />
                    </div>
                  </details>
                )}
                {selected.cluster?.assetUrl && (
                  <NiteDiagram src={selected.cluster.assetUrl} alt={selected.cluster.titleHe} />
                )}
                <div style={{ fontSize: "16px", lineHeight: 1.65, whiteSpace: "pre-line" }}>
                  <Rich text={selected.stemHe} />
                </div>
                {selected.assetUrl && (
                  <div style={{ maxWidth: "300px" }}>
                    <NiteDiagram src={selected.assetUrl} alt="תרשים שאלה" />
                  </div>
                )}
                {selected.options && (
                  <div style={{ display: "grid", gap: "6px" }}>
                    {selected.options.map((opt, idx) => {
                      const num = idx + 1;
                      const isAns = num === selected.correctOption;
                      const isMine = num === selected.selectedOption;
                      return (
                        <div
                          key={num}
                          style={{
                            padding: "8px 12px",
                            borderRadius: "0.75rem",
                            border: `1px solid ${
                              isAns
                                ? "var(--correct)"
                                : isMine
                                  ? "var(--wrong)"
                                  : "var(--line)"
                            }`,
                            background: isAns
                              ? "var(--correct-wash)"
                              : isMine
                                ? "var(--wrong-wash)"
                                : "transparent",
                            fontSize: "14.5px",
                            display: "flex",
                            gap: "10px",
                          }}
                        >
                          <b style={{ color: isAns ? "var(--correct)" : "var(--dim)" }}>({num})</b>
                          <span>
                            <Rich text={opt} />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px", alignItems: "flex-end" }}>
                <label
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    fontSize: "13px",
                    color: "var(--dim)",
                  }}
                >
                  הערה אישית (שורה אחת)
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) => {
                      setNoteDraft(e.target.value);
                      setNoteSaved(false);
                    }}
                    placeholder="למשל: לבדוק אם שואלים על זווית פנימית או חיצונית"
                    style={{
                      height: "48px",
                      borderRadius: "1rem",
                      border: "1px solid var(--line)",
                      background: "var(--surface)",
                      color: "var(--ink)",
                      fontSize: "15px",
                      padding: "0 14px",
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void saveNote()}
                  style={{
                    height: "48px",
                    borderRadius: "1rem",
                    border: "1px solid var(--line)",
                    background: "var(--surface)",
                    padding: "0 16px",
                    fontSize: "14px",
                    fontWeight: 600,
                  }}
                >
                  {noteSaved ? "נשמר ✓" : "שמירה"}
                </button>
              </div>

              <a
                href={selected.pdfDeepLink}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  minHeight: "52px",
                  borderRadius: "999px",
                  border: "1px solid var(--ink)",
                  color: "var(--ink)",
                  fontSize: "16px",
                  fontWeight: 700,
                }}
              >
                פתח בבחינה המקורית (עמ׳ {selected.pageNumber}) ↗
              </a>
            </section>
          )}
        </div>

        {/* Shortened Essay AI Rubric Card */}
        {essaySubmission && (
          <aside
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderRadius: "1.25rem",
              padding: "22px 24px",
            }}
          >
            <h2 style={{ fontSize: "17px", fontWeight: 700 }}>מטלת הכתיבה · הערכת AI</h2>
            <p style={{ margin: "4px 0 16px", fontSize: "13px", color: "var(--dim)" }}>
              {essaySubmission.wordCount} מילים · ציון משוער {essaySubmission.scaledScore ?? "—"} / 150
            </p>

            {[
              { label: "תוכן", val: essaySubmission.contentScore ?? 0 },
              { label: "לשון", val: essaySubmission.languageScore ?? 0 },
            ].map((row) => (
              <div key={row.label} style={{ marginBottom: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "14px",
                    marginBottom: "6px",
                  }}
                >
                  <span style={{ color: "var(--soft)" }}>{row.label}</span>
                  <b>{row.val} / 6</b>
                </div>
                <div style={{ display: "flex", gap: "4px" }}>
                  {Array.from({ length: 6 }, (_, k) => (
                    <div
                      key={k}
                      style={{
                        flex: 1,
                        height: "8px",
                        borderRadius: "3px",
                        background: k < row.val ? "var(--verbal)" : "var(--line)",
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}

            {essaySubmission.feedbackJson && (
              <>
                <p style={{ fontSize: "13.5px", color: "var(--soft)", lineHeight: 1.55 }}>
                  {essaySubmission.feedbackJson.contentSummary}
                </p>
                <div style={{ fontSize: "12px", color: "var(--correct)", fontWeight: 700, margin: "18px 0 8px" }}>
                  חוזקות
                </div>
                <ul
                  style={{
                    margin: 0,
                    padding: "0 18px 0 0",
                    fontSize: "14px",
                    lineHeight: 1.6,
                    color: "var(--soft)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  {essaySubmission.feedbackJson.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>

                <div style={{ fontSize: "12px", color: "var(--wrong)", fontWeight: 700, margin: "18px 0 8px" }}>
                  לשיפור
                </div>
                <ul
                  style={{
                    margin: 0,
                    padding: "0 18px 0 0",
                    fontSize: "14px",
                    lineHeight: 1.6,
                    color: "var(--soft)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  {essaySubmission.feedbackJson.improvements.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>

                <Link
                  href={`/study-hall/${essaySubmission.feedbackJson.recommendedLessonId ?? "writing-counter-argument"}`}
                  style={{
                    marginTop: "20px",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    minHeight: "48px",
                    borderRadius: "999px",
                    border: "1px solid var(--verbal-line)",
                    color: "var(--verbal)",
                    fontSize: "14px",
                    fontWeight: 700,
                  }}
                >
                  לשיעור כתיבה מומלץ ←
                </Link>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Study Hall Routing CTA */}
      {recommendedLesson && (
        <section
          aria-label="המלצה"
          style={{
            background: "linear-gradient(120deg, var(--brand-blue) 0%, var(--brand-blue-deep) 100%)",
            color: "var(--on-accent)",
            boxShadow: "0 18px 40px -20px rgba(36, 87, 243, 0.75)",
            borderRadius: "1.25rem",
            padding: "20px 24px",
            display: "flex",
            alignItems: "center",
            gap: "20px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: "240px" }}>
            <div style={{ fontSize: "13px", fontWeight: 600, opacity: 0.75 }}>
              הדליפה מס׳ 1 בסימולציה הזו
            </div>
            <div style={{ fontSize: "19px", fontWeight: 700, marginTop: "2px" }}>
              {recommendedLesson.titleHe}
            </div>
          </div>
          <Link
            href={`/study-hall/${recommendedLesson.id}`}
            style={{
              display: "flex",
              alignItems: "center",
              minHeight: "52px",
              padding: "0 24px",
              borderRadius: "999px",
              background: "var(--on-accent)",
              color: "var(--brand-blue-deep)",
              fontSize: "16px",
              fontWeight: 700,
            }}
          >
            לשיעור של 5 דק׳ ←
          </Link>
        </section>
      )}
    </main>
  );
}
