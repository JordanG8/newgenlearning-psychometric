import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-session";
import { getNeonAuth } from "@/lib/neon-auth";
import { SignInClient } from "./sign-in-client";

async function SignInBody() {
  await connection();
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }
  const authConfigured = Boolean(getNeonAuth());
  return <SignInClient authConfigured={authConfigured} />;
}

export default function SignInPage() {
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
          טוען…
        </div>
      }
    >
      <SignInBody />
    </Suspense>
  );
}
