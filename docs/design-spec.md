# NewGenLearning · Psychometric — Claude Design Specification

Paste the **Master Prompt** below directly into **Claude Design** (in Claude Desktop or `claude.ai/design`). It encodes the exact design DNA of `ozar-sigma.vercel.app` and `maarich.vercel.app` and covers all 7 product screens in RTL Hebrew.

---

## Paste-Ready Master Prompt for Claude Design

```text
Design a polished, production-grade Hebrew RTL web application called "NewGenLearning · פסיכומטרי" — an open-source shortened Israeli Psychometric Entrance Test simulator (December 2026 2-domain format: 50% Verbal Reasoning including Writing, 50% Quantitative Reasoning; scored 200–800) built around transparent learning and flow-state monitoring.

VISUAL DNA & DESIGN TOKENS (must match my existing apps Ozar and Maarich):
- Direction & Typography: `<html lang="he" dir="rtl">`, font `"Assistant Variable", Arial, sans-serif` with `font-variant-numeric: tabular-nums`. Any math/LaTeX or numeric fraction/formula must be wrapped in an isolated LTR container (`dir="ltr"`) using KaTeX styling.
- Dark Obsidian Palette:
  - Background: `#111110`
  - Surface / Cards: `#1a1a18`
  - Hairline Borders / Track: `#2a2a26`
  - Primary Ink: `#eee9df`
  - Soft Secondary Ink: `#c9c3b8`
  - Dim Metadata: `#8c877c`
  - Faint / Disabled: `#5a5650`
  - Verbal / Writing / Primary Brand Accent: `#f2c14e` (warm gold, hover `#ffcf61`, text on gold `#111110`)
  - Quantitative Accent: `#7fb0ff` (sky blue, soft `#a9c9ff`, deep `#2c3a52`, wash `#1d2636`, text on blue `#0e1420`)
  - Correct / Flow Zone: `#7fd49a`
  - Partial / Warning: `#d6b874`
  - Wrong / Leak: `#e8735a`
- Layout & Feel:
  - Calm, distraction-free "dark ritual" minimalism: no clutter, no heavy drop shadows, crisp `1px solid #2a2a26` hairlines, generous breathing room, `border-radius: 1rem` to `1.25rem` on cards/inputs and full pills (`999px`) for primary CTAs where appropriate.
  - Responsive: sleek single-column (`34rem` / `544px` max width) on mobile/home/auth/config, expanding gracefully to a clean two-pane workspace (`max-width: 68rem`) ONLY where needed (Exam Runner split-pane for Reading Passages / Charts, and Post-Test Game Review).
  - Top App Shell: Clean RTL top bar with wordmark (`NewGenLearning` + subtle `פסיכומטרי` tag), minimal nav tabs (`ראשי`, `סימולציה`, `חדר לימוד`, `פרופיל וסטטיסטיקה`), and user avatar/auth menu. Keep quiet external resource links to sister tools `אוצר` (`ozar-sigma.vercel.app`) and `מעריך` (`maarich.vercel.app`) in a subtle Practice Shelf / footer.

DESIGN THESE 7 SCREENS / STATES IN FULL DETAIL:

1. SIGN-IN & ACCOUNT LINKING (`/sign-in`)
   - Centered `30rem` minimalist column modeled directly on Ozar's sign-in screen.
   - Bold wordmark + Hebrew promise: "אימון שקוף, מדויק ובקצב זרימה".
   - Primary warm-gold button: "המשך עם Google".
   - Outline toggle for Email + Password (`כניסה` / `הרשמה` / `שכחתי סיסמה`) with clean hairline inputs (`56px` height) and clear status feedback for email verification & account merging.

