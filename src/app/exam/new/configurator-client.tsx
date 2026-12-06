"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubtopicSlug } from "@/lib/db/schema";

const VERBAL_TOPICS: Array<{ id: SubtopicSlug; label: string }> = [
  { id: "analogies", label: "אנלוגיות" },
  { id: "sentence_completion", label: "השלמת משפטים" },
  { id: "logic_inference", label: "הבנה והסקה" },
  { id: "reading_comprehension", label: "הבנת הנקרא" },
];

const QUANT_TOPICS: Array<{ id: SubtopicSlug; label: string }> = [
  { id: "algebra", label: "אלגברה" },
  { id: "geometry", label: "גאומטריה" },
  { id: "word_problems", label: "בעיות מילוליות" },
  { id: "chart_inference", label: "הסקה מתרשים" },
  { id: "arithmetic_properties", label: "תכונות מספרים" },
];

export function ConfiguratorClient({
  verifiedCount,
  examCount,
  topLeakTitle,
}: {
  verifiedCount: number;
  examCount: number;
  topLeakTitle: string | null;
}) {
  const router = useRouter();
  const [minutes, setMinutes] = useState(30);
  const [verbal, setVerbal] = useState(true);
  const [quant, setQuant] = useState(true);
  const [writing, setWriting] = useState(true);
  const [selectedVerbal, setSelectedVerbal] = useState<SubtopicSlug[]>(
    VERBAL_TOPICS.map((t) => t.id),
  );
  const [selectedQuant, setSelectedQuant] = useState<SubtopicSlug[]>(
    QUANT_TOPICS.map((t) => t.id),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const presets: Array<{ mins: number; label: string; sub: string }> = [
    { mins: 15, label: "15 דק׳", sub: "בזק" },
    { mins: 30, label: "30 דק׳", sub: "ממוקד" },
    { mins: 60, label: "60 דק׳", sub: "מורחב" },
    { mins: 150, label: "150 דק׳", sub: "מלא" },
  ];

  const essayMode = minutes >= 150 ? "full" : "short";
  const wMin = essayMode === "full" ? 30 : minutes >= 60 ? 15 : 10;
  const mcMinutes = Math.max(minutes - (writing ? wMin : 0), 0);
  const doms = (verbal ? 1 : 0) + (quant ? 1 : 0);
  const estQCount = doms ? Math.max(Math.round(mcMinutes / 1.15), 2) : 0;
  const cappedQCount =
    verifiedCount > 0 ? Math.min(estQCount, Math.max(2, verifiedCount - 1)) : estQCount;
  const sections =
    (verbal && minutes >= 100 && cappedQCount >= 24 ? 2 : verbal ? 1 : 0) +
    (quant && minutes >= 100 && cappedQCount >= 24 ? 2 : quant ? 1 : 0) +
    (writing ? 1 : 0);
  const pace = cappedQCount ? Math.round((mcMinutes * 60) / cappedQCount) : 0;

  const parts: string[] = [];
  if (verbal && doms > 0) parts.push(`מילולי ~${Math.ceil(cappedQCount / doms)}`);
  if (quant && doms > 0) parts.push(`כמותי ~${Math.floor(cappedQCount / doms)}`);
  if (writing) parts.push(`כתיבה ${wMin} דק׳`);
  if (topLeakTitle) parts.push(`דגש על ${topLeakTitle} (דליפה מס׳ 1)`);

  function toggleTopic(
    list: SubtopicSlug[],
    setter: (next: SubtopicSlug[]) => void,
    id: SubtopicSlug,
  ) {
    if (list.includes(id)) {
      if (list.length <= 1) return; // keep at least one topic selected
      setter(list.filter((x) => x !== id));
    } else {
      setter([...list, id]);
    }
  }

  async function startSimulation() {
    if (!verbal && !quant && !writing) {
      setError("יש להפעיל לפחות תחום אחד.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minutes,
          includeVerbal: verbal,
          includeQuant: quant,
          verbalSubtopics: verbal ? selectedVerbal : [],
          quantSubtopics: quant ? selectedQuant : [],
          includeEssay: writing,
          essayMode,
        }),
      });
      const data = (await res.json()) as { sessionId?: string; error?: string };
      if (!res.ok || !data.sessionId) {
        throw new Error(data.error || "לא ניתן ליצור סימולציה כרגע.");
      }
      router.push(`/exam/${data.sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה ביצירת סימולציה.");
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: "34rem", margin: "0 auto", padding: "40px 20px 72px" }}>
      <h1 style={{ fontSize: "28px", fontWeight: 700 }}>בניית סימולציה</h1>
      <p style={{ margin: "6px 0 22px", fontSize: "15px", color: "var(--dim)" }}>
        בחרו זמן ותחומים. השאר נבנה משאלות אמת של מאל״ו.
      </p>

      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--line)",
          borderRadius: "1.25rem",
          padding: "24px",
        }}
      >
        <h2 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 700, color: "var(--soft)" }}>
          זמן כולל
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "8px" }}>
          {presets.map((p) => {
            const on = minutes === p.mins;
            return (
              <button
                key={p.mins}
                type="button"
                aria-pressed={on}
                onClick={() => setMinutes(p.mins)}
                style={{
                  minHeight: "56px",
                  borderRadius: "1rem",
                  border: `1px solid ${on ? "var(--verbal)" : "var(--line)"}`,
                  background: on ? "var(--verbal)" : "transparent",
                  color: on ? "var(--background)" : "var(--soft)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "1px",
                }}
              >
                <span style={{ fontSize: "16px", fontWeight: 700 }}>{p.label}</span>
                <span style={{ fontSize: "12px", opacity: 0.8 }}>{p.sub}</span>
              </button>
            );
          })}
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            marginTop: "16px",
            fontSize: "14px",
            color: "var(--dim)",
          }}
        >
          מותאם
          <input
            type="range"
            min={10}
            max={150}
            step={5}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            style={{ flex: 1, accentColor: "var(--accent-fill)" }}
          />
          <span
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "var(--ink)",
              minWidth: "58px",
              textAlign: "left",
            }}
          >
            {minutes} דק׳
          </span>
        </label>

        <div style={{ height: "1px", background: "var(--line)", margin: "22px 0" }} />

        <h2 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: 700, color: "var(--soft)" }}>
          תחומים ונושאים
        </h2>

        {/* Verbal block */}
        <div
          style={{
            border: `1px solid ${verbal ? "var(--line)" : "var(--line-faint)"}`,
            borderRadius: "1rem",
            padding: "14px 16px",
            marginBottom: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 700 }}>
              <span style={{ width: "9px", height: "9px", borderRadius: "9px", background: "var(--verbal)" }} />
              מילולי
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={verbal}
              aria-label="מילולי"
              onClick={() => setVerbal((v) => !v)}
              style={{
                width: "48px",
                height: "28px",
                borderRadius: "999px",
                border: 0,
                background: verbal ? "var(--verbal)" : "var(--line)",
                position: "relative",
                padding: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: "3px",
                  right: verbal ? "23px" : "3px",
                  width: "22px",
                  height: "22px",
                  borderRadius: "99px",
                  background: "var(--background)",
                  transition: "right 150ms var(--ease)",
                }}
              />
            </button>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "6px",
              marginTop: "12px",
              opacity: verbal ? 1 : 0.35,
            }}
          >
            {VERBAL_TOPICS.map((t) => {
              const on = selectedVerbal.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!verbal}
                  onClick={() => toggleTopic(selectedVerbal, setSelectedVerbal, t.id)}
                  style={{
                    fontSize: "13px",
                    padding: "5px 11px",
                    borderRadius: "999px",
                    border: `1px solid ${on ? "var(--verbal-line)" : "var(--line)"}`,
                    background: on ? "var(--verbal-wash)" : "transparent",
                    color: on ? "var(--verbal)" : "var(--dim)",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quant block */}
        <div
          style={{
            border: `1px solid ${quant ? "var(--line)" : "var(--line-faint)"}`,
            borderRadius: "1rem",
            padding: "14px 16px",
            marginBottom: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 700 }}>
              <span style={{ width: "9px", height: "9px", borderRadius: "9px", background: "var(--quant)" }} />
              כמותי
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={quant}
              aria-label="כמותי"
              onClick={() => setQuant((q) => !q)}
              style={{
                width: "48px",
                height: "28px",
                borderRadius: "999px",
                border: 0,
                background: quant ? "var(--quant)" : "var(--line)",
                position: "relative",
                padding: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: "3px",
                  right: quant ? "23px" : "3px",
                  width: "22px",
                  height: "22px",
                  borderRadius: "99px",
                  background: "var(--background)",
                  transition: "right 150ms var(--ease)",
                }}
              />
            </button>
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "6px",
              marginTop: "12px",
              opacity: quant ? 1 : 0.35,
            }}
          >
            {QUANT_TOPICS.map((t) => {
              const on = selectedQuant.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!quant}
                  onClick={() => toggleTopic(selectedQuant, setSelectedQuant, t.id)}
                  style={{
                    fontSize: "13px",
                    padding: "5px 11px",
                    borderRadius: "999px",
                    border: `1px solid ${on ? "var(--quant-deep)" : "var(--line)"}`,
                    background: on ? "var(--quant-wash)" : "transparent",
                    color: on ? "var(--quant-soft)" : "var(--dim)",
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Writing block */}
        <div
          style={{
            border: `1px solid ${writing ? "var(--line)" : "var(--line-faint)"}`,
            borderRadius: "1rem",
            padding: "14px 16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "16px", fontWeight: 700 }}>
                {essayMode === "full" ? "מטלת כתיבה מלאה" : "מטלת כתיבה מקוצרת"}
              </span>
              <span style={{ fontSize: "13px", color: "var(--dim)" }}>
                {wMin} דק׳ · {essayMode === "full" ? "25–35 שורות" : "12–18 שורות"} · בדיקת AI
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={writing}
              aria-label="מטלת כתיבה"
              onClick={() => setWriting((w) => !w)}
              style={{
                width: "48px",
                height: "28px",
                borderRadius: "999px",
                border: 0,
                background: writing ? "var(--verbal)" : "var(--line)",
                position: "relative",
                padding: 0,
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: "3px",
                  right: writing ? "23px" : "3px",
                  width: "22px",
                  height: "22px",
                  borderRadius: "99px",
                  background: "var(--background)",
                  transition: "right 150ms var(--ease)",
                }}
              />
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: "18px",
            display: "flex",
            gap: "10px",
            alignItems: "flex-start",
            fontSize: "13px",
            lineHeight: 1.55,
            color: "var(--soft)",
            border: "1px dashed var(--line)",
            borderRadius: "1rem",
            padding: "12px 14px",
          }}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--correct)"
            strokeWidth="2"
            strokeLinecap="round"
            style={{ flex: "none", marginTop: "1px" }}
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
          <span>
            שאלות אמת ממאגר מאל״ו ({verifiedCount} שאלות מאומתות מ-{examCount} בחינות) · מקבצי קריאה
            ותרשים נשמרים כיחידה אחת
          </span>
        </div>
      </section>

      <section
        aria-label="תקציר"
        style={{
          marginTop: "16px",
          border: "1px solid var(--line)",
          borderRadius: "1.25rem",
          padding: "20px 24px",
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "12px",
        }}
      >
        <div>
          <div style={{ fontSize: "12px", color: "var(--dim)" }}>שאלות</div>
          <div style={{ fontSize: "30px", fontWeight: 700 }}>{cappedQCount}</div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--dim)" }}>פרקים</div>
          <div style={{ fontSize: "30px", fontWeight: 700 }}>{sections}</div>
        </div>
        <div>
          <div style={{ fontSize: "12px", color: "var(--dim)" }}>קצב יעד</div>
          <div style={{ fontSize: "30px", fontWeight: 700 }}>
            {pace}
            <span style={{ fontSize: "14px", color: "var(--dim)" }}> שנ׳/שאלה</span>
          </div>
        </div>
        <div
          style={{
            gridColumn: "1 / -1",
            fontSize: "13px",
            color: "var(--dim)",
            borderTop: "1px solid var(--line)",
            paddingTop: "12px",
          }}
        >
          {parts.join(" · ")}
        </div>
      </section>

      {error && (
        <p style={{ color: "var(--wrong)", fontSize: "14px", marginTop: "12px" }}>{error}</p>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={() => void startSimulation()}
        style={{
          marginTop: "20px",
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "60px",
          borderRadius: "999px",
          border: 0,
          background: "var(--accent-fill)",
          color: "var(--on-accent)",
          fontSize: "18px",
          fontWeight: 700,
        }}
      >
        {busy ? "מרכיב סימולציה…" : "התחלת בחינה ←"}
      </button>
    </main>
  );
}
