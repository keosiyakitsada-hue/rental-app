# HOMORA — Production deployment 30/11/2026

ຜູ້ໃຊ້ອະນຸຍາດ deploy ແລະເລືອກແທນ Vercel project `rental-saas` ເດີມ. ໄດ້ປ່ອຍ frontend HOMORA ຈາກ repository `keosiyakitsada-hue/rental-app` ແລ້ວ.

- URL: https://rental-laos-app.vercel.app
- ໂດເມນຮ່ວມ: https://rental-saas-one.vercel.app
- Target/status: production / READY; aliasError: null.
- Project: `prj_Lqvg0zOepgheAJizTBVA8TtzytYi`.
- Team: `team_E3HvMgguXIoGudfaHISDi9Q0`.
- Deployment: `dpl_GcNytomihWTW6VNBwph73WVp6gUB`.
- Deployed commit: `38fba4d37fdc1337882fa0ba0b469a988ba35deb`.
- Previous production: `dpl_G5QQ4PKDWpJy29qDfv28my5jnVUn`; rollback must preserve retained legacy billing privileges.
- Build: Vite, Node 24, pinned `npm ci`, TypeScript, production build and bundle scan PASS. Remote build approximately 15 seconds from buildingAt to ready.

Vercel verified both existing production domains now alias this deployment. Authenticated Vercel HTTP checks returned 200 and the HOMORA HTML at `/`, `/rooms` and `/reset`. No error/fatal function runtime logs matched the deployment during the post-deploy window; this static SPA has no Vercel functions, so this does not establish browser JavaScript or hosted Supabase health.

Browser navigation to the production URL failed with `ERR_TUNNEL_CONNECTION_FAILED` in the managed cloud browser. No browser login, mobile layout, print or full hosted workflow pass is claimed. Existing real local integration evidence remains valid for unchanged application source.

## Git/build configuration

`vercel.json` provides Vite build/output and SPA deep-link rewrites. Vercel project build settings were updated to Node 24/Vite, `npm ci`, `npm run build && npm run check:bundle`, output `dist`.

The project's persistent Git connection still points to the older repository `keosiyakitsada-hue/rental-saas`; the current production deployment explicitly used `rental-app` and the exact deployed commit. The available native tools do not expose reconnecting an existing project's Git repository. An Ignored Build Step was set to skip sources whose `VERCEL_GIT_REPO_SLUG` is not `rental-app`, preventing an automatic build from the old repository overwriting HOMORA. Manual source-less deployments are skipped by this guard too. Vercel Settings → Git should reconnect this existing project to `rental-app` before relying on automatic deployment of future pushes. Until then, explicitly deploy the intended Git source/commit using the same deployment tool.

No deployment protection was weakened, new paid resources created, main branch merged, service-role key exposed, bank instructions fabricated, or business rows modified.

## Remaining backend/release work

The previously authorized additive migrations remain installed. The separate billing privilege cutover SQL remains held, because hosted/browser acceptance could not be completed and legacy clients must retain billing compatibility until the cutover is separately coordinated. The React frontend already calls the atomic RPCs; it works without that revocation. Keeping legacy direct-write grants does not enforce atomic-only billing against old clients.

Hosted Auth mail/redirect configuration still needs verification. Receiving-bank information is unset and subscription-slip submission is disabled until verified instructions are supplied. Terms/privacy remain draft pending operator details. See [verification limits](VERIFICATION.md) and [security audit](SECURITY-AUDIT.md).
