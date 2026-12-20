import { execSync } from "node:child_process";

try {
  execSync("docker info", { stdio: "ignore" });
} catch {
  console.error(
    [
      "Docker daemon is not running.",
      "To run the Supabase RLS isolation tests locally:",
      "  1. Start Docker Desktop.",
      "  2. Run `supabase start`.",
      "  3. Run `pnpm db:reset` to apply migrations cleanly.",
      "  4. Run `pnpm test:rls`.",
    ].join("\n"),
  );
  process.exit(1);
}

execSync("supabase test db", { stdio: "inherit" });
