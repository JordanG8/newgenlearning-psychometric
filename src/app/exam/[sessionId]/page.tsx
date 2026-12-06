import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-session";
import { ExamRunnerClient } from "./exam-runner-client";
import { BrandLoader } from "@/components/BrandLoader";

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
        <BrandLoader fullscreen label="טוען בחינה…" />
      }
    >
      <ExamBody params={params} />
    </Suspense>
  );
}
