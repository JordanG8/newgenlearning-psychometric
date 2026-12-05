import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-session";
import { ExamRunnerClient } from "./exam-runner-client";

async function ExamBody({ params }: { params: Promise<{ sessionId: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }
  const { sessionId } = await params;
  return <ExamRunnerClient sessionId={sessionId} />;
}

export default function ExamPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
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
          טוען בחינה…
        </div>
      }
    >
      <ExamBody params={params} />
    </Suspense>
  );
}
