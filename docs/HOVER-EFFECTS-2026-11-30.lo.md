# HOMORA — hover scale ແລະສະຫຼັບສີ

ເມື່ອຊີ້ເມົ້າໃສ່ເມນູ, ປຸ່ມ, ປຸ່ມພາສາ, ລິ້ງ View all ແລະກາດວຽກທີ່ກົດໄດ້: ພື້ນປ່ຽນເປັນຂາວ, ຕົວໜັງສື/ໄອຄອນປ່ຽນເປັນດຳ ແລະຂະຫຍາຍ 3.5% (ກາດວຽກ 1.5%) ໃນ 180ms. ເມື່ອເລື່ອນອອກ ກັບຄືນສີ/ຂະໜາດເດີມ. ຂະໜາດ layout ບໍ່ປ່ຽນ.

ຮອງຮັບ keyboard focus ດ້ວຍສີຂາວ–ດຳ ແລະ outline ສີມ່ວງ. ບໍ່ໃຊ້ hover ຂາວຄ້າງຢູ່ມືຖື; ເປີດສຳລັບ fine pointer ທີ່ hover ໄດ້. Disabled controls ຖືກຍົກເວັ້ນ. Reduced motion ສະຫຼັບສີທັນທີໂດຍບໍ່ scale/transition. ບໍ່ປ່ຽນ print styling.

Chromium ກວດ 7 ປະເພດຈຸດໂຕ້ຕອບ: ສີພື້ນ, ສີຕົວໜັງສື, scale ແລະການກັບຄືນ; ກວດຕົວເລກໃນກາດ, keyboard focus ແລະ reduced motion. ກວດ layout ທັງ 6 ຂະໜາດຈໍ 320–1440px, More, Add tenant ແລະ reload /rooms ຜ່ານ. [ຜົນກວດ](hover-preview/browser-results.json), [ຮູບ hover ຈາກ local QA](hover-preview/button-hover.png).

TypeScript, production build, bundle scan ແລະ Wrangler dry-run ຜ່ານ. ບໍ່ມີການປ່ຽນ database ຫຼື business records. ການກວດ browser ໃຊ້ disposable local Supabase; public-origin browser ຍັງຖືກ environment network policy ບລັອກ.
