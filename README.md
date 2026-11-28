# Yumicoin Telegram Mini App — boshlang‘ich loyiha

## Muhim
Bu boshlang‘ich MVP: coin bosish, kunlik bonus, referal, sovg‘alar do‘koni va admin API mavjud.
Haqiqiy Telegram Mini App uchun HTTPS hosting kerak. Bot tokenini HTML/JS ichiga yoki ommaviy chatga hech qachon yozmang.

## Ishga tushirish
1. Node.js 20+ o‘rnating.
2. `npm install`
3. `.env.example` qiymatlarini hosting muhit o‘zgaruvchilariga kiriting.
4. `npm start`
5. Hosting sizga bergan HTTPS URL'ni BotFather > /mybots > bot > Bot Settings > Menu Button bo‘limiga kiriting.

## Admin
`ADMIN_IDS` ga o‘zingizning Telegram raqamli ID'ingizni kiriting. Admin API:
- `GET /api/admin`
- `POST /api/admin/settings` JSON: `{"tap_reward":2,"daily_reward":50,"referral_reward":100,"taps_per_day":1500}`
- `POST /api/admin/gifts` JSON: `{"title":"Yangi sovg‘a","emoji":"🎁","price":5000,"active":true}`
- `DELETE /api/admin/gifts/:id`

Admin API hozircha API darajasida; qulay grafik admin panel keyingi bosqichda qo‘shiladi.

## Xavfsizlik va cheklovlar
- Telegram `initData` serverda HMAC orqali tekshiriladi.
- Ma'lumotlar SQLite'da saqlanadi.
- Bu loyiha coinlarni ichki o‘yin ballari sifatida yuritadi. Pul yechish, haqiqiy sovg‘ani yetkazish yoki Stars to‘lovi avtomatik mavjud emas.
- Ishga tushirishdan oldin rate limiting, backup, monitoring, maxfiylik siyosati, shartlar va sovg‘alarni bajarish jarayonini sozlang.
- Bepul hosting uxlab qolishi yoki ma'lumotlarni o‘chirishi mumkin; doimiy SQLite saqlash hajmi mavjudligini tekshiring.
