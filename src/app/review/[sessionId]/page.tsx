import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/TopBar";
import { getCurrentUser } from "@/lib/auth-session";
import { ReviewClient } from "./review-client";

async function ReviewBody({ params }: { params: Promise<{ sessionId: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }
  const { sessionId } = await params;

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--ink)" }}>
      <TopBar active="exam" user={{ name: user.name, email: user.email }} />
      <ReviewClient sessionId={sessionId} />
    </div>
  );
}

export default function ReviewPage({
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
          טוען תחקור…
        </div>
      }
    >
      <ReviewBody params={params} />
    </Suspense>
  );
}
