# HOMORA — ໜ້າພາບລວມຕາມແບບທີ່ອະນຸມັດ

- ເມນູຫຼັກເຫັນໂດຍກົງ: ພາບລວມ, ອາຄານ, ຫ້ອງ, ຜູ້ເຊົ່າ, ອອກບິນ, ຮັບເງິນ, ລາຍງານ. ສະແດງຕາມສິດ; ບັນຊີ staff ບໍ່ເຫັນການເງິນ. More ມີສະເພາະເມນູຮອງ.
- Header ມີໂລໂກ້ H/ປະຕູ ທີ່ອອກແບບໃໝ່ສຳລັບ HOMORA, ຕົວເລືອກອົງກອນ/ອາຄານ, ພາສາ ແລະບັນຊີ. ປ່ຽນ SVG, favicon ແລະ PWA icons ໃຫ້ກົງກັນ.
- ຫ້າກາດຫຼັກ: ຫ້ອງທັງໝົດ, ຫ້ອງມີຜູ້ເຊົ່າ, ຫ້ອງວ່າງ, ຍອດຮັບເງິນເດືອນທີ່ເລືອກ ແລະຍອດຄ້າງທັງໝົດ. ບໍ່ນັບຫ້ອງສະຖານະອື່ນເປັນຫ້ອງວ່າງ.
- ກຣາຟ 6 ເດືອນນັບຈາກ payments ທີ່ບັນທຶກຈິງ ລວມການຈ່າຍບາງສ່ວນ, ແບ່ງເດືອນຕາມ Asia/Vientiane. ມີຕາຕະລາງຍອດແຕ່ລະເດືອນໃຫ້ເປີດເບິ່ງ. ບໍ່ສ້າງຍອດຮັບເງິນຍ້ອນຫຼັງຈາກ legacy paid invoices.
- ມີອັດຕາເຂົ້າພັກ, ບິນລ່າສຸດ ແລະລິ້ງຕິດຕາມບິນຊຳລະບໍ່ຄົບ, ສັນຍາໝົດພາຍໃນ 30 ມື້ ແລະວຽກສ້ອມແປງເປີດຢູ່. ຮັກສາຂອບເຂດອົງກອນ/ອາຄານ.
- ປຸ່ມເພີ່ມຜູ້ເຊົ່າເປີດຟອມຈິງ. ມືຖືໃຊ້ກາດບິນທີ່ເຫັນຊື່, ຫ້ອງ, ເດືອນ, ຍອດ ແລະສະຖານະຄົບ. ບໍ່ມີຕົວເລກຕົວຢ່າງໃນ production.

## ຜົນກວດ

- 23 unit/component tests PASS: ສິດເມນູ, ທັງ 7 ລິ້ງໃນມືຖື, Escape/focus/scroll, timezone ຂ້າມເດືອນ/ປີ, ຍອດຈ່າຍບາງສ່ວນ ແລະຫ້ອງວ່າງ.
- 13 integration tests PASS ກັບ Supabase Auth/REST/Storage ໃນ local QA ຈິງ. ເພີ່ມການກວດ dashboard Add tenant ແລະ KPI ຮັບ 500,000 / ຄ້າງ 565,000 ຫຼັງຈ່າຍບາງສ່ວນ.
- Chromium ຈິງຜ່ານ 1440, 1100, 1099, 768, 390 ແລະ 320px: ລິ້ງຫຼັກຄົບ, ບໍ່ overflow, More ທັງ desktop/mobile, Add tenant dialog, /rooms reload ແລະບໍ່ມີ page errors. [ຫຼັກຖານ](dashboard-preview/browser-results.json).
- [ຮູບ desktop](dashboard-preview/desktop.png) ແລະ [ຮູບ mobile](dashboard-preview/mobile.png) ເປັນ React UI ທີ່ render ຈິງກັບຂໍ້ມູນສັງເຄາະໃນ local QA ເທົ່ານັ້ນ; ບໍ່ແມ່ນ production screenshots.
- Strict TypeScript, production build, bundle scan ແລະ Wrangler dry-run PASS.
- ກວດ React: hooks ບໍ່ຢູ່ໃນ condition, event listeners ມີ cleanup, ລິ້ງໃຊ້ NavLink, role gates ຄົງຢູ່, ກຣາຟ SVG ບໍ່ເພີ່ມ chart dependency ໃນ dashboard, loading/errors/empty states ຊັດເຈນ. ຮັກສາ print styling.

ການກວດ browser ເທິງ public Worker origin ຍັງບໍ່ຢືນຢັນ ເພາະ environment network policy ບລັອກ hostname. Deployment receipt ຢືນຢັນໄດ້ສະເພາະ Cloudflare API ແລະ traffic version. ບໍ່ປ່ຽນ backend schema, RLS, business records ຫຼື Worker ຂອງໂຄງການອື່ນ.

## Deployment

Deploy ຂຶ້ນ Worker `homora-rental-app` ສຳເລັດຈາກ source `e26ab92`. Cloudflare API ຢືນຢັນ version `b1d15c99-1066-402a-ac8d-5948fc5de1af` ຮັບ traffic 100%. [Deployment receipt](approved-dashboard-deployment.json) ມີ version ກ່ອນໜ້າເພື່ອ rollback.
