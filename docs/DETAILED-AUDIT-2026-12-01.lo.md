# HOMORA — ຜົນກວດລະອຽດ 2026-12-01

**ຜ່ານການກວດ PostgreSQL 93/93 ກໍລະນີ ແລະແກ້ສອງຈຸດຈິງ. ຍັງບໍ່ຮັບຮອງວ່າພ້ອມເປີດບໍລິການເຕັມຮູບແບບ.**

[ຫຼັກຖານທຸກກໍລະນີ](detailed-audit-2026-12-01.json) · [SQL ທີ່ໃຊ້ທົດສອບ](../supabase/tests/production-rollback-audit.sql)

## ວິທີກວດ ແລະຂອບເຂດ

ກວດ production Supabase `hotmvdyexbhuygxhecjz` ຜ່ານ connector. ສ້າງບັນຊີ/ອົງກອນ/ຫ້ອງ/ຜູ້ເຊົ່າສັງເຄາະໃນ subtransaction, ສະຫຼັບ PostgreSQL role ເປັນ authenticated/anon ແລະຈຳລອງ JWT claims ເພື່ອໃຫ້ RLS/RPC ກວດສິດຈິງ. ສຸດທ້າຍບັງຄັບ rollback ກ່ອນສົ່ງຜົນອອກ. ນີ້ບໍ່ແມ່ນການ login ຜ່ານ Auth HTTP ຫຼືທົດສອບ browser.

ຈຳນວນກ່ອນ/ຫຼັງ: auth users 3, organizations 2, rooms 3, tenants 0, invoices 0, payments 0, meter readings 0, slip objects 0 — ເທົ່າເດີມ. ໂຄງສ້າງ/ສິດທີ່ແກ້ຈິງລະບຸໄວ້ຂ້າງລຸ່ມ; ບໍ່ອ້າງວ່າ backend ບໍ່ໄດ້ປ່ຽນ.

## ຈຸດທີ່ພົບ ແລະແກ້ແລ້ວ

1. **ຊ່ອງທາງແກ້ບິນ/ມິເຕີຂ້າມ transactional RPC.** ກ່ອນແກ້ ບັນຊີ owner/manager ທີ່ມີສິດອົງກອນສາມາດ update invoice status ຫຼື meter ໂດຍກົງໄດ້. ບໍ່ແມ່ນການຮົ່ວຂ້າມອົງກອນ, ແຕ່ອາດເຮັດໃຫ້ບິນກັບປະຫວັດຮັບເງິນບໍ່ກົງ. ໃຊ້ cutover ທີ່ກຽມໄວ້ຫຼັງ React release: revoke direct INSERT/UPDATE/DELETE ຂອງ invoices/meter_readings ຈາກ authenticated/anon. ທົດສອບ RPC ອອກບິນ/ຮັບເງິນຫຼັງ revoke ຜ່ານ.
2. **ໄຟລ໌ສະລິບຖືກຈຳກັດພຽງໃນ UI.** bucket ເປັນ private ຢູ່ແລ້ວ ແຕ່ server bucket configuration ບໍ່ມີ file limit/MIME allowlist. ຕັ້ງ 5 MiB (5,242,880 bytes) ແລະ JPEG/PNG/WebP ທີ່ຝັ່ງ Storage ໃຫ້ກົງກັບ UI. ບໍ່ລຶບ/ຍ້າຍໄຟລ໌. ຢືນຢັນຄ່າຜ່ານ SQL; ການສົ່ງໄຟລ໌ຜ່ານ Storage HTTP ແທ້ເພື່ອກວດ rejection ຍັງຄ້າງ.

Migration ທີ່ໃຊ້: `20261201104341_homora_billing_cutover_and_slip_limits`. ທົດສອບການແກ້ໃນ rollback scope ກ່ອນ ແລະກວດຊ້ຳຫຼັງ apply. CLI ໃນ environment ໃຊ້ບໍ່ໄດ້; migration ຖືກສ້າງຜ່ານ Supabase migration API ແລະ filename/version ເອົາຈາກ migration history ຈິງ.

## ສ່ວນທີ່ຜ່ານໃນ 93 ກໍລະນີ

- ບັນຊີ A ເຫັນຂອງຕົນ ແລະບໍ່ເຫັນຫ້ອງ/ຜູ້ເຊົ່າ/ບິນ/ສະມາຊິກຂອງ B. ການສຽບ foreign IDs ແລະຍ້າຍ org ຖືກປະຕິເສດ.
- ບິນ 1,065,000 LAK ຄຳນວນຖືກ, ຄ່າມິເຕີຜິດ/ເດືອນຜິດ/ຄ່າກ່ອນໜ້າບໍ່ກົງ/ບິນຊ້ຳຖືກປະຕິເສດ.
- ຈ່າຍ 500,000 ເຫຼືອ 565,000, retry request ເດີມບໍ່ສ້າງ receipt ຊ້ຳ, ປ່ຽນຍອດແຕ່ໃຊ້ request ເກົ່າຖືກປະຕິເສດ, ຈ່າຍເກີນ/0/ວິທີຜິດ/ບໍ່ມີ key ບໍ່ຜ່ານ.
- ຈ່າຍຄົບແລ້ວບິນຈຶ່ງເປັນ paid, retry ຫຼັງຈ່າຍຄົບບໍ່ຊ້ຳ. Direct invoice/meter tampering ແລະ direct receipt insert/delete ຖືກປິດ.
- Staff ບໍ່ເຫັນການເງິນ/ຂໍ້ມູນຜູ້ເຊົ່າ, ບໍ່ສາມາດຍົກສິດຕົນເອງ. Manager ບໍ່ສາມາດຈັດການສະມາຊິກ ຫຼື approve ຄ່າສະມາຊິກ.
- ປອມ `user_metadata.role=owner` ບໍ່ໄດ້ສິດ. ອີເມວບໍ່ກົງຮັບ invitation ບໍ່ໄດ້, token ໃຊ້ຊ້ຳບໍ່ໄດ້. ຜູ້ເຊົ່າເຫັນແຕ່ບິນ/receipt ຂອງຕົນ; ສິ້ນສຸດ tenancy ແລ້ວສິດໝົດທັນທີ.
- ການຈອງຊ້ອນຖືກປິດ ແຕ່ວັນອອກ/ວັນເຂົ້າຕໍ່ກັນໄດ້. Contract/deposit/maintenance links ຂ້າມ org ບໍ່ຜ່ານ; maintenance ສ້າງ notification.
- ສະມາຊິກໝົດອາຍຸຍັງອ່ານຕາມສິດໄດ້ ແຕ່ເພີ່ມຂໍ້ມູນ/ອອກບິນ/ຮັບເງິນບໍ່ໄດ້; owner ຍັງຖອນ staff ໄດ້ ແລະສິດຫາຍທັນທີ.
- Free plan ຈຳກັດທີ່ 5 ຫ້ອງ, ຫ້ອງທີ 6 ຖືກປະຕິເສດ, ສ້າງອົງກອນທີສອງບໍ່ໄດ້ trial ອີກ, anonymous ເຂົ້າຂໍ້ມູນ/ອອກບິນບໍ່ໄດ້.

