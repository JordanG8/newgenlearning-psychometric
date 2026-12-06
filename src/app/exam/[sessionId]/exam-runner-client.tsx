"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NiteDiagram, Rich } from "@/components/Tex";
import { BrandLoader } from "@/components/BrandLoader";

interface ClusterData {
  id: string;
  clusterType: string;
  titleHe: string;
  bodyHe: string;
  assetUrl: string | null;
}

interface ExamItem {
  answerId: number;
  questionId: string;
  sectionIndex: number;
  orderInSection: number;
  domain: "verbal" | "quantitative";
  subtopic: string;
  subtopicHe: string;
  targetPaceSec: number;
  difficultyTier: string;
  stemHe: string;
  options: [string, string, string, string] | null;
  assetUrl: string | null;
  cluster: ClusterData | null;
  selectedOption: number | null;
}

interface SectionDef {
  sectionIndex: number;
  domain: "verbal" | "quantitative" | "essay";
  titleHe: string;
  minutes: number;
  questionIds: string[];
}

interface ExamLoadResponse {
  session: {
    id: string;
    status: string;
    minutes: number;
    essayMode: "short" | "full";
    essayMinutes: number;
    sectionDefinitions: SectionDef[];
  };
  essayPrompt: {
    questionId: string;
    stemHe: string;
  } | null;
  items: ExamItem[];
}

