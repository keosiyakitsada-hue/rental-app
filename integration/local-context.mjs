import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
const cli = process.env.HOMORA_SUPABASE_CLI || "supabase";
const directory =
  process.env.HOMORA_LOCAL_SUPABASE_DIR || resolve("integration");
export function localContext() {
  const info = JSON.parse(
    execFileSync(cli, ["status", "--workdir", directory, "-o", "json"], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }),
  );
  const url = info.API_URL;
  if (
    !url ||
    !["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname)
  )
    throw new Error("Only a disposable local Supabase URL is allowed");
  if (!info.ANON_KEY || !info.SERVICE_ROLE_KEY)
    throw new Error("Local Supabase credentials unavailable");
  return {
    url,
    key: info.ANON_KEY,
    serviceKey: info.SERVICE_ROLE_KEY,
    mailUrl: info.INBUCKET_URL || info.MAILPIT_URL || "http://127.0.0.1:54324",
  };
}
