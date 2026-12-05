# NewGenLearning - Psychometric

Open-source, shortened Israeli Psychometric Entrance Test simulator built for transparent learning and flow-state monitoring (2-domain Dec 2026 format: Verbal Reasoning + Quantitative Reasoning + Shortened Essay).

## Architecture Highlights
- **Code-only public repository:** No NITE PDFs or copyrighted exam items are committed to Git. Official NITE PDFs from `nite.org.il` are parsed locally via `scripts/nite-ingest/` and stored privately in Neon Postgres (`DATABASE_URL`), with direct `#page=N` deep links back to the official PDFs.
- **Stack:** Next.js 16 (App Router, RTL Hebrew), React 19, Drizzle ORM + Neon Postgres, Neon Auth (Google OAuth + Email/Password), Vercel AI Gateway (shortened essay rubric grading), KaTeX math rendering.
- **PR Previews:** Connected to Vercel with automatic preview deployments and Neon database branching per PR.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Link Vercel and pull environment variables:
   ```bash
   npx vercel link
   npx vercel env pull .env.local
   ```
3. Run database migrations:
   ```bash
   npm run db:migrate
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
