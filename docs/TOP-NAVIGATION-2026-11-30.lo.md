# HOMORA — ເມນູດ້ານເທິງ ແລະໂທນດຳ–ມ່ວງ

ປັບ React UI ຕາມ screenshot ແລະ [Hostinger AI Builder reference](https://www.hostinger.com/ai-builder) ທີ່ຜູ້ໃຊ້ສົ່ງມາ. ນຳໂຄງສ້າງເມນູ/ສີ/ສັດສ່ວນມາປັບໃຫ້ເໝາະກັບ HOMORA ທີ່ເປັນລະບົບຫ້ອງເຊົ່າ.

- ຖອດ sidebar ແລະປຸ່ມພັບ sidebar ອອກຈາກ app shell. ເມນູຫຼັກຍ້າຍເປັນແຖບເທິງພ້ອມ HOMORA brand, ພາສາ, ຜູ້ໃຊ້ແລະ logout.
- ພາບລວມເປັນລິ້ງໂດຍກົງ. Operations, Finance ແລະ Account ເປັນ dropdown ທີ່ສະແດງລິ້ງຕາມສິດ. ປິດໄດ້ດ້ວຍ Escape, ຄລິກນອກເມນູ ແລະເລືອກລິ້ງ.
- ຊັ້ນລຸ່ມຂອງ header ມີ breadcrumb ແລະຕົວເລືອກອົງກອນ/ອາຄານ. ເນື້ອຫາໄດ້ພື້ນທີ່ກວ້າງເຕັມຈໍ.
- ຈໍນ້ອຍກວ່າ 1100px ໃຊ້ drawer ດ້ານຂວາແລະ accordion ແບ່ງກຸ່ມ. ມີ inert ຕອນປິດ, focus trap, Escape ແລະກູ້ focus/scroll ເມື່ອປິດ.
- ພື້ນດຳ–ມ່ວງ, dashboard hero ຂະໜາດໃຫຍ່, ກາດແລະຕາຕະລາງທີ່ contrast ຊັດຂຶ້ນ. ໜ້າ login/register/onboarding ໃຊ້ brand header ດ້ານເທິງ, hero ກາງໜ້າແລະຟອມສີຂາວ. ຮັກສາພາສາລາວ–ອັງກິດ.
- ຮັກສາ workflows, Supabase, role checks ແລະ Cloudflare Worker ເດີມ. ບໍ່ປ່ຽນ schema, RLS ຫຼື business records. ບໍ່ສ້າງ fake pricing, AI-builder controls ຫຼືລິ້ງທີ່ບໍ່ມີຟັງຊັນ.

## ຜົນກວດ

- 19 unit/component tests PASS, ລວມ dropdown open/close, Escape/focus restore, outside-pointer dismissal, mobile drawer ແລະ role filtering.
- 13 integration tests PASS ກັບ Supabase Auth/REST/Storage ໃນ local QA ຈິງ. Owner registration → onboarding → properties/rooms/tenants → billing/payment/receipt → tenant portal ແລະ admin review ຜ່ານ.
- Strict TypeScript, production build, bundle scan ແລະ Wrangler dry-run PASS.
- React component review: ບໍ່ເພີ່ມ data requests, dependencies ຫຼື mock business data; event listeners ມີ cleanup; menu buttons ມີ aria-expanded/aria-controls; ຮັກສາ reduced-motion ແລະ print styling.
- ການກວດ visual ໃນ browser ຍັງບໍ່ຜ່ານການຢືນຢັນ: managed preview relay ບໍ່ພ້ອມ ແລະ network policy ບໍ່ອະນຸຍາດ public Worker hostname. ບໍ່ອ້າງວ່າມີ screenshots/visual browser pass.

Deployment ໃຊ້ `homora-rental-app` ທີ່ເດີມ. ຜົນລ່າສຸດຢູ່ `top-navigation-deployment.json` ຫຼັງ Cloudflare API ຢືນຢັນ.
