import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const files = await readdir("dist", { recursive: true });
let checked = 0;
for (const file of files) {
  if (!/\.(js|html|json|css|webmanifest)$/.test(file)) continue;
  const data = await readFile(path.join("dist", file), "utf8");
  checked++;
  if (/LOCAL QA ONLY|@homora\.test|127\.0\.0\.1:54321/.test(data))
    throw new Error(`Local QA configuration in ${file}`);
  if (/sb_secret_[A-Za-z0-9_-]{12,}/.test(data))
    throw new Error(`Secret key in ${file}`);
  for (const token of data.match(
    /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  ) || []) {
    let claims;
    try {
      claims = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString(),
      );
    } catch {
      continue;
    }
    if (claims.role === "service_role")
      throw new Error(`Privileged JWT in ${file}`);
  }
  if (
    /(?:SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY)\s*[:=]\s*["'][^"']{15,}/.test(
      data,
    )
  )
    throw new Error(`Privileged configuration in ${file}`);
}
if (!checked) throw new Error("No build artifacts found");
if (files.some((f) => f.startsWith("legacy/") || f.startsWith("docs/")))
  throw new Error("Internal sources included in the public build");
console.log(
  `PASS: scanned ${checked} build artifacts; no privileged credentials detected.`,
);
