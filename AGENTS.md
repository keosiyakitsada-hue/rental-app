# HOMORA project instructions

## Hosting

- The user's required production platform is Cloudflare Workers. On 2026-11-30 the user explicitly authorized creating a new HOMORA Worker because the previous Worker could not be identified. Worker homora-rental-app is now deployed in account 8e72f6c12f63bb63128d59deb4fd4bcd. Production URL: https://homora-rental-app.keosiyakitsada.workers.dev. Preserve this identity; do not create another Worker.
- Do not switch HOMORA to Vercel, Render, Sites or another provider without a new explicit instruction from the user to change providers.
- Once the new HOMORA Worker is created, record and preserve its verified identity and URL. Do not deploy over another product's Worker.
- The Vercel deployment on 2026-11-30 is historical and does not establish the intended hosting platform. Do not treat its READY state or HTTP 200 as proof of browser functionality.
- Verify deep links, Auth redirects and the rendered application on the final Cloudflare origin. Preserve any network/browser verification limits in reports.

## Data and project boundaries

- Preserve the existing Supabase backend and business data. Do not reset a database or change live records to make a test pass.
- Keep HOMORA separate from MiniBiz POS and Manee AI. Their deployment configurations are not HOMORA deployment targets.
- Never put service-role credentials or deployment tokens in browser code or committed files.
- Communicate with the user in Lao.