export function ExamRunnerClient({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [data, setData] = useState<ExamLoadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sectionPos, setSectionPos] = useState(0);
  const [questionPos, setQuestionPos] = useState(0);

  // Answers & telemetry per questionId
  const [picks, setPicks] = useState<Record<string, number | null>>({});
  const [changes, setChanges] = useState<Record<string, number>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [timeMs, setTimeMs] = useState<Record<string, number>>({});
  const [lastTwoFlag, setLastTwoFlag] = useState<Record<string, boolean>>({});

  // Essay state
  const [essayText, setEssayText] = useState("");
  const [essayFullMode, setEssayFullMode] = useState(false);
  const [essayTimeMs, setEssayTimeMs] = useState(0);

  // Mobile cluster drawer
  const [mobileClusterOpen, setMobileClusterOpen] = useState(true);

  // Timer per current section
  const [secondsLeft, setSecondsLeft] = useState(1200);
  const [submitting, setSubmitting] = useState(false);

  const lastTickRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/sessions/${sessionId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("לא ניתן לטעון את הבחינה.");
        return (await res.json()) as ExamLoadResponse;
      })
      .then((payload) => {
        if (!active) return;
        if (payload.session.status === "completed") {
          router.replace(`/review/${sessionId}`);
          return;
        }
        setData(payload);
        setEssayFullMode(payload.session.essayMode === "full");
        const firstSec = payload.session.sectionDefinitions[0];
        if (firstSec) {
          setSecondsLeft(firstSec.minutes * 60);
        }
        lastTickRef.current = Date.now();
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "שגיאה בטעינה.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, sessionId]);

  const sections = useMemo(() => data?.session.sectionDefinitions ?? [], [data]);
  const activeSection = sections[sectionPos] ?? null;

  const sectionItems = useMemo(() => {
    if (!data || !activeSection || activeSection.domain === "essay") return [];
    return data.items.filter((it) => it.sectionIndex === activeSection.sectionIndex);
  }, [activeSection, data]);

  const activeItem = sectionItems[questionPos] ?? null;

  const flushActiveElapsed = useCallback(() => {
    const now = Date.now();
    const delta = Math.max(0, Math.min(300_000, now - lastTickRef.current));
    lastTickRef.current = now;
    if (!activeSection) return;
    if (activeSection.domain === "essay") {
      setEssayTimeMs((prev) => prev + delta);
    } else if (activeItem) {
      setTimeMs((prev) => ({
        ...prev,
        [activeItem.questionId]: (prev[activeItem.questionId] ?? 0) + delta,
      }));
    }
  }, [activeItem, activeSection]);

  const submitAll = useCallback(async () => {
    if (!data || submitting) return;
    flushActiveElapsed();
    setSubmitting(true);
    try {
      const answers = data.items.map((it) => ({
        questionId: it.questionId,
        selectedOption: picks[it.questionId] ?? null,
        timeSpentMs: timeMs[it.questionId] ?? 0,
        answerChanges: changes[it.questionId] ?? 0,
        flagged: Boolean(flags[it.questionId]),
        isLastTwoMinutes: Boolean(lastTwoFlag[it.questionId]),
      }));

      const essayPayload =
        data.essayPrompt && essayText.trim().length > 0
          ? {
              promptQuestionId: data.essayPrompt.questionId,
              essayText,
              timeSpentMs: essayTimeMs,
              mode: essayFullMode ? "full" : "short",
            }
          : null;

      const res = await fetch(`/api/sessions/${sessionId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, essay: essayPayload }),
      });

      if (!res.ok) {
        const body = (await res.json()) as { error?: string };
        throw new Error(body.error || "שגיאה בהגשת הבחינה.");
      }

      router.push(`/review/${sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה בהגשה.");
      setSubmitting(false);
    }
  }, [
    changes,
    data,
    essayFullMode,
    essayText,
    essayTimeMs,
    flags,
    flushActiveElapsed,
    lastTwoFlag,
    picks,
    router,
    sessionId,
    submitting,
    timeMs,
  ]);

  const advanceSectionOrSubmit = useCallback(() => {
    flushActiveElapsed();
    if (sectionPos + 1 < sections.length) {
      const nextSec = sections[sectionPos + 1];
      setSectionPos((s) => s + 1);
      setQuestionPos(0);
      setSecondsLeft((nextSec?.minutes ?? 20) * 60);
      lastTickRef.current = Date.now();
    } else {
      void submitAll();
    }
  }, [flushActiveElapsed, sectionPos, sections, submitAll]);

  // Countdown tick
  useEffect(() => {
    if (loading || !activeSection || submitting) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          advanceSectionOrSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeSection, advanceSectionOrSubmit, loading, submitting]);

  const selectOption = useCallback(
    (optNum: number) => {
      if (!activeItem) return;
      const qid = activeItem.questionId;
      const prevPick = picks[qid] ?? null;
      if (prevPick !== null && prevPick !== optNum) {
        setChanges((c) => ({ ...c, [qid]: (c[qid] ?? 0) + 1 }));
      }
      setPicks((p) => ({ ...p, [qid]: optNum }));
      if (secondsLeft <= 120) {
        setLastTwoFlag((f) => ({ ...f, [qid]: true }));
      }
    },
    [activeItem, picks, secondsLeft],
  );

  const toggleFlag = useCallback(() => {
    if (!activeItem) return;
    const qid = activeItem.questionId;
    setFlags((f) => ({ ...f, [qid]: !f[qid] }));
  }, [activeItem]);

  const goToQuestion = useCallback(
    (idx: number) => {
      flushActiveElapsed();
      setQuestionPos(Math.max(0, Math.min(sectionItems.length - 1, idx)));
    },
    [flushActiveElapsed, sectionItems.length],
  );

  // Keyboard shortcuts (1-4, F, Arrows) for MC sections
  useEffect(() => {
    if (!activeSection || activeSection.domain === "essay") return;
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key >= "1" && e.key <= "4") {
        selectOption(Number(e.key));
      } else if (e.key === "f" || e.key === "F") {
        toggleFlag();
      } else if (e.key === "ArrowLeft" && questionPos + 1 < sectionItems.length) {
        goToQuestion(questionPos + 1);
      } else if (e.key === "ArrowRight" && questionPos > 0) {
        goToQuestion(questionPos - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeSection,
    goToQuestion,
    questionPos,
    sectionItems.length,
    selectOption,
    toggleFlag,
  ]);

  if (loading) {
    return (
      <BrandLoader fullscreen label="טוען את הבחינה…" />
    );
  }

  if (error || !data || !activeSection) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px" }}>
        <div style={{ textAlign: "center", display: "grid", gap: "12px" }}>
          <p style={{ color: "var(--wrong)" }}>{error || "שגיאה בטעינת הבחינה."}</p>
          <button
            type="button"
            onClick={() => router.push("/exam/new")}
            style={{
              padding: "10px 20px",
              borderRadius: "999px",
              border: "1px solid var(--line)",
              background: "var(--surface)",
            }}
          >
            חזרה להגדרות סימולציה
          </button>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  // ESSAY VIEW (ExamEssay.dc.html)
  if (activeSection.domain === "essay" && data.essayPrompt) {
    const minLines = essayFullMode ? 25 : 12;
    const maxLines = essayFullMode ? 35 : 18;
    const lines = essayText
      .split("\n")
      .filter((p) => p.trim())
      .reduce((n, p) => n + Math.ceil(p.length / 62), 0);
    const words = essayText.trim() ? essayText.trim().split(/\s+/).length : 0;
    const scale = maxLines + 6;
    const lineColor =
      lines < minLines
        ? "var(--partial)"
        : lines > maxLines
          ? "var(--wrong)"
          : "var(--correct)";

    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--background)",
          color: "var(--ink)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header style={{ borderBottom: "1px solid var(--line)" }}>
          <div
            style={{
              maxWidth: "68rem",
              margin: "0 auto",
              padding: "12px 24px",
              display: "flex",
              alignItems: "center",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                פרק {sectionPos + 1} מתוך {sections.length} · חשיבה מילולית
              </span>
              <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--verbal)" }}>
                מטלת כתיבה
              </span>
            </div>

            <div
              style={{
                display: "flex",
                border: "1px solid var(--line)",
                borderRadius: "999px",
                padding: "3px",
                gap: "3px",
                marginInlineStart: "auto",
              }}
            >
              {[
                { full: false, label: "מקוצר · 12–18" },
                { full: true, label: "מלא · 25–35" },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => setEssayFullMode(m.full)}
                  style={{
                    minHeight: "36px",
                    borderRadius: "999px",
                    border: 0,
                    background: essayFullMode === m.full ? "var(--verbal)" : "transparent",
                    color: essayFullMode === m.full ? "var(--background)" : "var(--dim)",
                    fontSize: "13px",
                    fontWeight: 600,
                    padding: "0 14px",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                border: "1px solid var(--line)",
                borderRadius: "999px",
                padding: "6px 14px",
              }}
            >
              <span style={{ fontSize: "20px", fontWeight: 700 }}>
                {mm}:{ss}
              </span>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={advanceSectionOrSubmit}
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "var(--on-accent)",
                background: "var(--accent-fill)",
                border: 0,
                borderRadius: "999px",
                padding: "10px 18px",
              }}
            >
              {sectionPos + 1 < sections.length
                ? "סיום כתיבה ומעבר לפרק הבא ←"
                : submitting
                  ? "בודק חיבור…"
                  : "הגשה ←"}
            </button>
          </div>
        </header>

        <main
          style={{
            flex: 1,
            maxWidth: "68rem",
            width: "100%",
            margin: "0 auto",
            padding: "28px 24px",
            display: "flex",
            flexWrap: "wrap",
            gap: "24px",
          }}
        >
          <aside
            style={{
              flex: "1 1 300px",
              maxWidth: "24rem",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div
              style={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "22px",
              }}
            >
              <div style={{ fontSize: "12px", color: "var(--dim)", marginBottom: "8px" }}>
                הנושא (שאלת אמת ממאל״ו)
              </div>
              <p
                style={{
                  fontSize: "17px",
                  lineHeight: 1.7,
                  fontWeight: 500,
                  whiteSpace: "pre-line",
                }}
              >
                {data.essayPrompt.stemHe}
              </p>
            </div>
            <div
              style={{
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "18px 22px",
                fontSize: "14px",
                lineHeight: 1.7,
                color: "var(--soft)",
              }}
            >
              <div style={{ fontSize: "12px", color: "var(--dim)", marginBottom: "6px" }}>
                מה הבודק מחפש
              </div>
              עמדה ברורה בפתיחה · שני נימוקים · טיעון נגדי והפרכתו · משלב עיוני ולכידות
            </div>
          </aside>

          <section
            style={{
              flex: "999 1 420px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <label htmlFor="essay-input" style={{ fontSize: "13px", color: "var(--dim)" }}>
              החיבור שלך
            </label>
            <textarea
              id="essay-input"
              value={essayText}
              onChange={(e) => setEssayText(e.target.value)}
              placeholder="כתבו כאן את החיבור בעברית במשלב עיוני…"
              style={{
                flex: 1,
                minHeight: "440px",
                resize: "vertical",
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                color: "var(--ink)",
                fontSize: "17px",
                lineHeight: 2,
                padding: "22px 24px",
                backgroundImage:
                  "repeating-linear-gradient(transparent 0 33px, var(--line-faint) 33px 34px)",
                backgroundPosition: "0 22px",
              }}
            />

            <div
              style={{
                border: "1px solid var(--line)",
                borderRadius: "1rem",
                padding: "14px 18px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  fontSize: "13px",
                  marginBottom: "8px",
                }}
              >
                <span style={{ color: "var(--soft)", fontWeight: 600 }}>
                  כ-<b style={{ fontSize: "18px", color: lineColor }}>{lines}</b> שורות בטופס מאל״ו
                </span>
                <span style={{ color: "var(--dim)" }}>
                  יעד {minLines}–{maxLines} שורות · {words} מילים
                </span>
              </div>
              <div
                role="img"
                aria-label={`${lines} שורות מתוך יעד ${minLines} עד ${maxLines}`}
                style={{
                  position: "relative",
                  height: "8px",
                  borderRadius: "999px",
                  background: "var(--line)",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: `${(minLines / scale) * 100}%`,
                    width: `${((maxLines - minLines) / scale) * 100}%`,
                    background: "var(--correct-band)",
                    borderRadius: "999px",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: 0,
                    width: `${Math.min((lines / scale) * 100, 100)}%`,
                    background: lineColor,
                    borderRadius: "999px",
                    transition: "width 180ms var(--ease)",
                  }}
                />
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // MULTIPLE-CHOICE EXAM RUNNER (ExamRunner.dc.html + ExamMobile.dc.html)
  const isQuant = activeSection.domain === "quantitative";
  const accent = isQuant ? "var(--quant)" : "var(--verbal)";
  const accentWash = isQuant ? "var(--quant-wash)" : "var(--verbal-wash)";
  const accentDeep = isQuant ? "var(--quant-deep)" : "var(--verbal-line)";
  const accentSoft = isQuant ? "var(--quant-soft)" : "var(--verbal)";
  const accentInk = isQuant ? "var(--background)" : "var(--background)";

  const hasCluster = Boolean(activeItem?.cluster);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--background)",
        color: "var(--ink)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header style={{ borderBottom: "1px solid var(--line)" }}>
        <div
          style={{
            maxWidth: "68rem",
            margin: "0 auto",
            padding: "12px 24px",
            display: "flex",
            alignItems: "center",
            gap: "20px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", minWidth: "140px" }}>
            <span style={{ fontSize: "12px", color: "var(--dim)" }}>
              פרק {sectionPos + 1} מתוך {sections.length} · {activeSection.titleHe}
            </span>
            <span style={{ fontSize: "15px", fontWeight: 700, color: accentSoft }}>
              שאלה {questionPos + 1} מתוך {sectionItems.length}
            </span>
          </div>

          <nav
            aria-label="שאלות בפרק"
            style={{ flex: 1, display: "flex", gap: "4px", flexWrap: "wrap", minWidth: 0 }}
          >
            {sectionItems.map((it, idx) => {
              const isCur = idx === questionPos;
              const isDone = (picks[it.questionId] ?? null) !== null;
              const isFlagged = Boolean(flags[it.questionId]);
              return (
                <button
                  key={it.questionId}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  aria-label={`שאלה ${idx + 1}`}
                  aria-current={isCur ? "step" : undefined}
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "8px",
                    border: `1px solid ${isCur ? accent : isDone ? accentDeep : "var(--line)"}`,
                    background: isCur ? accent : isDone ? accentWash : "transparent",
                    color: isCur ? accentInk : isDone ? accentSoft : "var(--dim)",
                    fontSize: "12px",
                    fontWeight: 700,
                    position: "relative",
                    padding: 0,
                  }}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span
                      style={{
                        position: "absolute",
                        top: "-3px",
                        left: "-3px",
                        width: "8px",
                        height: "8px",
                        borderRadius: "9px",
                        background: "var(--partial)",
                        border: "2px solid var(--background)",
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              border: "1px solid var(--line)",
              borderRadius: "999px",
              padding: "6px 14px",
            }}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke={secondsLeft <= 120 ? "var(--wrong)" : "var(--dim)"}
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2 2M9 2h6" />
            </svg>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 700,
                letterSpacing: "0.02em",
                color: secondsLeft <= 120 ? "var(--wrong)" : "var(--ink)",
              }}
            >
              {mm}:{ss}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={advanceSectionOrSubmit}
            style={{
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--soft)",
              background: "transparent",
              border: "1px solid var(--line)",
              borderRadius: "999px",
              padding: "10px 16px",
            }}
          >
            {submitting
              ? "מסכם ציון…"
              : sectionPos + 1 < sections.length
                ? "סיום פרק"
                : "סיום והגשה"}
          </button>
        </div>
      </header>

      {activeItem && (
        <main
          style={{
            flex: 1,
            maxWidth: hasCluster ? "68rem" : "48rem",
            width: "100%",
            margin: "0 auto",
            padding: "28px 24px",
            display: "flex",
            flexWrap: "wrap",
            gap: "24px",
            alignItems: "flex-start",
          }}
        >
          {activeItem.cluster && (
            <figure
              style={{
                flex: "1 1 400px",
                minWidth: 0,
                background: "var(--surface-alt)",
                border: "1px solid var(--line)",
                borderRadius: "1.25rem",
                padding: "20px",
              }}
            >
              <button
                type="button"
                onClick={() => setMobileClusterOpen((o) => !o)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "none",
                  border: 0,
                  padding: 0,
                  marginBottom: mobileClusterOpen ? "14px" : 0,
                }}
              >
                <span style={{ fontSize: "15px", fontWeight: 700, color: accentSoft }}>
                  {activeItem.cluster.titleHe}
                </span>
                <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                  {mobileClusterOpen ? "הסתרה" : "הצגה"}
                </span>
              </button>

              {mobileClusterOpen && (
                <div style={{ display: "grid", gap: "14px" }}>
                  {activeItem.cluster.bodyHe && (
                    <div
                      style={{
                        fontSize: "15.5px",
                        lineHeight: 1.75,
                        color: "var(--soft)",
                        whiteSpace: "pre-line",
                      }}
                    >
                      <Rich text={activeItem.cluster.bodyHe} />
                    </div>
                  )}
                  {activeItem.cluster.assetUrl && (
                    <NiteDiagram
                      src={activeItem.cluster.assetUrl}
                      alt={activeItem.cluster.titleHe}
                    />
                  )}
                </div>
              )}
            </figure>
          )}

          <section
            aria-label="שאלה"
            style={{
              flex: "1 1 420px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: accentSoft,
                  background: accentWash,
                  border: `1px solid ${accentDeep}`,
                  borderRadius: "999px",
                  padding: "3px 10px",
                }}
              >
                {activeItem.subtopicHe}
              </span>
              <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                קצב יעד {activeItem.targetPaceSec} שנ׳
              </span>
            </div>

            <div
              style={{
                fontSize: "20px",
                lineHeight: 1.65,
                fontWeight: 500,
                whiteSpace: "pre-line",
              }}
            >
              <Rich text={activeItem.stemHe} />
            </div>

            {activeItem.assetUrl && (
              <div style={{ maxWidth: "360px" }}>
                <NiteDiagram src={activeItem.assetUrl} alt={`תרשים לשאלה ${questionPos + 1}`} />
              </div>
            )}

            {activeItem.options && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    activeItem.options.some((o) => o.length > 26)
                      ? "1fr"
                      : "repeat(2, minmax(0, 1fr))",
                  gap: "10px",
                  marginTop: "6px",
                }}
              >
                {activeItem.options.map((optText, idx) => {
                  const num = idx + 1;
                  const on = picks[activeItem.questionId] === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      aria-pressed={on}
                      onClick={() => selectOption(num)}
                      style={{
                        minHeight: "68px",
                        borderRadius: "1rem",
                        border: `1px solid ${on ? accent : "var(--line)"}`,
                        background: on ? accentWash : "var(--surface)",
                        color: "var(--ink)",
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                        padding: "12px 18px",
                        textAlign: "right",
                        transition: "border-color 120ms var(--ease), background 120ms var(--ease)",
                      }}
                    >
                      <span
                        style={{
                          width: "30px",
                          height: "30px",
                          borderRadius: "9px",
                          border: `1px solid ${on ? accent : "var(--line)"}`,
                          background: on ? accent : "transparent",
                          color: on ? accentInk : "var(--dim)",
                          display: "grid",
                          placeItems: "center",
                          fontSize: "14px",
                          fontWeight: 700,
                          flex: "none",
                        }}
                      >
                        {num}
                      </span>
                      <span style={{ flex: 1, fontSize: "17px", lineHeight: 1.5 }}>
                        <Rich text={optText} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginTop: "12px",
                paddingTop: "14px",
                borderTop: "1px solid var(--line)",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                aria-pressed={Boolean(flags[activeItem.questionId])}
                onClick={toggleFlag}
                style={{
                  minHeight: "44px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  borderRadius: "999px",
                  border: `1px solid ${flags[activeItem.questionId] ? "var(--partial)" : "var(--line)"}`,
                  background: "transparent",
                  color: flags[activeItem.questionId] ? "var(--partial)" : "var(--soft)",
                  fontSize: "14px",
                  fontWeight: 600,
                  padding: "0 16px",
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
                  <path d="M5 21V4h11l-2 4 2 4H5" />
                </svg>
                {flags[activeItem.questionId] ? "מסומנת לחזרה" : "דגל לחזרה"}
              </button>

              <span style={{ fontSize: "12px", color: "var(--dim)", marginInlineStart: "auto" }}>
                מקשים 1–4 לבחירה · F לדגל
              </span>

              <button
                type="button"
                disabled={questionPos === 0}
                onClick={() => goToQuestion(questionPos - 1)}
                style={{
                  minHeight: "44px",
                  borderRadius: "999px",
                  border: "1px solid var(--line)",
                  background: "transparent",
                  color: questionPos === 0 ? "var(--faint)" : "var(--soft)",
                  fontSize: "14px",
                  fontWeight: 600,
                  padding: "0 16px",
                }}
              >
                → הקודמת
              </button>

              {questionPos + 1 < sectionItems.length ? (
                <button
                  type="button"
                  onClick={() => goToQuestion(questionPos + 1)}
                  style={{
                    minHeight: "44px",
                    borderRadius: "999px",
                    border: 0,
                    background: accent,
                    color: accentInk,
                    fontSize: "14px",
                    fontWeight: 700,
                    padding: "0 20px",
                  }}
                >
                  הבאה ←
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={advanceSectionOrSubmit}
                  style={{
                    minHeight: "44px",
                    borderRadius: "999px",
                    border: 0,
                    background: "var(--correct)",
                    color: "var(--background)",
                    fontSize: "14px",
                    fontWeight: 700,
                    padding: "0 20px",
                  }}
                >
                  {sectionPos + 1 < sections.length ? "לפרק הבא ←" : "סיום והגשת בחינה ←"}
                </button>
              )}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
