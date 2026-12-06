"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@neon/auth/next";
import { useState } from "react";
import styles from "./TopBar.module.css";

const authClient = createAuthClient();

export type NavTab = "home" | "exam" | "study" | "profile" | "none";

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

  const tabs: Array<{ id: NavTab; label: string; href: string }> = [
    { id: "home", label: "ראשי", href: "/" },
    { id: "exam", label: "סימולציה", href: "/exam/new" },
    { id: "study", label: "חדר לימוד", href: "/study-hall" },
    { id: "profile", label: "פרופיל וסטטיסטיקה", href: "/profile" },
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

        <nav aria-label="ניווט ראשי" className={styles.nav}>
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              className={`${styles.tab} ${t.id === active ? styles.tabActive : ""}`}
            >
              {t.label}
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
