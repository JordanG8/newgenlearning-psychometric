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
  const nextLevelThreshold = Math.min(800, (fullBars + 1) * 60 + 200);
  const pointsToNext = score !== null ? Math.max(0, nextLevelThreshold - score) : 0;

  const flowPos = analytics?.hasData
    ? Math.max(4, Math.min(96, analytics.flow.accuracyPct))
    : 70;

  const cta = (
    <HomeCta
      user={Boolean(user)}
      latestSessionId={analytics?.latestSessionId ?? null}
      latestDateLabel={analytics?.latestDateLabel ?? null}
    />
  );
  const shelf = <PracticeShelf />;
  const hasDashboard = Boolean(user && analytics?.hasData && score !== null);

  return (
    <div className={styles.page}>
      <TopBar
        active="home"
        user={user ? { name: user.name, email: user.email } : null}
      />

      <main className={`${styles.main} ${hasDashboard ? "" : styles.mainIntro}`}>
        {user && analytics?.hasData && score !== null ? (
          <>
            <div className={styles.colMain}>
            <section aria-label="ציון ומוכנות" className={styles.card}>
              <div className={styles.cardHead}>
                <span style={{ fontSize: "13px", color: "var(--dim)" }}>
                  ציון משוער · אחרי סימולציה מ-{analytics.latestDateLabel}
                </span>
                <span className={styles.splitPill}>
                  <span
                    className={styles.dot}
                    style={{ background: "var(--verbal)" }}
                  />
                  50% מילולי
                  <span style={{ color: "var(--faint)" }}>·</span>
                  <span
                    className={styles.dot}
                    style={{ background: "var(--quant)" }}
                  />
                  50% כמותי
                </span>
              </div>

              <div className={styles.scoreRow}>
                <span className={styles.scoreHero}>{score}</span>
                <span style={{ fontSize: "20px", color: "var(--dim)" }}>/ 800</span>
                {analytics.scoreDelta !== null && (
                  <span
                    style={{
                      marginInlineStart: "auto",
                      fontSize: "14px",
                      fontWeight: 700,
                      color:
                        analytics.scoreDelta >= 0
                          ? "var(--correct)"
                          : "var(--wrong)",
                    }}
                  >
                    {analytics.scoreDelta >= 0
                      ? `+${analytics.scoreDelta}`
                      : analytics.scoreDelta}{" "}
                    מהסימולציה הקודמת
                  </span>
                )}
              </div>

              <div className={styles.domainGrid}>
                <div className={styles.domainTile}>
                  <span style={{ fontSize: "14px", color: "var(--soft)" }}>
                    מילולי
                  </span>
                  <span>
                    <b style={{ fontSize: "22px", color: "var(--verbal)" }}>
                      {analytics.verbalScaled ?? "—"}
                    </b>
                    <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                      {" "}
                      / 150
                    </span>
                  </span>
                </div>
                <div className={styles.domainTile}>
                  <span style={{ fontSize: "14px", color: "var(--soft)" }}>
                    כמותי
                  </span>
                  <span>
                    <b style={{ fontSize: "22px", color: "var(--quant)" }}>
                      {analytics.quantScaled ?? "—"}
                    </b>
                    <span style={{ fontSize: "12px", color: "var(--dim)" }}>
                      {" "}
                      / 150
                    </span>
                  </span>
                </div>
              </div>

              <div style={{ marginTop: "16px" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "13px",
                    marginBottom: "8px",
                  }}
                >
                  <span style={{ color: "var(--soft)", fontWeight: 600 }}>
                    סולם מוכנות
                  </span>
                  <span style={{ color: "var(--dim)" }}>
                    רמה {fullBars} מתוך 10
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`רמה ${fullBars} מתוך 10`}
                  className={styles.ladder}
                >
                  {Array.from({ length: 10 }, (_, idx) => {
                    if (idx < fullBars) {
                      return (
                        <div
                          key={idx}
                          className={styles.ladderSegment}
                          style={{ background: "var(--accent)" }}
                        />
                      );
                    }
                    if (idx === fullBars && partialPct > 0) {
                      return (
                        <div key={idx} className={styles.ladderSegment}>
                          <div
                            style={{
                              width: `${partialPct}%`,
                              height: "100%",
                              background: "var(--accent)",
                              opacity: 0.55,
                            }}
                          />
                        </div>
                      );
                    }
                    return <div key={idx} className={styles.ladderSegment} />;
                  })}
                </div>
                <p
                  className={styles.ladderNote}
                  style={{
                    margin: "8px 0 0",
                    fontSize: "13px",
                    color: "var(--dim)",
                  }}
                >
                  {score < 800
                    ? `עוד ${pointsToNext} נקודות לרמה ${Math.min(10, fullBars + 1)} (${nextLevelThreshold}+)`
                    : "שליטה מלאה · 800"}
                </p>
              </div>
            </section>
            {cta}
            </div>

            <div className={styles.colSide}>
            <section
              aria-label="אזור הזרימה"
              className={styles.card}
              style={{ padding: "18px 22px" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h2 style={{ fontSize: "18px", fontWeight: 700 }}>
                  אזור הזרימה
                </h2>
                <span
                  style={{
                    fontSize: "13px",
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

              <div className={styles.flowTrack}>
                <div className={styles.flowBand} />
                <div
                  className={styles.flowMarkerWrap}
                  style={{ right: `${flowPos}%` }}
                >
                  <div className={styles.flowMarker}>
                    {analytics.flow.accuracyPct}%
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: "12px",
                  color: "var(--dim)",
                }}
              >
                <span style={{ width: "60%" }}>קשה מדי</span>
                <span
                  style={{
                    width: "20%",
                    textAlign: "center",
                    color: "var(--correct)",
                    fontWeight: 600,
                  }}
                >
                  60%–80% אזור הזרימה
                </span>
                <span style={{ width: "20%", textAlign: "left" }}>קל מדי</span>
              </div>

              <p
                className={styles.flowInsight}
                style={{
                  margin: "10px 0 0",
                  fontSize: "14px",
                  lineHeight: 1.6,
                  color: "var(--soft)",
                }}
              >
                {analytics.flow.insightHe}
              </p>
            </section>

            <section
              aria-label="דליפות נקודות"
              className={`${styles.card} ${styles.leaksCard}`}
              style={{ padding: "18px 22px 6px" }}
            >
              <h2 style={{ fontSize: "18px", fontWeight: 700 }}>
                המסלול הכי מהיר ל-+40 נקודות
              </h2>
              <p
                className={styles.leaksSub}
                style={{
                  margin: "4px 0 8px",
                  fontSize: "13px",
                  color: "var(--dim)",
                }}
              >
                הדליפות הגדולות, לפי השפעה על הציון
              </p>

              {analytics.leaks.length > 0 ? (
                analytics.leaks.slice(0, 3).map((leak) => {
                  const isQuant = leak.accent === "var(--quant)";
                  return (
                    <div key={leak.rank} className={styles.leakRow}>
                      <span
                        style={{
                          fontSize: "13px",
                          color: "var(--dim)",
                          width: "14px",
                        }}
                      >
                        {leak.rank}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "15px", fontWeight: 700 }}>
                          {leak.titleHe}
                        </div>
                        <div
                          className={styles.leakDetail}
                          style={{
                            fontSize: "13px",
                            color: "var(--dim)",
                            marginTop: "2px",
                          }}
                        >
                          {leak.detailHe}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: "15px",
                          fontWeight: 700,
                          color: "var(--wrong)",
                        }}
                      >
                        ~{leak.estimatedPointsLost} נק׳
                      </span>
                      <Link
                        href={`/study-hall/${leak.lessonId}`}
                        style={{
                          fontSize: "13px",
                          fontWeight: 700,
                          color: isQuant ? "var(--quant-soft)" : "var(--verbal)",
                          border: `1px solid ${isQuant ? "var(--quant-deep)" : "var(--verbal-line)"}`,
                          background: isQuant ? "var(--quant-wash)" : "transparent",
                          borderRadius: "4px",
                          padding: "10px 14px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        שיעור 5 דק׳ ←
                      </Link>
                    </div>
                  );
                })
              ) : (
                <div
                  style={{
                    padding: "14px 0 16px",
                    fontSize: "14px",
                    color: "var(--dim)",
                    borderTop: "1px solid var(--line)",
                  }}
                >
                  אין דליפות בולטות כרגע — מצוינות יציבה בכל התחומים!
                </div>
              )}
            </section>
            {shelf}
            </div>
          </>
        ) : (
          <>
          <div className={styles.colMain}>
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <span style={{ fontSize: "13px", color: "var(--accent-soft)", fontWeight: 700 }}>
                מתכונת דו-תחומית · דצמבר 2026
              </span>
              <span className={styles.splitPill}>
                <span
                  className={styles.dot}
                  style={{ background: "var(--verbal)" }}
                />
                50% מילולי
                <span style={{ color: "var(--faint)" }}>·</span>
                <span
                  className={styles.dot}
                  style={{ background: "var(--quant)" }}
                />
                50% כמותי
              </span>
            </div>
            <h1 style={{ fontSize: "28px", fontWeight: 800, marginTop: "12px", lineHeight: 1.2 }}>
              אימון שקוף, מדויק ובקצב זרימה
            </h1>
            <p style={{ color: "var(--soft)", marginTop: "10px", fontSize: "16px", lineHeight: 1.65 }}>
              סימולציות מקוצרות משאלות אמת של מאל״ו, ציון משוער בסקאלת 200–800, בדיקת חיבור
              אוטומטית לפי מחוון מאל״ו, תחקור חכם בסגנון Chess.com, ושיעורי 5 דקות בחדר הלימוד.
            </p>
            <div className={styles.domainGrid}>
              <div className={styles.domainTile}>
                <span style={{ fontSize: "14px", color: "var(--soft)" }}>שאלות אמת</span>
                <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--accent-soft)" }}>
                  קישור לעמ׳ ב-PDF
                </span>
              </div>
              <div className={styles.domainTile}>
                <span style={{ fontSize: "14px", color: "var(--soft)" }}>חדר לימוד</span>
                <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--quant)" }}>
                  15 שיעורי 5 דק׳
                </span>
              </div>
            </div>
          </section>
          </div>
          <div className={styles.colSide}>
            {cta}
            {shelf}
          </div>
          </>
        )}
      </main>
    </div>
  );
}

