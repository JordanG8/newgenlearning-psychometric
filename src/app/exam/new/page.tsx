import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { TopBar } from "@/components/TopBar";
import { getUserAnalytics } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { questions } from "@/lib/db/schema";
import { ConfiguratorClient } from "./configurator-client";

async function ConfiguratorBody() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }

  const db = getDb();
  const [bankRow] = await db
    .select({
      verified: sql<number>`count(*) filter (where ${questions.qaVerified} = true)::int`,
      exams: sql<number>`count(distinct ${questions.examId})::int`,
    })
    .from(questions);

  const analytics = await getUserAnalytics(user.id);
  const topLeakTitle = analytics.leaks[0]?.titleHe ?? null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--ink)" }}>
      <TopBar active="exam" user={{ name: user.name, email: user.email }} />
      <ConfiguratorClient
        verifiedCount={bankRow?.verified ?? 0}
        examCount={bankRow?.exams ?? 0}
        topLeakTitle={topLeakTitle}
      />
    </div>
  );
}

export default function NewExamPage() {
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
          טוען הגדרות סימולציה…
        </div>
      }
    >
      <ConfiguratorBody />
    </Suspense>
  );
}
