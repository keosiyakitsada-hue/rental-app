# HOMORA — Cloudflare deployment ສຳເລັດ

ວັນທີ 30/11/2026 ໄດ້ສ້າງ Worker ໃໝ່ `homora-rental-app` ແລະ deploy ຈາກ source commit `7c60fc9` ຕາມຄຳອະນຸຍາດຂອງຜູ້ໃຊ້.

Production URL ທີ່ Wrangler ສົ່ງຄືນ: **https://homora-rental-app.keosiyakitsada.workers.dev**

- Cloudflare account: `8e72f6c12f63bb63128d59deb4fd4bcd` (ຢືນຢັນຜ່ານ authenticated accounts API).
- ກວດລາຍການ Workers ກ່ອນ deploy: ຊື່ໃໝ່ນີ້ບໍ່ມີຢູ່ກ່ອນ. ບໍ່ໄດ້ deploy ທັບ Worker ອື່ນ.
- Version: `2d872377-1449-4547-a0f8-3ef0bcfe5b88`.
- Deployment: `c5ebc862-19c8-490c-b94b-0e4135704fc9`.
- Post-deploy API HTTP 200 ຢືນຢັນ version ນີ້ຮັບ traffic **100%** ແລະ workers.dev enabled.
- TypeScript, Vite production build ແລະ bundle scan ຜ່ານ. Wrangler upload assets 33 ໄຟລ໌ສຳເລັດ.
- Static assets ໃຊ້ SPA fallback ໃນ `wrangler.jsonc`; account ID ແລະ Worker name ຖືກບັນທຶກໄວ້ສຳລັບ deploy ຄັ້ງຕໍ່ໄປ.

Token ຢູ່ໃນ secure environment ເທົ່ານັ້ນ; ບໍ່ບັນທຶກຄ່າໃນ source, report ຫຼື frontend. ບໍ່ໄດ້ແກ້ MiniBiz/Manee Workers, DNS, business data ຫຼື Supabase schema. Billing cutover ຍັງບໍ່ນຳໃຊ້. Vercel deployment ກ່ອນໜ້າບໍ່ໄດ້ຖືກລຶບ; Cloudflare URL ຂ້າງເທິງແມ່ນ hosting ທີ່ຜູ້ໃຊ້ຕ້ອງການ.

## ຂອບເຂດການຢືນຢັນ

Cloudflare API ຢືນຢັນການ deploy/traffic ແລ້ວ. ການເພີ່ມ exact hostname `homora-rental-app.keosiyakitsada.workers.dev` ເພື່ອກວດ public HTTP/browser ຖືກປະຕິເສດດ້ວຍ “The published configuration does not allow this network access.” ບໍ່ໄດ້ຫຼີກ network policy ຫຼືໃຊ້ temporary hostname/alternate proxy. ການເປີດ viewer ສຳລັບຜູ້ໃຊ້ກໍລາຍງານ unavailable ໃນຮອບນີ້.

ຈຶ່ງບໍ່ອ້າງວ່າ rendered login, responsive layout, print, `/reset` ຫຼື signup/recovery ຜ່ານ hosted Auth ແລ້ວ. Supabase Auth site URL/redirect allowlist ຕ້ອງກວດໃຫ້ກົງ Cloudflare origin ກ່ອນຮັບຮອງ recovery. ການທົດສອບ local real-service ເດີມບໍ່ແມ່ນຫຼັກຖານ hosted Auth ຂອງ origin ໃໝ່.

ຂໍ້ມູນ machine-readable ຢູ່ [deployment receipt](cloudflare-deployment-receipt.json).