function HomeCta({
  user,
  latestSessionId,
  latestDateLabel,
}: {
  user: boolean;
  latestSessionId: string | null;
  latestDateLabel: string | null;
}) {
  return (
    <>
        <Link
          href={user ? "/exam/new" : "/sign-in"}
          className={styles.primaryCta}
        >
          {user ? "בניית סימולציה מותאמת ←" : "התחברות ותחילת סימולציה ←"}
        </Link>

        <div className={styles.subLinks}>
          <Link href="/study-hall">חדר לימוד (15 שיעורים)</Link>
          {user && <Link href="/profile">היסטוריית בחינות</Link>}
          {latestSessionId && (
            <Link href={`/review/${latestSessionId}`}>
              תחקור אחרון · {latestDateLabel}
            </Link>
          )}
        </div>
    </>
  );
}

function PracticeShelf() {
  return (

        <section aria-label="מדף תרגול" className={styles.shelf}>
          <div className={styles.shelfTitle} style={{ fontSize: "12px", color: "var(--dim)", marginBottom: "10px" }}>
            מדף תרגול · כלים אחים
          </div>
          <div className={styles.shelfGrid}>
            <a
              href="https://ozar-sigma.vercel.app"
              target="_blank"
              rel="noreferrer"
              className={styles.shelfCard}
            >
              <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>
                אוצר ↗
              </span>
              <span dir="ltr" className={styles.shelfUrl} style={{ fontSize: "12px", color: "var(--dim)", textAlign: "right" }}>
                ozar-sigma.vercel.app
              </span>
            </a>
            <a
              href="https://maarich.vercel.app"
              target="_blank"
              rel="noreferrer"
              className={styles.shelfCard}
            >
              <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--ink)" }}>
                מעריך ↗
              </span>
              <span dir="ltr" className={styles.shelfUrl} style={{ fontSize: "12px", color: "var(--dim)", textAlign: "right" }}>
                maarich.vercel.app
              </span>
            </a>
          </div>
        </section>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <BrandLoader fullscreen label="טוען מרכז שליטה…" />
      }
    >
      <HomeContent />
    </Suspense>
  );
}
