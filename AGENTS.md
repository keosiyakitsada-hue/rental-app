# HOMORA project instructions

## Hosting

- The user's required production platform is the existing Cloudflare Workers deployment. Preserve its Worker identity and account.
- Do not switch HOMORA to Vercel, Render, Sites or another provider without a new explicit instruction from the user to change providers.
- Identify the exact existing HOMORA Worker name/account or verified URL before deploying. Do not guess a Worker name, create a replacement Worker, or deploy over another product's Worker.
- The Vercel deployment on 2026-11-30 is historical and does not establish the intended hosting platform. Do not treat its READY state or HTTP 200 as proof of browser functionality.
- Verify deep links, Auth redirects and the rendered application on the final Cloudflare origin. Preserve any network/browser verification limits in reports.

## Data and project boundaries

- Preserve the existing Supabase backend and business data. Do not reset a database or change live records to make a test pass.
- Keep HOMORA separate from MiniBiz POS and Manee AI. Their deployment configurations are not HOMORA deployment targets.
- Never put service-role credentials or deployment tokens in browser code or committed files.
- Communicate with the user in Lao.
