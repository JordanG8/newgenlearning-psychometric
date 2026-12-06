"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@neon/auth/next";
import { useState } from "react";
import styles from "./TopBar.module.css";

const authClient = createAuthClient();

export type NavTab = "home" | "exam" | "study" | "profile" | "none";

const ICONS: Record<Exclude<NavTab, "none">, React.ReactNode> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h5v-6h4v6h5V9.5" />
    </>
  ),
  exam: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5" />
      <path d="M9.5 2h5" />
    </>
  ),
  study: (
    <>
      <path d="M2 5.5h6.5A3.5 3.5 0 0 1 12 9v12a2.5 2.5 0 0 0-2.5-2.5H2z" />
      <path d="M22 5.5h-6.5A3.5 3.5 0 0 0 12 9v12a2.5 2.5 0 0 1 2.5-2.5H22z" />
    </>
  ),
  profile: (
    <>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </>
  ),
};

function NavIcon({ id }: { id: Exclude<NavTab, "none"> }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[id]}
    </svg>
  );
}

export interface TopBarUser {
  name: string;
  email: string;
}

function getInitials(user: TopBarUser): string {
  const src = (user.name || user.email || "משתמש").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`;
  }
  return src.slice(0, 2).toUpperCase();
}

export function TopBar({
  active = "home",
  user,
}: {
  active?: NavTab;
  user: TopBarUser | null;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const tabs: Array<{ id: Exclude<NavTab, "none">; label: string; short: string; href: string }> = [
    { id: "home", label: "ראשי", short: "ראשי", href: "/" },
    { id: "exam", label: "סימולציה", short: "סימולציה", href: "/exam/new" },
    { id: "study", label: "חדר לימוד", short: "לימוד", href: "/study-hall" },
    { id: "profile", label: "פרופיל וסטטיסטיקה", short: "פרופיל", href: "/profile" },
  ];

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="NewGenLearning · דף הבית">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-horizontal-dark.svg"
            width={188}
            height={28}
            alt="NewGenLearning"
            className={styles.logo}
          />
          <span className={styles.badge}>פסיכומטרי</span>
        </Link>

        <nav aria-label="ניווט ראשי" data-bottom-nav className={styles.nav}>
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              aria-label={t.label}
              aria-current={t.id === active ? "page" : undefined}
              className={`${styles.tab} ${t.id === active ? styles.tabActive : ""}`}
            >
              <NavIcon id={t.id} />
              <span className={styles.tabLabel} aria-hidden="true">
                <span className={styles.labelFull}>{t.label}</span>
                <span className={styles.labelShort}>{t.short}</span>
              </span>
            </Link>
          ))}
        </nav>

        {user ? (
          <div className={styles.accountWrap}>
            <button
              type="button"
              aria-label="תפריט חשבון"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className={styles.avatarBtn}
            >
              <span className={styles.avatarCircle}>{getInitials(user)}</span>
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            {menuOpen && (
              <div className={styles.menu}>
                <div className={styles.menuHeader}>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--ink)" }}>
                    {user.name || "נבחן"}
                  </div>
                  <span dir="ltr" className={styles.menuEmail}>
                    {user.email}
                  </span>
                </div>
                <Link
                  href="/profile"
                  className={styles.menuItem}
                  onClick={() => setMenuOpen(false)}
                >
                  פרופיל והיסטוריה
                </Link>
                <Link
                  href="/setup-check"
                  className={styles.menuItem}
                  onClick={() => setMenuOpen(false)}
                >
                  בדיקת חיבור ומערכת
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className={styles.menuItem}
                  style={{ color: "var(--wrong)" }}
                >
                  יציאה מהחשבון
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link href="/sign-in" className={styles.signInPill}>
            כניסה
          </Link>
        )}
      </div>
    </header>
  );
}
