import { execFileSync } from "node:child_process";

if (process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED) {
  execFileSync(process.execPath, ["./node_modules/drizzle-kit/bin.cjs", "migrate"], {
    stdio: "inherit",
  });
  execFileSync(
    process.execPath,
    ["./node_modules/tsx/dist/cli.mjs", "scripts/seed-lessons.ts"],
    { stdio: "inherit" },
  );
} else {
  console.warn("Skipping Drizzle migration & lesson seed until DATABASE_URL is configured.");
}

execFileSync(process.execPath, ["./node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
});
