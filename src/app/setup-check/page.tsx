import { connection } from "next/server";
import { headers } from "next/headers";
import { checkAiGateway } from "@/lib/ai-gateway-check";
import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { niteExams, questions } from "@/lib/db/schema";
import { getNeonAuth } from "@/lib/neon-auth";
import { SignInCheck } from "./sign-in-check";

async function SetupStatus() {
  await connection();

  let dbConnected = false;
  let examCount = 0;
  let totalQuestions = 0;
  let verifiedQuestions = 0;

  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      dbConnected = true;
      const [eRow] = await db.select({ count: sql<number>`count(*)::int` }).from(niteExams);
      const [qRow] = await db
        .select({
          total: sql<number>`count(*)::int`,
          verified: sql<number>`count(*) filter (where ${questions.qaVerified} = true)::int`,
        })
        .from(questions);
      examCount = eRow?.count ?? 0;
      totalQuestions = qRow?.total ?? 0;
      verifiedQuestions = qRow?.verified ?? 0;
    } catch {
      dbConnected = false;
    }
  }

  const auth = getNeonAuth();
  const session = auth ? await auth.getSession() : null;
  const user = session?.data?.user ?? null;
  // Live model call, only for signed-in users (it spends gateway credits)
  const ai = user
    ? await checkAiGateway((await headers()).get("x-vercel-oidc-token"))
    : null;

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <section
        style={{
          padding: "1.125rem",
          borderRadius: "4px",
          background: "var(--surface)",
          border: "1px solid var(--line)",
          display: "grid",
          gap: "0.5rem",
        }}
      >
        <h2 style={{ fontSize: "1.0625rem" }}>סטטוס תשתית</h2>
        <p>מסד נתונים (Neon): {dbConnected ? "מחובר" : "לא מחובר"}</p>
        <p>
          שאלות מאל״ו מאומתות (Pilot 1): {verifiedQuestions} / {totalQuestions} ({examCount} בחינות)
        </p>
        <p>Neon Auth: {auth ? "מוגדר" : "ממתין ל-NEON_AUTH_BASE_URL"}</p>
        <p>
          AI Gateway:{" "}
          {!ai
            ? "התחברו כדי לבדוק"
            : ai.ok
              ? `מחובר · ${ai.model} · ${ai.latencyMs}ms`
              : `לא עובד · ${ai.model}`}
        </p>
        {ai && !ai.ok && ai.error && (
          <p dir="ltr" style={{ fontSize: "13px", color: "var(--wrong)", textAlign: "left" }}>
            {ai.error}
          </p>
        )}
      </section>

      <SignInCheck
        authConfigured={Boolean(auth)}
        user={
          user
            ? {
                email: user.email ?? "",
                name: user.name ?? "",
                emailVerified: Boolean(user.emailVerified),
              }
            : null
        }
      />
    </div>
  );
}

export default function SetupCheckPage() {
  return (
    <main
      lang="he"
      dir="rtl"
      style={{
        padding: "2rem 1.5rem",
        maxWidth: "34rem",
        margin: "auto",
        display: "grid",
        gap: "1.5rem",
      }}
    >
      <header>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>
          NewGenLearning · בדיקת תשתית ואימות
        </h1>
        <p style={{ color: "var(--dim)" }}>
          אימות חיבור ל-Neon Postgres, שאלות Pilot 1, וכניסה דרך Google או אימייל וסיסמה.
        </p>
      </header>

      <Suspense fallback={<p>בודק חיבור…</p>}>
        <SetupStatus />
      </Suspense>
    </main>
  );
}
