# Yumicoin 3.0 — yakuniy konfiguratsiyali loyiha

Bu loyiha Telegram Mini App uchun tayyorlangan kengaytiriladigan asosiy versiya. Unda:
- Tap, kunlik bonus, taklifnoma, ichki coin hisob-kitobi
- Vazifalar (admin yaratadi; bajarilganini admin tasdiqlaydi)
- Ichki sovg‘alar do‘koni
- Umumiy chat (xabarni o‘chirish va shikoyat qilish)
- Reyting jadvali va tranzaksiyalar
- Egaga cheksiz coin rejimi (faqat `OWNER_ID` ga tegishli Telegram akkauntida)
- Admin panel: foydalanuvchilar, coin berish/ayirish, bloklash, vazifalar, sovg‘alar, modullar, dizayn va chat foni
- Modullarni yoqish/o‘chirish, nomi/emoji va tartibini o‘zgartirish

## Muhim cheklov
Bu sozlanadigan modullar tizimi. Egasi mavjud modullarni boshqaradi; mutlaqo yangi murakkab dastur funksiyasini kodsiz yaratish imkoniyati yo‘q. Tashqi ijtimoiy tarmoq vazifalari avtomatik tekshirilmaydi: foydalanuvchi yuborgan topshiriq admin tomonidan ko‘rib chiqiladi. Coin — faqat ilova ichidagi ball, naqd pul yoki haqiqiy Telegram Stars emas.

## GitHub + Render orqali ishga tushirish
1. ZIP ichidagi fayllarni GitHub repository'ga yuklang.
2. Render'da shu repository uchun **Web Service** yarating.
3. Build command: `npm install`
4. Start command: `npm start`
5. Environment variables bo‘limida `.env.example` dagi qiymatlarni kiriting:
   - `BOT_TOKEN`: BotFather bergan token. Hech kimga yubormang.
   - `OWNER_ID`: egasining Telegram raqamli ID raqami.
   - `ADMIN_IDS`: admin ID'lari, vergul bilan. Egani ham qo‘shing.
   - `WEBAPP_URL`: Render HTTPS manzili.
   - `DB_PATH`: persistent disk ulangan bo‘lsa, masalan `/var/data/yumicoin.sqlite`.
6. Render'da persistent disk ulang va mount path'ni `/var/data` qiling. `DB_PATH=/var/data/yumicoin.sqlite` deb belgilang. Disk bo‘lmasa, qayta deploy/restart vaqtida SQLite ma’lumotlari yo‘qolishi mumkin.
7. Deploy tugagach `https://SIZNING-SERVICE.onrender.com/health` manzilini tekshiring.
8. BotFather → `/mybots` → bot → Bot Settings → Menu Button orqali Mini App URL'ni Render HTTPS manziliga qo‘ying.

## Xavfsizlik
- Telegram `initData` serverda HMAC orqali tekshiriladi.
- Admin amallari server tomonda `ADMIN_IDS` bilan cheklanadi.
- Ega `OWNER_ID` bilan alohida aniqlanadi.
- Tokenni GitHub kodiga yozmang. Faqat Render Environment Variables'da saqlang.
- Bu ishlab chiqish uchun to‘liq funksiyali boshlang‘ich mahsulot; ommaviy ishga tushirishdan oldin xavfsizlik sinovi, zaxira nusxa va moderatsiya siyosatini tekshiring.
