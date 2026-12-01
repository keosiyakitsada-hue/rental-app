# HOMORA

React + TypeScript migration of the existing rental application, using its existing Supabase backend. This checkout is independent of MiniBiz POS and Manee AI.

[ລາຍງານພາສາລາວ](docs/HANDOVER.lo.md)

**Production hosting: Cloudflare Workers.** [Open HOMORA](https://homora-rental-app.keosiyakitsada.workers.dev). Source release `6f69be4` adds public [Terms](https://homora-rental-app.keosiyakitsada.workers.dev/terms) and [Privacy](https://homora-rental-app.keosiyakitsada.workers.dev/privacy), detailed Lao/English drafts and recipient-confirmed subscription submission. Cloudflare confirms 100% traffic on the deployed version. Commercial policies remain drafts and the payment form remains disabled until the operator supplies the missing public business information. [Readiness and review copies](docs/LEGAL-READINESS-2026-12-01.lo.md), [deployment receipt](docs/legal-readiness-deployment.json). Local Chromium and real local Supabase flows are verified; public-origin browser verification remains blocked by the environment network policy. The approved dashboard, direct primary navigation and hover effects remain in place.

## Detailed backend audit — 2026-12-01

[Audit report in Lao](docs/DETAILED-AUDIT-2026-12-01.lo.md), [93-check evidence](docs/detailed-audit-2026-12-01.json). Two production hardening fixes were applied and all synthetic fixtures rolled back. Full browser/Auth/Storage HTTP, load, restore and monitoring verification remain incomplete because the Cloud execution environment failed. This is not production-readiness certification.

## Run locally

Use Node.js 24 LTS and npm. Package versions are pinned in `package-lock.json`.

```sh
npm ci
cp .env.example .env
# For development acceptance, replace URL/key with a disposable HOMORA staging project.
npm run dev
```

The example contains the existing **public** project URL and publishable key, also retained as compatibility defaults. These are not privileged credentials. Never place a service-role key, secret key, database password or access token in a `VITE_` variable. Public keys rely on database authorization; frontend route guards alone do not secure data.

Public operator details, Lao refund/retention policies, legal review date and verified receiving account are configured in `src/config/operator.json`. Missing information keeps the subscription form disabled and the legal pages visibly in draft status. Legacy `VITE_BANK_INFO` no longer enables collection. [Configuration and remaining operator decisions](docs/LEGAL-READINESS-2026-12-01.lo.md).

The UI defaults to Lao. The language switch, organization selection and per-organization property selection persist locally. Seven primary destinations remain visible on desktop and mobile. Secondary destinations use More, with role filtering and an accessible mobile drawer. Existing `rm_lang`, `rm_side` and `rm_org` preferences are read for compatibility. Supabase's existing session storage key is unchanged.

## Database compatibility and rollout

The original backend is `rental_saas` (`hotmvdyexbhuygxhecjz`). Schema/security metadata, aggregate checks and rollback-only SQL role/RPC tests have been examined; existing business records were preserved. An initial migration attempt was blocked. After the user explicitly authorized the phase-one tables/RPC/RLS/trigger changes, phase one was applied as version `20261128113248`. Existing business-table row counts are unchanged. The follow-up `20261128120229_homora_subscription_scope` privacy repair is also applied. The billing cutover and server-side slip restrictions were applied as migration `20261201104341` on 2026-12-01; direct invoice/meter writes are now revoked and React billing uses its transaction RPCs. Metadata recovery references are available; no full database/Auth/Storage backup is claimed. Its migration history was empty at inspection time.

`supabase/migrations/20261128113248_homora_security_and_operations.sql` is an incremental migration over that existing schema. The separate `supabase/release/20261128113433_homora_atomic_billing_cutover.sql` revokes direct meter/invoice writes **only when the React frontend is released**. Do not apply that cutover while the legacy app is still the only frontend. The first migration preserves legacy billing calls, verified in the compatibility suite.

The incremental migration does **not** recreate existing business tables, delete records, reset a project or backfill fabricated payment history. It adds new modules, transaction RPCs, invitation access and security constraints. Phase one is installed on the existing backend; the React frontend can discover it through `homora_capabilities`. Other environments without phase one display explicit unavailable messages for those features.

1. Take a recoverable database backup and record the current frontend release.
2. Prepare a separate staging project with the existing schema, required `basic` plan configuration and private `slips` storage bucket/policies. Export schema only with the Supabase CLI; do not copy tenant business data or production authentication records. Do not use `supabase/tests/baseline.sql` to initialize a real Supabase project: it contains minimal test-only auth stubs.
3. Review [the security audit](docs/SECURITY-AUDIT.md), run [preflight SQL](supabase/preflight.sql), and resolve discrepancies without destructive cleanup. Existing constraints added `NOT VALID` preserve historical rows while enforcing new inserts/updates. After review, validate them in staging.
4. Install a supported Supabase CLI separately. CLI 2.81.3 was used to create the migration; check `supabase --help` and command help for your installed version. Initialize checkout-local CLI configuration if needed (`supabase init`), then explicitly link the **staging** project:

   ```sh
   supabase link --project-ref YOUR_STAGING_PROJECT_REF
   supabase db push --linked --dry-run
   # Review the target and migration list before the next command.
   supabase db push --linked
   ```

5. Configure staging Auth site URL, confirmation and recovery redirect allowlists for the exact app origin/base path, including `/reset` and `/invite`. Set its public URL/key in `.env` and rebuild. Enable production email delivery and leaked-password protection before commercial release; do not disable production email confirmation to make a test pass.
6. Run all local checks and the staging browser suite. Verify owner A/B isolation with real staging sessions, staff invitations, tenant invitations, subscription slip uploads and admin review. The owner creates invitation links and shares them; HOMORA does not send invitation email automatically.
7. Phase one and the subscription-scope repair are already authorized and applied. Obtain release authorization before publishing the frontend and applying the separate release cutover SQL. Coordinate these: the cutover removes direct invoice/meter writes, so the legacy frontend cannot continue generating invoices after that change. The React frontend uses transaction RPCs instead.

The migration is forward-only and deliberately fails on incompatible schema drift. Do not rerun the entire SQL manually after it has been recorded as applied. For recovery, prefer a reviewed forward repair; restoring only the old frontend after this migration is not a complete rollback. Keep payment records created since rollout when planning recovery.

## Verification

```sh
npm run typecheck
npm test
npm run build
npm run check:bundle
npm run test:db        # Requires Docker and ripgrep; disposable PostgreSQL 17 only.
npm run test:integration # Official Supabase CLI + Docker; local Auth/REST/Storage.
```

The database test runner reconstructs the inspected public schema inside a new Docker container, applies the migration, tests synthetic fixtures under actual PostgreSQL roles/RLS, exercises simultaneous payment transactions and removes the container. It has no remote database connection string and does not touch Supabase production.

The reproducible [local integration suite](integration/README.md) also starts real Supabase Auth, PostgREST, Storage and Mailpit. Its 13 tests cover real confirmed JWT sessions, recovery, A/B isolation, invitations, financial workflows, subscription upload/review and two React DOM journeys using real API responses. React DOM tests run in jsdom; they do not verify browser rendering or print output.

Browser suite (requires a functioning preview/staging URL and an installed Playwright browser):

```sh
HOMORA_E2E_URL=https://YOUR_STAGING_APP npm run test:e2e
```

The two public smoke scenarios run at desktop, tablet and mobile sizes. The write scenario additionally requires `HOMORA_E2E_STAGING_REF`, `HOMORA_E2E_ALLOW_WRITES=staging`, `HOMORA_E2E_EMAIL`, and `HOMORA_E2E_PASSWORD` for a disposable staging owner. Set environment values securely; never commit credentials. The tests block requests to production Supabase and to any backend other than the explicitly selected staging ref. Synthetic records remain in that disposable staging project for review; delete the disposable project through its normal lifecycle when finished.

Browser tests are included but **were not executed** in this environment because the managed preview relay failed. `playwright test --list` verified suite discovery only.

## Build and hosting

`npm run build` outputs `dist/`. Hosting needs HTTPS and an SPA fallback that serves `index.html` for app routes. To host at `/rental-app/`, build with `VITE_BASE_PATH=/rental-app/` and configure the same base in Auth redirect URLs. A regular static file host without fallback will return 404 when refreshing `/rooms`, `/reset` or `/invite`.

Cloudflare Workers assets and SPA fallback are configured; see the deployment report above. This app does not require a frontend server secret. Reports load Recharts separately; React, Supabase and form dependencies have separate cacheable chunks. Noto Sans Lao is bundled locally instead of relying on font CDNs.

## Source layout

- `src/pages`: auth/onboarding, dashboard, properties, rooms, tenants, billing, receipts, operations, staff, subscriptions and tenant portal.
- `src/lib`: typed Supabase client, schema snapshot/extensions, auth, tenant-scoped query keys, financial helpers, preferences and i18next setup.
- `src/components/ui`: shadcn-style Radix/CVA button and dialog primitives; `components.json` records the component setup.
- `src/locales`: central Lao and English dictionaries.
- `supabase/migrations`: incremental migrations already applied to the existing backend.
- `supabase/release`: billing cutover SQL held for the coordinated frontend release.
- `integration`: disposable local Supabase configuration and real-service integration tests.
- `supabase/tests`: isolated PostgreSQL fixtures and acceptance cases.
- `legacy/index.html`: unchanged original frontend source for reference. Original Git commit: `3a1baddfe0384d851b11b08f1215a3cfa2c3a8fc`.
- `docs`: audit evidence, verification results and remaining release requirements.

## Business behavior and limits

- Invoice generation stores the meter reading and invoice in one transaction, calculates charges from server-side room rent/property rates, checks tenant/room/org relationships and rejects stale readings. Billing is performed per room/month.
- Payments are append-only, lock the invoice, reject overpayment and use a unique request UUID for idempotent retries. A receipt corresponds to an actual payment record. Legacy invoices already marked paid are preserved without fabricated receipts; reports clearly distinguish new recorded cash receipts from legacy paid invoices.
- Reservations reject overlapping confirmed date ranges for a room. Contracts are rental records; they do not provide electronic signing or legal template generation. Deposit status supports held/refunded; expenses and maintenance are operational records, not a full accounting ledger.
- Owners invite managers, staff and tenants. Only a confirmed matching email can redeem an unexpired token once. Tokens are hashed in an unexposed schema. Owners can change manager/staff roles and revoke access; ending a tenancy revokes its portal access through RLS.
- Notification records are generated for maintenance creation and can be marked read. Email, SMS and push delivery are not implemented.
- Terms/privacy screens are explicitly marked as drafts. Operator identity, contact, retention rules and commercial terms require operator/legal review before release.
