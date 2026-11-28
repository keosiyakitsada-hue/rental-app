# Real local Supabase integration suite

This suite runs actual Supabase Auth (GoTrue), PostgREST, PostgreSQL, Storage, Kong and a local Mailpit email server. It does not mock application API responses. It does not contact the hosted HOMORA backend and is not proof that production SMTP or browser rendering works.

Use Node 24, Docker, ripgrep and the official Supabase CLI 2.81.3. From the repository root:

```sh
npm ci
npm run test:integration
```

If the CLI is outside PATH, set `HOMORA_SUPABASE_CLI` to its executable. The runner uses the official Docker Hub images through the CLI's `SUPABASE_INTERNAL_IMAGE_REGISTRY` setting, so ECR access is not needed. Other official mirrors may be selected with `HOMORA_TEST_IMAGE_REGISTRY`. The first run downloads the real services and can take several minutes.

The tracked config fixes the project ID to `homora-local-integration` and uses ports 54321, 54322 and 54324. Keep those ports free. The bootstrap rejects a differently named database. It removes the SQL-only harness's auth stubs, reconstructs only the inspected application schema, installs the real migrations and the billing release gate inside the disposable local stack, and seeds an explicitly named local plan. All account and business fixtures use `@homora.test` addresses and remain inside this dedicated local project.

The Node harness reads local keys from `supabase status` in memory. The local service-role key is used only by server-side test setup to assign a local test admin; it is never passed through a `VITE_` variable, saved in source, printed or bundled in the frontend. Test context validation rejects non-loopback URLs.

The suite covers:

- Signup with email confirmation enabled, local email delivery, password login, invalid-password rejection, recovery email, password update and logout.
- Onboarding, trial, properties, rooms, occupancy, invoices, idempotent/partial/final payments and overpayment rejection over real HTTP APIs.
- Owner A/B isolation using real signed Auth tokens, cross-org relationship rejection and subscription helper privacy.
- Private slip upload, cross-org signed URL denial, admin review and subscription extension.
- Verified one-time staff/tenant invitations, role changes, immediate membership revocation and tenancy-based portal access.
- React DOM signup through receipt/tenant portal and an admin without an organization, with real services and no API mocks.

React DOM tests run in jsdom. Responsive visual layout, keyboard behavior in a real browser, print output and hosted Auth/Storage must still be verified with a working managed preview and appropriate live access. Do not describe this suite as a passed Playwright/browser suite.

To stop the dedicated local project:

```sh
supabase stop --workdir integration
```

To recreate the disposable QA database from empty, use `supabase stop --workdir integration --no-backup` before rerunning the suite. This command is only for the fixed local QA project; never use reset/drop operations against the hosted project. Startup diagnostics are kept in a private temporary file only on failure; they can contain local QA keys and must not be published.
