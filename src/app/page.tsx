import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TopBar } from "@/components/TopBar";
import { getUserAnalytics } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth-session";
import styles from "./page.module.css";
import { BrandLoader } from "@/components/BrandLoader";

async function HomeContent() {
  await connection();
  const user = await getCurrentUser();
  const analytics = user ? await getUserAnalytics(user.id) : null;

  const score = analytics?.latestScore ?? null;
  const levelExact = score !== null ? Math.max(1, Math.min(10, (score - 200) / 60)) : 0;
  const fullBars = Math.floor(levelExact);
  const partialPct = Math.round((levelExact - fullBars) * 100);

  const flowPos = analytics?.hasData
    ? Math.max(4, Math.min(96, analytics.flow.accuracyPct))
    : 70;

  const links = (
    <nav aria-label="קישורים" className={styles.links}>
      <Link href="/study-hall">חדר לימוד</Link>
      {user && <Link href="/profile">היסטוריה</Link>}
      {analytics?.latestSessionId && (
        <Link href={`/review/${analytics.latestSessionId}`}>תחקור אחרון</Link>
      )}
      <a href="https://ozar-sigma.vercel.app" target="_blank" rel="noreferrer">
        אוצר
      </a>
      <a href="https://maarich.vercel.app" target="_blank" rel="noreferrer">
        מעריך
      </a>
    </nav>
  );

  const cta = (
    <Link href={user ? "/exam/new" : "/sign-in"} className={styles.primaryCta}>
      {user ? "סימולציה חדשה" : "התחברות"}
    </Link>
  );

  return (
    <div className={styles.page}>
      <TopBar
        active="home"
        user={user ? { name: user.name, email: user.email } : null}
      />

      {user && analytics?.hasData && score !== null ? (
        <main className={styles.main}>
          <div className={styles.col}>
            <section aria-label="ציון משוער" className={styles.card}>
              <h2 className={styles.cardTitle}>ציון משוער</h2>
              <div className={styles.scoreRow}>
                <span className={styles.score}>{score}</span>
                <span className={styles.muted}>/ 800</span>
                {analytics.scoreDelta !== null && (
                  <span
                    dir="ltr"
                    className={styles.delta}
                    style={{
                      color:
                        analytics.scoreDelta >= 0 ? "var(--correct)" : "var(--wrong)",
                    }}
                  >
                    {analytics.scoreDelta >= 0 ? `+${analytics.scoreDelta}` : analytics.scoreDelta}
                  </span>
                )}
              </div>

              <div className={styles.domains}>
                <div className={styles.domain}>
                  <span>מילולי</span>
                  <b style={{ color: "var(--verbal)" }}>{analytics.verbalScaled ?? "—"}</b>
                </div>
                <div className={styles.domain}>
                  <span>כמותי</span>
                  <b style={{ color: "var(--quant)" }}>{analytics.quantScaled ?? "—"}</b>
                </div>
              </div>

              <div className={styles.row}>
                <span>רמה</span>
                <span dir="ltr" className={styles.muted}>{fullBars} / 10</span>
              </div>
              <div role="img" aria-label={`רמה ${fullBars} מתוך 10`} className={styles.ladder}>
                {Array.from({ length: 10 }, (_, idx) => (
                  <div key={idx} className={styles.ladderSegment}>
                    {(idx < fullBars || (idx === fullBars && partialPct > 0)) && (
                      <div
                        className={styles.ladderFill}
                        style={
                          idx === fullBars
                            ? { width: `${partialPct}%`, opacity: 0.55 }
                            : undefined
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>

            {cta}
            {links}
          </div>

          <div className={styles.col}>
            <section aria-label="אזור הזרימה" className={styles.card}>
              <div className={styles.row}>
                <h2 className={styles.cardTitle}>אזור הזרימה</h2>
                <span
                  style={{
                    fontWeight: 600,
                    color:
                      analytics.flow.zone === "flow"
                        ? "var(--correct)"
                        : analytics.flow.zone === "too_hard"
                          ? "var(--wrong)"
                          : "var(--verbal)",
                  }}
                >
                  {analytics.flow.zoneLabelHe}
                </span>
              </div>
              <div className={styles.flowTrack} title="60%–80% דיוק = אזור הזרימה">
                <div className={styles.flowBand} />
                <div className={styles.flowMarker} style={{ right: `${flowPos}%` }}>
                  {analytics.flow.accuracyPct}%
                </div>
              </div>
            </section>

            <section aria-label="נקודות חלשות" className={`${styles.card} ${styles.leaksCard}`}>
              <h2 className={styles.cardTitle}>נקודות חלשות</h2>
              {analytics.leaks.length > 0 ? (
                <ul className={styles.leaks}>
                  {analytics.leaks.slice(0, 3).map((leak) => (
                    <li key={leak.rank} className={styles.leakRow}>
                      <span className={styles.leakTitle}>{leak.titleHe}</span>
                      <span dir="ltr" className={styles.muted}>
                        −{leak.estimatedPointsLost}
                      </span>
                      <Link href={`/study-hall/${leak.lessonId}`} className={styles.leakLink}>
                        לשיעור
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted} style={{ marginTop: "12px" }}>
                  אין כרגע.
                </p>
              )}
            </section>
          </div>
        </main>
      ) : (
        <main className={`${styles.main} ${styles.mainIntro}`}>
          <h1 className={styles.introTitle}>סימולטור פסיכומטרי</h1>
          <p className={styles.introText}>שאלות אמת של מאל״ו, ציון משוער ותחקור לכל שאלה.</p>
          {cta}
          {links}
        </main>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<BrandLoader fullscreen label="טוען…" />}>
      <HomeContent />
    </Suspense>
  );
}
