import { spawnSync } from "node:child_process";
import { localContext } from "./local-context.mjs";
import { bootstrapLocal } from "./bootstrap.mjs";
bootstrapLocal("supabase_db_homora-local-integration");
const context = localContext();
// No privileged key is passed to Vite or a frontend process.
const env = {
  ...process.env,
  VITE_SUPABASE_URL: context.url,
  VITE_SUPABASE_PUBLISHABLE_KEY: context.key,
  HOMORA_LOCAL_SERVICE_ROLE_KEY: context.serviceKey,
  HOMORA_LOCAL_MAIL_URL: context.mailUrl,
  VITE_BANK_INFO: "LOCAL QA ONLY — no real transfers",
};
const run = spawnSync(
  process.execPath,
  [
    "node_modules/vitest/vitest.mjs",
    "run",
    "--config",
    "vitest.integration.config.ts",
  ],
  { env, stdio: "inherit" },
);
process.exit(run.status ?? 1);
