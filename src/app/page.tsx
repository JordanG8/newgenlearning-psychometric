import Link from "next/link";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <h1 className={styles.wordmark}>NewGenLearning · פסיכומטרי</h1>
          <p className={styles.tagline}>סימולטור מקוצר · מתכונת דו-תחומית</p>
        </div>
        <span className={styles.badge}>Stage 0</span>
      </header>

      <section className={styles.hero}>
        <h2>אימון שקוף, מדויק ובקצב זרימה</h2>
        <p>
          שאלות אמת מבחינות מאל״ו, ציון משוער בסקאלת 200–800 (מילולי + כמותי + מטלת כתיבה), תחקור
          אוטומטי בסגנון Chess.com, ושיעורי מיקרו בני 5 דקות לסגירת פערים.
        </p>
      </section>

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>מה כבר מחובר בשלב זה</h3>
        <div className={styles.row}>
          <span>מבנה הבחינה החדש (דצמבר 2026)</span>
          <span className={styles.dim}>50% מילולי · 50% כמותי</span>
        </div>
        <div className={styles.row}>
          <span>מסד נתונים מאובטח (Neon Postgres)</span>
          <span className={styles.dim}>שאלות מאל״ו + טבלאות המרה</span>
        </div>
        <div className={styles.row}>
          <span>בדיקת חיבור ואימות משתמשים</span>
          <span className={styles.dim}>Google + אימייל וסיסמה</span>
        </div>
      </section>

      <div className={styles.actions}>
        <Link className={styles.primary} href="/setup-check">
          בדיקת מערכת, Neon Auth ו-Pilot 1
        </Link>
        <Link className={styles.outline} href="/api/health">
          צפייה בסטטוס JSON (/api/health)
        </Link>
      </div>

      <footer className={styles.links}>
        <a href="https://ozar-sigma.vercel.app/" target="_blank" rel="noreferrer">
          אוצר · מילים לפסיכומטרי
        </a>
        <a href="https://maarich.vercel.app/" target="_blank" rel="noreferrer">
          מעריך · חזקות ושברים
        </a>
      </footer>
    </main>
  );
}
