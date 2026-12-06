"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const auth = createAuthClient();

type Mode = "in" | "up" | "reset";

export function SignInClient({ authConfigured }: { authConfigured: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      await action();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "הפעולה נכשלה. נסו שוב.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      if (mode === "in") {
        const res = await auth.signIn.email({
          email,
          password,
          callbackURL: "/",
        });
        if (res.error) throw new Error(res.error.message || "פרטי הכניסה שגויים.");
        router.push("/");
        router.refresh();
        return;
      }

      if (mode === "up") {
        if (password !== confirmPassword) {
          throw new Error("הסיסמאות אינן תואמות.");
        }
        const res = await auth.signUp.email({
          email,
          password,
          name: name.trim() || email.split("@")[0],
          callbackURL: "/",
        });
        if (res.error) throw new Error(res.error.message || "שגיאה ביצירת החשבון.");
        setStatusMsg(
          `שלחנו קישור אימות ל-${email} (או שהחשבון נפתח). לאחר האימות, ניתן להתחבר גם דרך Google עם אותו אימייל והחשבונות יתאחדו אוטומטית.`,
        );
        return;
      }

      const res = await auth.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/sign-in`,
      });
      if (res.error) throw new Error(res.error.message || "שגיאה בשליחת קישור איפוס.");
      setStatusMsg(`שלחנו קישור לאיפוס סיסמה אל ${email}.`);
    });
  }

  const modes: Array<{ id: Mode; label: string }> = [
    { id: "in", label: "כניסה" },
    { id: "up", label: "הרשמה" },
    { id: "reset", label: "שכחתי סיסמה" },
  ];

  const submitLabel =
    mode === "in"
      ? "כניסה עם אימייל"
      : mode === "up"
        ? "יצירת חשבון"
        : "שליחת קישור איפוס";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--background)",
        color: "var(--ink)",
        display: "flex",
        justifyContent: "center",
        padding: "72px 20px",
      }}
    >
      <main
        style={{
          width: "100%",
          maxWidth: "30rem",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "12px" }}>
          <Link
            href="/"
            aria-label="NewGenLearning · דף הבית"
            style={{
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "14px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-stacked-dark.svg"
              width={200}
              height={181}
              alt="NewGenLearning"
              style={{ display: "block" }}
            />
            <span
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "var(--accent-soft)",
                background: "var(--accent-wash)",
                border: "1px solid var(--accent-line)",
                padding: "3px 10px",
                borderRadius: "999px",
              }}
            >
              פסיכומטרי
            </span>
          </Link>
          <h1
            style={{
              margin: "14px 0 0",
              fontSize: "22px",
              fontWeight: 600,
              color: "var(--soft)",
            }}
          >
            אימון שקוף, מדויק ובקצב זרימה
          </h1>
        </div>

        {!authConfigured ? (
          <div
            style={{
              border: "1px solid var(--line)",
              background: "var(--surface)",
              borderRadius: "1rem",
              padding: "16px",
              color: "var(--dim)",
              textAlign: "center",
            }}
          >
            שירות האימות אינו מוגדר בסביבה זו. בדקו את{" "}
            <Link href="/setup-check" style={{ color: "var(--accent-soft)" }}>
              דף בדיקת החיבור
            </Link>
            .
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const res = await auth.signIn.social({
                    provider: "google",
                    callbackURL: `${window.location.origin}/`,
                  });
                  if (res.error)
                    throw new Error(res.error.message || "שגיאה בכניסה עם Google.");
                })
              }
              style={{
                height: "56px",
                borderRadius: "999px",
                border: 0,
                background: "var(--accent-fill)",
                color: "var(--on-accent)",
                fontSize: "17px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "12px",
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <path d="M20 12a8 8 0 1 1-2.4-5.7" />
                <path d="M20 12h-7" />
              </svg>
              המשך עם Google
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                fontSize: "13px",
                color: "var(--dim)",
              }}
            >
              <span style={{ flex: 1, height: "1px", background: "var(--line)" }} />
              או עם אימייל
              <span style={{ flex: 1, height: "1px", background: "var(--line)" }} />
            </div>

            <div
              role="tablist"
              aria-label="מצב חשבון"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                border: "1px solid var(--line)",
                borderRadius: "999px",
                padding: "4px",
                gap: "4px",
              }}
            >
              {modes.map((m) => {
                const on = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => {
                      setMode(m.id);
                      setErrorMsg("");
                      setStatusMsg("");
                    }}
                    style={{
                      minHeight: "44px",
                      borderRadius: "999px",
                      border: `1px solid ${on ? "var(--line)" : "transparent"}`,
                      background: on ? "var(--surface)" : "transparent",
                      color: on ? "var(--ink)" : "var(--dim)",
                      fontSize: "15px",
                      fontWeight: 600,
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleSubmit}
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              {mode === "up" && (
                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    fontSize: "14px",
                    color: "var(--soft)",
                  }}
                >
                  שם מלא
                  <input
                    type="text"
                    placeholder="ירדן גורן"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={{
                      height: "56px",
                      borderRadius: "1rem",
                      border: "1px solid var(--line)",
                      background: "var(--surface)",
                      color: "var(--ink)",
                      fontSize: "16px",
                      padding: "0 16px",
                    }}
                  />
                </label>
              )}

              <label
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  fontSize: "14px",
                  color: "var(--soft)",
                }}
              >
                אימייל
                <input
                  type="email"
                  dir="ltr"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    height: "56px",
                    borderRadius: "1rem",
                    border: "1px solid var(--line)",
                    background: "var(--surface)",
                    color: "var(--ink)",
                    fontSize: "16px",
                    padding: "0 16px",
                    textAlign: "right",
                  }}
                />
              </label>

              {mode !== "reset" && (
                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    fontSize: "14px",
                    color: "var(--soft)",
                  }}
                >
                  סיסמה
                  <input
                    type="password"
                    dir="ltr"
                    required
                    minLength={8}
                    placeholder="לפחות 8 תווים"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{
                      height: "56px",
                      borderRadius: "1rem",
                      border: "1px solid var(--line)",
                      background: "var(--surface)",
                      color: "var(--ink)",
                      fontSize: "16px",
                      padding: "0 16px",
                      textAlign: "right",
                    }}
                  />
                </label>
              )}

              {mode === "up" && (
                <label
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    fontSize: "14px",
                    color: "var(--soft)",
                  }}
                >
                  אימות סיסמה
                  <input
                    type="password"
                    dir="ltr"
                    required
                    minLength={8}
                    placeholder="הקלדה חוזרת"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{
                      height: "56px",
                      borderRadius: "1rem",
                      border: "1px solid var(--line)",
                      background: "var(--surface)",
                      color: "var(--ink)",
                      fontSize: "16px",
                      padding: "0 16px",
                      textAlign: "right",
                    }}
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                style={{
                  height: "56px",
                  borderRadius: "999px",
                  border: "1px solid var(--ink)",
                  background: "transparent",
                  color: "var(--ink)",
                  fontSize: "16px",
                  fontWeight: 700,
                }}
              >
                {busy ? "מעבד…" : submitLabel}
              </button>
            </form>

            {statusMsg && (
              <div
                role="status"
                style={{
                  border: "1px solid var(--correct-line)",
                  background: "var(--correct-wash)",
                  borderRadius: "1rem",
                  padding: "14px 16px",
                  display: "flex",
                  gap: "12px",
                }}
              >
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--correct)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  style={{ flex: "none", marginTop: "2px" }}
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 7l9 6 9-6" />
                </svg>
                <div style={{ fontSize: "14px", color: "var(--soft)", lineHeight: 1.55 }}>
                  {statusMsg}
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                style={{
                  border: "1px solid var(--wrong-line)",
                  background: "var(--wrong-wash)",
                  borderRadius: "1rem",
                  padding: "14px 16px",
                  fontSize: "14px",
                  color: "var(--wrong)",
                }}
              >
                {errorMsg}
              </div>
            )}
          </>
        )}

        <p
          style={{
            textAlign: "center",
            fontSize: "13px",
            color: "var(--dim)",
            margin: "10px 0 0",
            lineHeight: 1.6,
          }}
        >
          קוד פתוח · ללא פרסומות · איחוד אוטומטי לבעלי אימייל מאומת זהה
          <br />
          <a href="https://ozar-sigma.vercel.app" target="_blank" rel="noreferrer">
            אוצר
          </a>{" "}
          ·{" "}
          <a href="https://maarich.vercel.app" target="_blank" rel="noreferrer">
            מעריך
          </a>
        </p>
      </main>
    </div>
  );
}
