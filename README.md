# Telegram Quiz Mini App (Supabase + Next.js)

Telegram guruh aʼzolari uchun moʼljallangan, Telegramdan chiqmasdan ishlaydigan **Quiz Mini App** tizimi.

## Imkoniyatlar
- **Avtomatik avtorizatsiya**: Foydalanuvchi guruhdagi bot tugmasi orqali Mini Appʼni ochganda `initData` (HMAC-SHA256) orqali avtomatik tekshiriladi va **Telegram guruh aʼzosi** ekanligi `getChatMember` API bilan tasdiqlanadi.
- **2 ta rol (`admin` va `user`)**:
  - **User**: Faqat guruh aʼzosi boʼlsa, ban qilinmagan boʼlsa, faol (`is_active = true`) boʼlsa va obuna muddati (`subscription_expires_at`) tugamagan boʼlsa testlarni ishlay oladi va natijalar tarixini koʼradi.
  - **Admin**:
    - Yangi test (quiz) va savollar yaratish, vaqt chegarasi qoʼyish, nashr qilish/yashirish, oʼchirish.
    - Foydalanuvchilar roʼyxatini koʼrish va qidirish.
    - Foydalanuvchini **ban qilish / bandan chiqarish**.
    - Foydalanuvchini **faol / nofaol** holatga oʼtkazish.
    - Har bir foydalanuvchiga **podpiska (obuna) vaqtini belgilash va tahrirlash** (+7/+30/+90 kun yoki aniq sana-vaqt).

---

## Oʼrnatish va ishga tushirish

### 1. Supabaseʼni sozlash
1. [Supabase](https://supabase.com) da yangi loyiha yarating.
2. **SQL Editor** ga kiring va `supabase/schema.sql` faylidagi SQL kodni ishga tushiring (`users`, `quizzes`, `questions`, `quiz_attempts` jadvallari yaratiladi).
3. **Project Settings → API** boʼlimidan quyidagilarni oling:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY`

### 2. Telegram Bot va Guruhni sozlash
1. Telegramda `@BotFather` ga kiring:
   - `/newbot` orqali yangi bot yarating va `TELEGRAM_BOT_TOKEN` ni oling.
   - `/newapp` orqali Mini App yarating (yoki botning Menu Button / Direct Link `startapp` ni sozlang) va deploy qilingan sayt URL manzilini kiriting.
2. Botni mijozning **Telegram guruhiga qoʼshing** (guruh aʼzolarini tekshira olishi uchun botga oddiy admin huquqini berish tavsiya etiladi).
3. Guruh ID sini (`-100...`) aniqlang va `TELEGRAM_GROUP_ID` ga yozing.
4. Admin boʼladigan Telegram user ID larni `ADMIN_TELEGRAM_IDS` ga vergul bilan yozing (masalan: `123456789,987654321`).

### 3. Muhit oʼzgaruvchilari (`.env.local`)
`.env.example` dan nusxa olib `.env.local` yarating va qiymatlarni toʼldiring.

### 4. Deploy va Webhook ulash
Loyihani **Vercel** ga deploy qiling, soʼng Telegram bot webhookini ulang:
```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<YOUR_DOMAIN>/api/bot/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```
Shundan soʼng guruhda `/quiz` yoki `/test` buyrugʼi berilganda bot **🚀 Testni boshlash** tugmasini chiqaradi!

### 5. Lokal tekshirish
```bash
npm install
npm run dev
```
Lokal brauzerda Telegramsiz test qilish uchun `.env.local` da `ALLOW_DEV_AUTH=true` qilib qoʼying (productionda albatta `false` boʼlsin).
