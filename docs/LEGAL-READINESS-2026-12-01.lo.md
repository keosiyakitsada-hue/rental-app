# HOMORA — ເງື່ອນໄຂ, ຂໍ້ມູນສ່ວນຕົວ ແລະການຮັບຄ່າສະມາຊິກ

ເພີ່ມໜ້າ `/terms` ແລະ `/privacy` ເຂົ້າອ່ານໄດ້ໂດຍບໍ່ login. ລິ້ງຢູ່ໜ້າ auth, footer ແອັບ, ຕັ້ງຄ່າ ແລະໜ້າສະມາຊິກ. ຂໍ້ຄວາມເຕັມພາສາລາວ/ອັງກິດໃຊ້ຮ່ວມກັນໃນ registration/onboarding dialogs. ສະບັບອ່ານກວດ: [ເງື່ອນໄຂ](TERMS-DRAFT.lo.md), [ຂໍ້ມູນສ່ວນຕົວ](PRIVACY-DRAFT.lo.md).

## ກວດກັບລະບົບຈິງ

Read-only SQL ກວດ production ຢືນຢັນ: `approve_payment` ກວດ platform admin, ລັອກລາຍການ pending ແລະເພີ່ມ `current_period_end` 30 ມື້ຈາກວັນໝົດອາຍຸແບບຊຳລະທີ່ຍັງເຫຼືອ ຫຼືເວລາອະນຸມັດ. ບໍ່ບວກ trial ທີ່ເຫຼືອ. ບໍ່ມີ automatic debit. ລາຄາທີ່ອ່ານໄດ້: Free 0/5 ຫ້ອງ, Basic 100,000/30 ຫ້ອງ, Pro 250,000/ບໍ່ຈຳກັດ; UI ຍັງອ່ານ plans ຈາກ backend ໂດຍກົງ ບໍ່ hardcode ລາຄາໃນເງື່ອນໄຂ.

ບໍ່ມີ self-service full export, account deletion ຫຼືການລຶບອັດຕະໂນມັດຫຼັງໝົດສະມາຊິກ. ບໍ່ຂຽນສັນຍາໃຫ້ເກີນຟັງຊັນທີ່ມີ. ໄລຍະເກັບຂໍ້ມູນ, SLA, refund ແລະຜູ້ປະກອບການຍັງບໍ່ຖືກສົມມຸດໃຫ້.

## ຂໍ້ມູນທີ່ເຈົ້າຂອງຕ້ອງຕື່ມ

ໃນ `src/config/operator.json`:

- `legalName`, `contactEmail` ຫຼື `contactPhone`: ຜູ້ໃຫ້ບໍລິການ ແລະຊ່ອງທາງຊ່ວຍເຫຼືອ; `address` ເພີ່ມໄດ້ຖ້າພ້ອມ.
- `refundPolicy.lo`: ກົດຄືນເງິນ/ຍົກເລີກທີ່ເຈົ້າຂອງກຳນົດຈິງ.
- `retentionPolicy.lo`: ໄລຍະ/ຂັ້ນຕອນເກັບຂໍ້ມູນຫຼັງຢຸດໃຊ້ ທີ່ດຳເນີນການໄດ້ຈິງ. ການຕື່ມຂໍ້ຄວາມບໍ່ໄດ້ສ້າງລະບົບລຶບອັດຕະໂນມັດ.
- `legalApprovedOn`: ວັນ YYYY-MM-DD ຫຼັງກວດສະບັບສຸດທ້າຍກັບເຈົ້າຂອງ.
- `bank.name`, `bank.accountName`, `bank.accountNumber`, `bank.verifiedOn`: ຂໍ້ມູນຮັບຄ່າສະມາຊິກ ທີ່ເຈົ້າຂອງກວດຊື່/ເລກບັນຊີແລ້ວ. ບໍ່ແມ່ນການຢືນຢັນຜ່ານ API ທະນາຄານ.

ໄຟລ໌ນີ້ເປັນຂໍ້ມູນສາທາລະນະທີ່ຈະລວມໃນ browser bundle. ຫ້າມໃສ່ token, ລະຫັດ, OTP ຫຼື credentials. `.en` ເປັນຄຳແປເພີ່ມໄດ້; ຖ້າວ່າງໃຊ້ນະໂຍບາຍລາວທີ່ຢືນຢັນ.

## ສະຖານະປັດຈຸບັນ

ຄ່າທັງໝົດຍັງວ່າງ ເພາະລໍຖ້າຂໍ້ມູນຈາກເຈົ້າຂອງ. ໜ້າ legal ສະແດງວ່າເປັນຮ່າງ; ໜ້າສະມາຊິກບໍ່ສະແດງບັນຊີທີ່ຍັງບໍ່ຢືນຢັນ, ປິດ file input/submit ແລະແຈ້ງບໍ່ໃຫ້ໂອນ. ເມື່ອຄົບ ຜູ້ໃຊ້ຕ້ອງໝາຍຢືນຢັນຜູ້ຮັບ/ຍອດ/ເງື່ອນໄຂກ່ອນສົ່ງສະລິບ. ປ່ຽນແພັກເກັດ ຫຼືໄຟລ໌ໃໝ່ຈະລ້າງ checkbox. ບໍ່ໃຊ້ legacy `VITE_BANK_INFO` ເພື່ອເປີດຮັບເງິນ.

ການກັ້ນນີ້ເປັນ frontend readiness control; backend ຍັງໃຊ້ RLS/RPC ເດີມ. ບໍ່ໄດ້ປິດ Data API ຫຼືລ້າງຄຳຂໍທີ່ເຄີຍສົ່ງ. ຍັງບໍ່ມີ immutable per-document consent-version log; profile ມີການຍອມຮັບເບື້ອງຕົ້ນເດີມ. ກ່ອນປະກາດສະບັບສຸດທ້າຍຕ້ອງກຳນົດການແຈ້ງ/ຍອມຮັບຂໍ້ປ່ຽນແປງ.

## ຜົນກວດ

- 32 unit/component tests PASS, ລວມ prerequisites ຮັບເງິນ, ໜ້າ legal, ພາສາລາວ, public route ແລະ auth error ບໍ່ຄ້າງ loading.
- 14 real local Supabase integration tests PASS. ເພີ່ມ owner upload ສະລິບ → ຢືນຢັນຜູ້ຮັບ → ຍອດຕາມ plan ຈິງ → admin approve → ອາຍຸ 30 ມື້. ຂໍ້ມູນຜູ້ຮັບໃນ integration ເປັນ synthetic QA configuration; Auth/REST/Storage/RPC ຈິງໃນ local stack.
- Chromium ກວດ `/terms`/`/privacy` ໂດຍບໍ່ login ທີ່ 1440/390/320px, signed-in legal navigation ແລະ form ຖືກປິດເມື່ອ config ວ່າງ; ບໍ່ overflow/page errors. ຮູບໃນ `legal-preview/` ເປັນ local QA.
- Strict TypeScript, production build, bundle scan ແລະ Wrangler dry-run PASS.
- ແກ້ auth error ທີ່ຖືກ disabled tenant lookup ບັງຈົນຄ້າງ loading. ທົດສອບ regression ແລ້ວ. QA helper ລໍຖ້າສະເພາະ local JWT clock skew; ຂໍ້ຜິດພາດອື່ນຍັງເຮັດໃຫ້ test ລົ້ມ.
- ບໍ່ປ່ຽນ production schema, RLS ຫຼື business records. Public-origin browser ຍັງບໍ່ຢືນຢັນເພາະ environment network policy.
