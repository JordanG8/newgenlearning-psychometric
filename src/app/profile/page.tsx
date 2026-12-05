import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/TopBar";
import { getUserAnalytics } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth-session";
import { ProfileClient } from "./profile-client";

async function ProfileBody() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }

  const analytics = await getUserAnalytics(user.id);

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--ink)" }}>
      <TopBar active="profile" user={{ name: user.name, email: user.email }} />
      <ProfileClient
        user={{ name: user.name, email: user.email, emailVerified: user.emailVerified }}
        analytics={analytics}
      />
    </div>
  );
}

export default function ProfilePage() {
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
          טוען פרופיל וסטטיסטיקה…
        </div>
      }
    >
      <ProfileBody />
    </Suspense>
  );
}
