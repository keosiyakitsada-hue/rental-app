# HOMORA — ຜົນກວດລະອຽດ 28/11/2026

ໂຄດ React/TypeScript ແລະ migration ທີ່ອະນຸຍາດຖືກປັບແລ້ວ. ຍັງບໍ່ໄດ້ປ່ອຍ frontend ໃໝ່ຂຶ້ນໃຊ້ງານຈິງ; ຈຶ່ງບໍ່ອ້າງວ່າ production ສຳເລັດທັງໝົດ.

## ສິ່ງທີ່ກວດຜ່ານ

- Unit/component/query regression: 17 ລາຍການ.
- PostgreSQL/RLS/ທຸລະກຳ: 69 ການກວດ ລວມການຮັບເງິນພ້ອມກັນ ແລະຮອງຮັບໜ້າເວັບເດີມ.
- Supabase ໃນເຄື່ອງທົດສອບ: 13 ລາຍການ ຜ່ານຈາກການຕິດຕັ້ງໃໝ່. ໃຊ້ Auth, JWT, API, Storage ແລະ email ທົດສອບຈິງ; ບໍ່ໄດ້ຈຳລອງຄຳຕອບ API.
- TypeScript, production build ແລະການກວດກະແຈສິດສູງໃນ bundle ຜ່ານ.
- ຈຳນວນຂໍ້ມູນທຸລະກິດເດີມກົງກັບກ່ອນ migration; ບໍ່ໄດ້ລຶບ ຫຼືສ້າງປະຫວັດການຮັບເງິນປອມ.

ການທົດສອບຄອບຄຸມສະໝັກ/ຢືນຢັນອີເມວ/ກູ້ລະຫັດ, ສ້າງອົງກອນ, ຕຶກ–ຫ້ອງ–ຜູ້ເຊົ່າ, ອອກບິນ, ຈ່າຍບາງສ່ວນ/ຄົບ/ຊ້ຳ, ໃບຮັບເງິນ, ແຍກອົງກອນ A/B, ເຊີນແລະຖອນສິດພະນັກງານ/ຜູ້ເຊົ່າ, ອັບໂຫຼດສະລິບແລະ admin ອະນຸມັດ. React DOM ໃຊ້ jsdom ກັບ API ຈິງ; ຍັງບໍ່ແມ່ນການກວດຮູບຮ່າງໃນ browser.

## ຖານຂໍ້ມູນຈິງ

Migration `20261128113248` ແລະການອຸດຊ່ອງໂຫວ່ subscription `20261128120229` ຖືກນຳໃຊ້ແລ້ວ. ການກວດ subscription ຂອງອົງກອນອື່ນຖືກຈຳກັດ; ສິດອອກບິນຂອງໜ້າເວັບເດີມຍັງຢູ່. SQL ປິດວິທີເກົ່າຢູ່ໃນ `supabase/release/` ແຍກຈາກ migration ອັດຕະໂນມັດ ແລະຍັງບໍ່ນຳໃຊ້.

## ຂໍ້ຕິດຂັດທີ່ຍັງເຫຼືອ

1. Managed preview ເປີດ port 4173 ບໍ່ສຳເລັດ; ຍັງບໍ່ກວດ desktop/tablet/mobile ແລະການພິມຜ່ານ browser.
2. Network configuration ບໍ່ອະນຸຍາດ host Supabase ເດີມ; ຈຶ່ງຍັງບໍ່ຢືນຢັນ login/email/Storage ຜ່ານ hosted API.
3. GitHub push ໄດ້ 403. ຕ້ອງເປີດສິດ repository ໃນ [GitHub installation](https://github.com/settings/installations/179212045) ກ່ອນສົ່ງ branch ແລະ PR.
4. ຕ້ອງມີຂໍ້ມູນບັນຊີຮັບເງິນທີ່ກວດຢືນຢັນ, ຂໍ້ມູນຜູ້ປະກອບການ/ນະໂຍບາຍ, hosted email/redirects ແລະ [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) ກ່ອນ commercial release. ບໍ່ໄດ້ປັ້ນຂໍ້ມູນເຫຼົ່ານີ້ຂຶ້ນເອງ.

ລາຍລະອຽດແລະວິທີທົດສອບຊ້ຳ: [VERIFICATION](VERIFICATION.md), [local integration](../integration/README.md).
