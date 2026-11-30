> ສະຖານະລ່າສຸດ: Cloudflare Worker ຖືກສ້າງແລະ deploy ແລ້ວ. ເບິ່ງ [ຫຼັກຖານ deployment](CLOUDFLARE-DEPLOYED-2026-11-30.lo.md). ຂໍ້ມູນກ່ຽວກັບ token/network ທີ່ຍັງບໍ່ພ້ອມດ້ານລຸ່ມແມ່ນປະຫວັດກ່ອນ deploy.

# HOMORA — Cloudflare Workers

ວັນທີ 30/11/2026 ຜູ້ໃຊ້ອະນຸຍາດໃຫ້ສ້າງ Worker ໃໝ່ ເພາະຊອກ Worker ເດີມບໍ່ພົບ. ເປົ້າໝາຍແມ່ນ Cloudflare Workers; ບໍ່ແມ່ນ Vercel ຫຼື Sites.

## ສະຖານະທີ່ຢືນຢັນໄດ້

- ຊື່ທີ່ກຽມ: `homora-rental-app`. ຍັງບໍ່ໄດ້ຈອງ/ສ້າງໃນ Cloudflare; ຕ້ອງກວດວ່າຊື່ນີ້ບໍ່ທັບ Worker ອື່ນໃນ account ກ່ອນ deploy.
- `wrangler.jsonc`: static assets `dist`, `single-page-application` fallback, compatibility date 2026-11-30, workers.dev enabled.
- Wrangler 4.169.1 ຖືກ pin ໃນ package-lock ແລະຮອງຮັບ `npm ci`.
- Clean `npm ci`, unit/component tests 17 ລາຍການ, TypeScript, Vite build, bundle scan 9 text artifacts ແລະ Wrangler dry-run ຜ່ານ. Wrangler ອ່ານ 34 asset files. npm audit ລາຍງານ 0 vulnerabilities.
- `wrangler whoami`: **not authenticated**. ບໍ່ມີ Cloudflare API token/account ID ຫຼື local Wrangler OAuth session ໃນ environment ນີ້.
- ຄຳຂໍເປີດ `api.cloudflare.com` ແລະ `dash.cloudflare.com` ຖືກຕອບວ່າ “The published configuration does not allow this network access.” ບໍ່ໄດ້ຫຼີກ network policy.
- **ຍັງບໍ່ໄດ້ສ້າງ Worker ແລະຍັງບໍ່ມີ Cloudflare live URL.** ບໍ່ໃຊ້ temporary preview account ເປັນ production ຂອງຜູ້ໃຊ້.

SPA configuration ອ້າງອີງ [Cloudflare Workers documentation](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/). ມັນໃຫ້ Cloudflare ສົ່ງ index.html ສຳລັບ navigation ທີ່ບໍ່ກົງກັບ asset; ຍັງຕ້ອງກວດ rendered application, JavaScript, Auth ແລະ deep links ບໍ່ແມ່ນ HTTP 200 ຢ່າງດຽວ.

## ສັ່ງ build/deploy

```sh
npm ci
npm run check:cloudflare
# ເມື່ອ Cloudflare authentication ແລະ network ພ້ອມ:
npm run deploy:cloudflare
```

ໃຊ້ Node 24. ໃສ່ `CLOUDFLARE_API_TOKEN` ໃນ secret environment ແລະ `CLOUDFLARE_ACCOUNT_ID` ໃນ environment ຂອງ account ທີ່ຈະ deploy. ບໍ່ສົ່ງ token ໃນ chat/command arguments ແລະບໍ່ໃສ່ໃນ `VITE_` variable. ຖ້າໃຊ້ OAuth ໃຫ້ login ຜ່ານ official Wrangler ໃນເຄື່ອງທີ່ເຂົ້າ Cloudflare ໄດ້. ກວດ account/ຊື່ Worker ກ່ອນສັ່ງ deploy ທຸກຄັ້ງ.

ສຳລັບ managed environment ນີ້ ຕ້ອງເປີດ exact Cloudflare API host ໃນ environment configuration ກ່ອນ. ສິດ deployment ທີ່ຜູ້ໃຊ້ອະນຸຍາດບໍ່ໄດ້ສ້າງ authentication credential ໃຫ້ເອງ.

## ເຊື່ອມ Git ຜ່ານ Cloudflare dashboard

ເມື່ອເຂົ້າ account ໄດ້, Workers & Pages → Create application → ເຊື່ອມ GitHub repository `keosiyakitsada-hue/rental-app`. ເລືອກ branch `feat/homora-react-migration` ເພາະ `main` ຍັງເປັນ source ເກົ່າ.

- Worker name: `homora-rental-app`, ຫຼັງກວດວ່າບໍ່ທັບ Worker ອື່ນ.
- Root directory: repository root.
- Build command: `npm ci && npm run build && npm run check:bundle`.
- Deploy command: `npx wrangler deploy` (ໃຊ້ pinned dependency ໃນ repository).
- Node: 24.
- ບໍ່ປ່ຽນ project MiniBiz ຫຼື Manee AI.

ບໍ່ຕ້ອງສ້າງ Supabase ໃໝ່. Frontend ໃຊ້ backend ເດີມທີ່ກຳນົດໄວ້; ບໍ່ມີ privileged key ໃນ build. ຫຼັງ deploy ໄດ້ URL ຈິງ ຕ້ອງກວດ Supabase Auth site URL/redirect allowlist ໃຫ້ກົງກັບ Cloudflare origin ກ່ອນຢືນຢັນ signup/recovery. ບໍ່ປັ້ນ URL ກ່ອນ server ຢືນຢັນ.

ການກຽມ Cloudflare ຮອບນີ້ບໍ່ໄດ້ລຶບ Vercel deployment, ປ່ຽນ DNS, ປັບ live business data ຫຼືນຳ billing cutover ໃຊ້.