RLS ເປີດໃນ 21 public tables, ບໍ່ມີ public SECURITY DEFINER RPC ທີ່ anon ເອີ້ນໄດ້. Authenticated/anon ບໍ່ມີ CREATE ໃນ public schema. Profile UPDATE ຈຳກັດ full_name/phone/language.

## ຄຳເຕືອນທີ່ຍັງມີ

- [Leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) ຍັງປິດ. ບໍ່ມີ Auth-settings mutation tool ໃນ session ນີ້; ບໍ່ໄດ້ອ້າງວ່າເປີດແລ້ວ.
- [15 authenticated SECURITY DEFINER warnings](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable): ເປັນ RPC ທີ່ຕັ້ງໃຈໃຫ້ເອີ້ນ ແລະມີ role checks; ບໍ່ revoke ທັງໝົດເພື່ອລ້າງ warning ຈົນ app ໃຊ້ບໍ່ໄດ້.
- [RLS initplan](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan) 1 ແລະ [multiple permissive policies](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies) 10: ຍັງມີຈຸດປັບ performance, ບໍ່ແມ່ນຫຼັກຖານວ່າຂໍ້ມູນຮົ່ວ. Security/performance/health checks ດຶງໄດ້ຄົບ; health lints ບໍ່ພົບລາຍການ.
- Logs ໃນຊ່ວງ 24 ຊົ່ວໂມງຕອນກວດມີ edge requests 221 ລາຍການ ເປັນ HTTP 200 ທັງໝົດ. ນີ້ເປັນພຽງ sample ຂະໜາດນ້ອຍ; ບໍ່ໃຊ້ແທນ load test. PostgreSQL ມີ LOG SQLSTATE 08006 ໜຶ່ງລາຍການ; ສາເຫດຍັງບໍ່ຢືນຢັນ.

## ສ່ວນທີ່ຍັງຄ້າງ — ບໍ່ໄດ້ນັບວ່າຜ່ານ

1. Production browser, signup/confirmation/reset email, actual Auth/Storage HTTP ແລະ actual file limit rejection.
2. Network interruption ແລະ simultaneous requests. Sequential idempotency checks ບໍ່ແທນ concurrency tests.
3. Load/soak, restore ຈາກ backup ໃນບ່ອນແຍກ, monitoring/alert delivery ແລະ real-device mobile.
4. ຂໍ້ມູນຜູ້ປະກອບການ/ທະນາຄານ/refund/retention ຍັງຂາດ; ບໍ່ເປີດຮັບຄ່າສະມາຊິກໃໝ່ໃນ frontend.
5. Full unit/integration/build/concurrency suite ຍັງບໍ່ໄດ້ rerun ຮອບນີ້. 46 local checks ຈາກຮອບກ່ອນເປັນຫຼັກຖານປະຫວັດ, ບໍ່ນັບວ່າຮັນໃໝ່. Bare PostgreSQL test runner ໄດ້ເພີ່ມ bucket-configuration fixture ໃຫ້ migration ໃໝ່ຮັນໄດ້ໃນ Docker ທີ່ບໍ່ມີ Storage service; fixture ນີ້ບໍ່ແທນ actual Storage tests.

**ເຫດທີ່ຄ້າງ:** Cloud environment ຢືນຢັນ `repository_not_found_or_inaccessible`, connectivity offline, shell ບໍ່ມີ usable execution environment. Runtime guidance ລະບຸໃຫ້ແກ້ repository access ແລ້ວເປີດ Cloud task ໃໝ່; retry task ເກົ່າອາດບໍ່ restart setup. GitHub connector ຍັງເຂົ້າ rental-app ໄດ້ ແລະເກັບ report/source ໄດ້. ຢ່າເລືອກ MiniBiz ເປັນ HOMORA.

ຈຸດໝາຍຮອບຕໍ່ໄປ: repository `keosiyakitsada-hue/rental-app`, branch `feat/homora-react-migration`; ໃຊ້ `npm test`, `npm run test:db`, `HOMORA_SUPABASE_CLI=... npm run test:integration` ແລະ headless Chromium ກັບ local QA ກ່ອນກວດ public origin ທີ່ໄດ້ອະນຸຍາດ network access.
