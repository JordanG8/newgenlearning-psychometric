import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getDb } from "../src/lib/db";
import { studyLessons } from "../src/lib/db/schema";
import { lessonsSeed } from "../src/lib/study-hall/lessons-seed";

function loadLocalEnvIfNeeded() {
  if (process.env.DATABASE_URL) {
    return;
  }
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) {
    return;
  }
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadLocalEnvIfNeeded();
  const db = getDb();

  for (const lesson of lessonsSeed) {
    await db
      .insert(studyLessons)
      .values(lesson)
      .onConflictDoUpdate({
        target: studyLessons.id,
        set: {
          domain: lesson.domain,
          subtopic: lesson.subtopic,
          titleHe: lesson.titleHe,
          estimatedMinutes: lesson.estimatedMinutes,
          sortOrder: lesson.sortOrder,
          contentJson: lesson.contentJson,
          qaVerified: lesson.qaVerified,
          updatedAt: new Date(),
        },
      });
  }

  console.log(
    JSON.stringify({
      seededLessons: lessonsSeed.length,
      ids: lessonsSeed.map((l) => l.id),
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
