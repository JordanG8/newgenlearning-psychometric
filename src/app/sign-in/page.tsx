import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth-session";
import { getNeonAuth } from "@/lib/neon-auth";
import { SignInClient } from "./sign-in-client";
import { BrandLoader } from "@/components/BrandLoader";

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
        <BrandLoader fullscreen label="טוען…" />
      }
    >
      <SignInBody />
    </Suspense>
  );
}