2. HOME / COMMAND CENTER (`/`)
   - Hero Score & Readiness block: Large tabular-nums estimated psychometric score (`200–800`, e.g. `684`) with `50% מילולי · 50% כמותי` split pill and 10-segment progress ladder (inspired by Maarich's hero level readout).
   - Flow-State Monitor Card ("אזור הזרימה"): Horizontal track showing where the user sits (`קשה מדי` | `60%–80% אזור הזרימה` highlighted band | `קל מדי`) with animated marker pill and brief transparent insight.
   - "המסלול הכי מהיר ל-+40 נקודות" (Top 3 Point Leaks): 3 clean hairline rows ranked by score impact (e.g., Geometry Q10–16 losing ~22 pts, Writing missing counter-argument ~12 pts, Analogies rare vocab ~9 pts), each with a 1-tap button directly to the matching Study Hall 5-min lesson.
   - Primary Gold CTA: "בניית סימולציה מותאמת ←" + secondary links to recent test history and external chill tools (`אוצר`, `מעריך`).

3. TEST CONFIGURATOR (`/exam/new`)
   - Clean step-free single card with segmented controls:
     - Total Time preset pills: `15 דק׳ (בזק)`, `30 דק׳ (ממוקד)`, `60 דק׳ (מורחב)`, `150 דק׳ (מלא)` + custom slider.
     - Domains & Sub-topics: Toggle `מילולי` (אנלוגיות, השלמת משפטים, הבנה והסקה, הבנת הנקרא), `כמותי` (אלגברה, גאומטריה, בעיות מילוליות, הסקה מתרשים, תכונות מספרים), and `מטלת כתיבה מקוצרת` (10–15 min).
     - Source mix badge: "שאלות אמת מ-20 הבחינות האחרונות של מאל״ו · מקבצי קריאה ותרשים נשמרים כיחידה אחת".
     - Live summary preview of question count, estimated sections, and target pace before clicking "התחלת בחינה".

4. EXAM RUNNER (`/exam/[sessionId]`)
   - Authentic Hebrew NITE exam atmosphere: clean dark focus mode hiding main site nav.
   - Top bar: Countdown timer (`tabular-nums`), section indicator (e.g. `פרק כמותי 1 מתוך 2`), question progress strip (`Q1..QN` clickable pills with answered/flagged/current states), and discreet `סיום פרק` button.
   - Single-question view OR clean 50/50 split view (desktop) / collapsible top drawer (mobile) for Reading Comprehension passages and Chart Inference diagrams.
   - Question card: Hebrew stem with isolated LTR KaTeX math, crisp monochrome geometry/chart figure on subtle dark-adapted paper/invert frame if needed for readability, and 4 large clickable answer tiles (1–4) with keyboard shortcuts `1-4` + Flag (`דגל לחזרה`).
   - Essay Writing Mode: Clean RTL editor with a realistic NITE line-equivalent counter (target 12–18 lines for shortened mode vs. 25–35 full) and side-by-side prompt.

5. CHESS.COM-STYLE GAME REVIEW (`/review/[sessionId]`)
   - Score Reveal Header: Final estimated `200–800` score + Verbal (`50–150`, broken into 75% MC + 25% Writing) + Quantitative (`50–150`).
   - Shortened Essay AI Rubric Card (if essay included): `תוכן (1–6)` & `לשון (1–6)` meters, 2 crisp strengths, 2 specific improvements, and a direct button to a Writing micro-lesson.
   - Interactive Q1 → QN Accuracy & Pace Timeline: Clickable timeline dots colored by automatic diagnosis (`מצוין`, `מעידה קלה` / Blunder, `בור זמן` / Time Sink, `לחץ זמן` / Time Squeeze, `פער בחומר` / Gap).
   - Selected Question Inspector: Shows your choice vs. NITE answer, time spent vs. target pace, optional 1-line personal note, and a prominent **"פתח בבחינה המקורית (עמ׳ X) ↗"** link that opens the official NITE PDF directly at `#page=X`.
   - Bottom Routing Banner: Recommends the exact 5-minute Study Hall lesson that closes the session's #1 point leak.

6. PROFILE, TEST HISTORY & CLICKABLE SKILL POLYGON (`/profile`)
   - Top profile header: User info, linked Google / Email badge, streak & total NITE questions solved.
   - Interactive Radar / Polygon Chart: Single clean 8-axis polygon covering Verbal + Quant + Writing sub-topics (`אנלוגיות`, `השלמת משפטים`, `הבנה והסקה`, `הבנת הנקרא`, `כתיבה`, `אלגברה`, `גאומטריה`, `בעיות ותרשימים`). Quiet pill filter: `סימולציות + תרגול | סימולציות בלבד`.
   - Click any polygon vertex → slides open a crisp **Sub-topic Drill-Down Drawer** showing accuracy by difficulty (`קל / בינוני / קשה`), avg pace vs. NITE target, recent missed questions (with NITE PDF links), and a CTA to launch the matching Study Hall lesson.
   - Test History List: Clean table/list of past generated simulations (date, duration, domains, 200–800 score, "צפייה בתחקור").

7. STUDY HALL & 5-MINUTE MICRO-LESSON PLAYER (`/study-hall` & `/study-hall/[lessonId]`)
   - Library index grouped by `מילולי`, `כמותי`, `כתיבה` showing estimated `5 דק׳` badge, completion/lock-in checkmark, and AI-recommended highlight badge ("מומלץ עבורך").
   - 3-Beat Lesson Player with a 3-step progress bar at top:
     - Beat 1 (`הרעיון המרכזי · 2 דק׳`): Crisp concept card, 1 worked example with KaTeX steps, and a highlighted gold/amber callout box: **"המלכודת הקלאסית של מאל״ו"**.
     - Beat 2 (`תרגול מונחה · 2 דק׳`): 3–4 quick interactive questions with expandable hint and instant step-by-step explanation (like Maarich's feedback state).
     - Beat 3 (`בדיקת דקה · 1 דק׳`): 60-second countdown lock-in mini-test (2–3 rapid questions). Passing marks the point leak as **נסגר (Locked In)** and updates the user's Study Hall mastery.
```

---

## Architecture & Component Notes for Integration
When Claude Design outputs the visual mockups / HTML / React components:
- Keep all business logic, Drizzle queries, Neon Auth calls, and NITE scoring calculations cleanly inside `src/lib/` and Server Actions / API routes; treat Claude Design output as the presentational design system + layout components inside `src/components/` and `src/app/`.
- Never expose `correctOption` to the client during an active `in_progress` `testSession` — grade server-side upon section/test submission.
- Deep links to official NITE PDFs must render as `<a href={`${exam.pdfUrl}#page=${question.pageNumber}`} target="_blank" rel="noreferrer">`.
