import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
// Only the disposable local Supabase stack is accepted. No hosted URL is used.
export function bootstrapLocal(container) {
  if (!/^supabase_db_homora-local-integration$/.test(container))
    throw new Error("Unexpected local test database");
  const original = readFileSync(resolve("supabase/tests/baseline.sql"), "utf8");
  const withoutStubs =
    original.slice(0, original.indexOf("create role anon nologin;")) +
    original.slice(original.indexOf("create table public.plans"));
  const execute = (sql) =>
    execFileSync(
      "docker",
      [
        "exec",
        "-i",
        container,
        "psql",
        "-U",
        "postgres",
        "-v",
        "ON_ERROR_STOP=1",
      ],
      { input: sql, stdio: ["pipe", "pipe", "pipe"] },
    );
  // Each run receives a fresh local project; never reset an existing production schema.
  const exists = execFileSync(
    "docker",
    [
      "exec",
      container,
      "psql",
      "-U",
      "postgres",
      "-Atc",
      "select to_regclass('public.organizations') is not null",
    ],
    { encoding: "utf8" },
  ).trim();
  if (exists === "t") return;
  const pieces = [withoutStubs];
  pieces.push(
    "revoke all on all tables in schema public from anon; insert into storage.buckets(id,name,public) values('slips','slips',false);",
  );
  const snapshot = JSON.parse(
    readFileSync("docs/backend-audit-snapshot.json", "utf8"),
  );
  const policies = snapshot.policies
    .filter((p) => p.tablename === "objects")
    .map(
      (p) =>
        `create policy ${p.policyname} on storage.objects for ${p.cmd} to ${p.roles.join(",")}${p.qual ? " using (" + p.qual + ")" : ""}${p.with_check ? " with check (" + p.with_check + ")" : ""};`,
    )
    .join("\n");
  pieces.push(policies);
  for (const name of readdirSync("supabase/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort())
    pieces.push(
      readFileSync(resolve("supabase/migrations", name), "utf8").replace(
        /^begin;\s*$|^commit;\s*$/gim,
        "",
      ),
    );
  pieces.push(
    readFileSync(
      "supabase/release/20261128113433_homora_atomic_billing_cutover.sql",
      "utf8",
    ).replace(/^begin;\s*$|^commit;\s*$/gim, ""),
  );
  pieces.push(
    "insert into public.plans(code,name,max_rooms,price_lak) values('basic','Local QA plan',100,100000); notify pgrst,'reload schema';",
  );
  execute("begin;\n" + pieces.join("\n") + "\ncommit;");
}
