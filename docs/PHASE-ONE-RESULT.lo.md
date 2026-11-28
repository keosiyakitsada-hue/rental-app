# HOMORA — ຜົນ migration ຂັ້ນທຳອິດ

ວັນທີ 28 ພະຈິກ 2026: ນຳ migration `homora_security_and_operations` ໃຊ້ກັບ Supabase `rental_saas` ສຳເລັດແລ້ວ ຫຼັງຜູ້ໃຊ້ອະນຸຍາດການປັບ tables, RPC, RLS ແລະ triggers ໂດຍກົງ.

- ເລກ migration ຈິງ: `20261128113248`.
- Public tables ທັງ 21 ເປີດ RLS ຄົບ.
- ຖອນສິດ TRUNCATE/REFERENCES/TRIGGER ຈາກ API roles ແລ້ວ.
- ເພີ່ມ relationship triggers 10 ລາຍການ ແລະ RPC ສຳລັບ onboarding, ອອກບິນ, ຊຳລະເງິນ ແລະຄຳເຊີນ.
- ກວດ RPC ແລະສິດຜູ້ໃຊ້ທີ່ບໍ່ແມ່ນສະມາຊິກໃນຖານຂໍ້ມູນຈິງແລ້ວ: ບໍ່ສາມາດອ່ານຂໍ້ມູນອົງກອນ ຫຼືໃຊ້ RPC ຮັບເງິນ/ເບິ່ງພະນັກງານໄດ້. ການທົດສອບນີ້ໃຊ້ SQL role ພາຍໃນ transaction ທີ່ rollback; ບໍ່ແມ່ນການທົດສອບ login ຜ່ານ browser.
- ການກວດຄວາມສອດຄ່ອງ 12 ລາຍການຫຼັງ migration ບໍ່ພົບລາຍການຜິດປົກກະຕິຕາມເງື່ອນໄຂທີ່ກວດ.
- ຈຳນວນຂໍ້ມູນໃນຕາຕະລາງທຸລະກິດເດີມບໍ່ປ່ຽນ. ບໍ່ໄດ້ reset ຫຼືລຶບຂໍ້ມູນ.
- ສິດອອກບິນຂອງໜ້າເວັບເດີມຍັງຢູ່. Migration ຂັ້ນປິດວິທີອອກບິນເດີມ `20261128113433_homora_atomic_billing_cutover.sql` ຍັງບໍ່ຖືກນຳໃຊ້.

ຫຼັກຖານການກວດຢູ່ໃນ `phase-one-verification.json`. ເກັບ schema/function/policy metadata ກ່ອນປ່ຽນໄວ້ໃນ `phase-one-metadata-before.json`; ບໍ່ໄດ້ອ້າງວ່ານີ້ແມ່ນ backup ຄົບຂອງ database/Auth/Storage.

## ສ່ວນທີ່ຍັງເຫຼືອ

Frontend ໃໝ່ຍັງບໍ່ໄດ້ deploy. ການທົດສອບ login/registration, Storage ແລະ workflow ຜ່ານ browser ຍັງຕ້ອງຢືນຢັນ. ຂັ້ນປິດວິທີອອກບິນເດີມຕ້ອງເຮັດພ້ອມກັບການປ່ຽນ frontend.

Supabase advisors ບໍ່ພົບຄຳເຕືອນ anonymous definer ແບບເກົ່າແລ້ວ. ຍັງມີຄຳເຕືອນ authenticated definer ສຳລັບ RPC ທີ່ມີການກວດສິດ ແລະ [leaked-password protection ຍັງປິດຢູ່](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). ການຕັ້ງຄ່າ Auth ນີ້ບໍ່ໄດ້ປ່ຽນໃນ migration.

## ຜົນກວດເພີ່ມເຕີມ

ໄດ້ປັບ `20261128120229_homora_subscription_scope` ເພື່ອກັ້ນການກວດສະຖານະ subscription ຂ້າມອົງກອນ. ບໍ່ປ່ຽນຂໍ້ມູນທຸລະກິດ ແລະຍັງຮອງຮັບໜ້າເວັບເດີມ. ຜົນກວດລ່າສຸດຢູ່ [FINAL-VERIFICATION](FINAL-VERIFICATION.lo.md). SQL ປິດວິທີອອກບິນເດີມຖືກຍ້າຍໄປ `supabase/release/` ເພື່ອບໍ່ໃຫ້ db push ນຳໃຊ້ກ່ອນປ່ອຍ frontend ໃໝ່.
