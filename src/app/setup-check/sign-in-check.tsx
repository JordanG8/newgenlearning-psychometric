"use client";

import { createAuthClient } from "@neon/auth/next";
import { useState, type FormEvent } from "react";

const auth = createAuthClient();

type AuthMode = "sign-in" | "sign-up" | "forgot";

interface SignedInUser {
  email: string;
  name: string;
  emailVerified: boolean;
}

export function SignInCheck({
  authConfigured,
  user,
}: {
  authConfigured: boolean;
  user: SignedInUser | null;
}) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה. נסו שוב.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      if (mode === "sign-in") {
        const res = await auth.signIn.email({
          email,
          password,
          callbackURL: "/setup-check",
        });
        if (res.error) throw new Error(res.error.message || "שגיאה בכניסה");
        window.location.reload();
        return;
      }

      if (mode === "sign-up") {
        const res = await auth.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
          callbackURL: "/setup-check",
        });
        if (res.error) throw new Error(res.error.message || "שגיאה בהרשמה");
        setStatus("החשבון נוצר. אם נדרש אימות מייל, בדקו את תיבת הדואר.");
        window.location.reload();
        return;
      }

      const res = await auth.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/setup-check`,
      });
      if (res.error) throw new Error(res.error.message || "שגיאה בשליחת קישור איפוס");
      setStatus("נשלח קישור לאיפוס סיסמה לכתובת הדוא״ל שהוזנה.");
    });
  }

  if (!authConfigured) {
    return (
      <section
        style={{
          padding: "1.125rem",
          borderRadius: "1rem",
          background: "var(--surface)",
          border: "1px solid var(--line)",
        }}
      >
        <p style={{ color: "var(--dim)" }}>
          Neon Auth טרם הוגדר בסביבה זו (חסרים NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET).
        </p>
      </section>
    );
  }

  if (user) {
    return (
      <section
        style={{
          padding: "1.125rem",
          borderRadius: "1rem",
          background: "var(--surface)",
          border: "1px solid var(--line)",
          display: "grid",
          gap: "0.75rem",
        }}
      >
        <h2 style={{ fontSize: "1.0625rem" }}>מחובר כעת</h2>
        <p>
          דוא״ל: <bdi dir="ltr">{user.email}</bdi> ({user.emailVerified ? "מאומת" : "ממתין לאימות"})
        </p>
        {user.name ? <p>שם: {user.name}</p> : null}
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const res = await auth.signOut();
              if (res.error) throw new Error(res.error.message || "שגיאה ביציאה");
              window.location.reload();
            })
          }
          style={{
            minHeight: "2.75rem",
            borderRadius: "0.75rem",
            border: "1px solid var(--line)",
            background: "transparent",
          }}
        >
          יציאה מהחשבון
        </button>
      </section>
    );
  }

  return (
    <section
      style={{
        padding: "1.125rem",
        borderRadius: "1rem",
        background: "var(--surface)",
        border: "1px solid var(--line)",
        display: "grid",
        gap: "1rem",
      }}
    >
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const res = await auth.signIn.social({
              provider: "google",
              callbackURL: `${window.location.origin}/setup-check`,
            });
            if (res.error) throw new Error(res.error.message || "שגיאה בהתחברות עם Google");
          })
        }
        style={{
          minHeight: "3rem",
          borderRadius: "0.875rem",
          border: 0,
          background: "var(--accent-fill)",
          color: "var(--on-accent)",
          fontWeight: 700,
        }}
      >
        המשך עם Google
      </button>

      <div style={{ display: "flex", gap: "0.5rem", fontSize: "0.875rem" }}>
        <button
          type="button"
          onClick={() => setMode("sign-in")}
          style={{
            flex: 1,
            padding: "0.5rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--line)",
            background: mode === "sign-in" ? "var(--line)" : "transparent",
          }}
        >
          כניסה
        </button>
        <button
          type="button"
          onClick={() => setMode("sign-up")}
          style={{
            flex: 1,
            padding: "0.5rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--line)",
            background: mode === "sign-up" ? "var(--line)" : "transparent",
          }}
        >
          הרשמה
        </button>
        <button
          type="button"
          onClick={() => setMode("forgot")}
          style={{
            flex: 1,
            padding: "0.5rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--line)",
            background: mode === "forgot" ? "var(--line)" : "transparent",
          }}
        >
          שכחתי סיסמה
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.75rem" }}>
        {mode === "sign-up" && (
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.875rem" }}>
            שם מלא
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{
                minHeight: "2.75rem",
                paddingInline: "0.75rem",
                borderRadius: "0.75rem",
                border: "1px solid var(--line)",
                background: "var(--background)",
              }}
            />
          </label>
        )}

        <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.875rem" }}>
          דוא״ל
          <input
            type="email"
            dir="ltr"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              minHeight: "2.75rem",
              paddingInline: "0.75rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--line)",
              background: "var(--background)",
            }}
          />
        </label>

        {mode !== "forgot" && (
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.875rem" }}>
            סיסמה
            <input
              type="password"
              dir="ltr"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                minHeight: "2.75rem",
                paddingInline: "0.75rem",
                borderRadius: "0.75rem",
                border: "1px solid var(--line)",
                background: "var(--background)",
              }}
            />
          </label>
        )}

        <button
          type="submit"
          disabled={busy}
          style={{
            minHeight: "3rem",
            borderRadius: "0.875rem",
            border: "1px solid var(--line)",
            background: "transparent",
            fontWeight: 700,
          }}
        >
          {mode === "sign-in"
            ? "כניסה עם סיסמה"
            : mode === "sign-up"
              ? "יצירת חשבון"
              : "שליחת קישור לאיפוס"}
        </button>
      </form>

      {status ? <p style={{ color: "var(--correct)" }}>{status}</p> : null}
      {error ? <p style={{ color: "var(--wrong)" }}>{error}</p> : null}
    </section>
  );
}
