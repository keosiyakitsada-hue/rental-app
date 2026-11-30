> Latest release: [production deployment on 2026-11-30](DEPLOYMENT-2026-11-30.lo.md). Frontend now deployed; earlier deployment/push blockers below describe the pre-release verification state. Browser/hosted Auth limits and billing cutover remain outstanding.

# Verification and release status

Date: 2026-11-28. Workspace: `/workspace/homora`. Backend: `rental_saas` (`hotmvdyexbhuygxhecjz`). This is a verified implementation with outstanding release blockers, not a production-completion claim.

## Executed checks

| Check                                 | Result                              | Evidence and scope                                                                                                                                                                              |
| ------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean npm installation                | PASS                                | Pinned lockfile; npm audit reported zero vulnerabilities at verification time.                                                                                                                  |
| TypeScript                            | PASS                                | Strict app and integration configurations.                                                                                                                                                      |
| Unit/component/query regression tests | PASS: 17 tests, 5 files             | Consent, roles, validation, cached property payments, mobile menu focus/escape/inert behavior and existing financial/public-key checks. Mocked unit tests are separate from real-service tests. |
| PostgreSQL acceptance                 | PASS: 69 checks                     | PostgreSQL 17, actual roles/RLS, two independent-session payment concurrency cases, legacy compatibility after both additive migrations. Synthetic data only.                                   |
| Real local Supabase integration       | PASS: 13 tests, 2 files             | Clean local installation from tracked config and source SQL. Real GoTrue, confirmed emails via Mailpit, JWTs, PostgREST, Storage and database. No mocked API responses.                         |
| Production build and bundle scan      | PASS                                | Split reports/vendor chunks; scan rejects privileged keys, test configuration and internal source.                                                                                              |
| Live integrity preflight              | PASS: 12 checks, zero affected rows | Read-only aggregate SQL; `preflight-results.json`.                                                                                                                                              |
| Live original business-table counts   | Unchanged                           | Compared again after subscription privacy repair; `followup-verification.json`.                                                                                                                 |
| Playwright scenario discovery         | PASS: 9 discovered                  | Discovery only; browser scenarios have not run.                                                                                                                                                 |

The 13 integration tests exercise confirmed registration/login, incorrect password, onboarding/trial, properties/rooms/tenants, server-calculated invoice totals, partial/final/duplicate/overpayments, real-session A/B isolation, relationships, reservations, maintenance, storage upload/access, subscription administration, verified invitations and replay, staff role revocation, tenant scope/revocation, password recovery and cross-organization subscription privacy. Two tests render the actual React application in jsdom and perform owner billing/tenant portal and organization-free platform-admin journeys against real local API responses.

These local integration tests do not establish hosted Auth configuration, visual layout, browser focus behavior, responsive rendering or printed page quality. See [reproduction instructions](../integration/README.md). Test service-role credentials exist only in the disposable local test process and never enter Vite configuration or deliverable source.

## Applied backend changes

- `20261128113248_homora_security_and_operations`: explicitly authorized phase one; 21 public tables with RLS, guarded transactional billing/payment RPCs, private invitation tokens, relationship validation and retained legacy billing privileges.
- `20261128120229_homora_subscription_scope`: public subscription lookup now requires membership/admin status. Private lookup is unavailable to API clients. Invitation redemption and room limits continue working.

Both are recorded in live migration history. They do not delete/reset business data or fabricate payment history. Source SQL matches recorded versions. Function metadata is a recovery reference, not a full database/Auth/Storage backup.

`supabase/release/20261128113433_homora_atomic_billing_cutover.sql` remains unapplied and is deliberately outside automatic migrations. It must accompany the reviewed new frontend release; applying it beforehand would disable legacy invoice/meter writes.

## Outstanding acceptance and release requirements

| Item                                    | Current state                                                                                                                                                                                                              |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser/responsive/print QA             | Managed `sites-preview` repeatedly fails opening relay port 4173. A real Chrome blank tab and desktop initialization did not fix it. No screenshots or browser pass claimed.                                               |
| Hosted Auth/API/Storage acceptance      | Direct access to the exact Supabase hostname is blocked by the published environment network configuration. Local real-service tests pass; hosted authentication has not been verified.                                    |
| GitHub delivery/PR                      | Local branch committed; push previously returned 403. GitHub environment access check supplies an installation-management link, not proof of repository write access. No retry without restored access, no PR/main change. |
| Frontend deployment and billing cutover | Not deployed/applied. Release authorization and working hosting/preview access remain necessary.                                                                                                                           |
| Receiving bank and operator legal data  | Bank instructions are unset; slip submission is explicitly disabled without verified configuration. Terms/privacy remain drafts pending real operator identity, contact and retention/commercial terms.                    |
| Auth delivery and password protection   | Operator must configure hosted mail/redirects and enable leaked-password protection. No production email settings were weakened.                                                                                           |

A request including unnecessary telemetry domains was rejected by automatic approval review as broader than necessary. The narrowed request for only `hotmvdyexbhuygxhecjz.supabase.co` then failed because published environment settings disallow the change. No network restrictions were bypassed. Required configuration changes have been requested from the user; elapsed time is not approval.

Final Supabase security advisor review reports 15 authenticated SECURITY DEFINER RPC entrypoints (intentional guarded API), policy-free `platform_admins` (intentional deny-by-default table), and [disabled leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). These are recorded, not claimed cleared. No anonymous executable-definer warnings remain.

## Delivery and product limits

The application includes bilingual auth, three-step registration, onboarding, scoped shell/dashboard, properties, rooms, tenants, atomic billing, partial payments/receipts, operational records, reports, invitations/staff, tenant portal, maintenance notifications and subscription upload/review. Platform admins without organization membership can access administration directly. Payment views derive property scope from current invoices rather than stale cached subsets; invitation login accepts existing valid six-character passwords while new credentials require eight.

Notifications are currently in-app maintenance records. External email/SMS delivery, e-signing, full general-ledger accounting and automatic bank reconciliation are not provided. All source is available on `feat/homora-react-migration` and in the source archive. Original source remains under `legacy/`.
