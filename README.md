# جدول عباداتي اليومية (PWA)

## الخطوات
1. **Supabase:** اعمل حساب مجاني على supabase.com وأنشئ Project جديد (اختار أقرب Region).
2. **قاعدة البيانات:** من SQL Editor الصق محتوى `supabase/schema.sql` كله واضغط Run.
3. **الحسابات:** Authentication > Providers > Email، اقفل **Confirm email**.
4. **المفاتيح:** Project Settings > API، انسخ `Project URL` و`anon public key`.
5. **مفاتيح الإشعارات:** في terminal شغّل `npx web-push generate-vapid-keys` (محتاج Node.js)، هتطلع Public وPrivate.
6. **الإعدادات:** افتح `public/config.js` وحط URL وKEY وVAPID (الـ Public).
7. **دالة الإشعارات:** ثبّت Supabase CLI، وبعدين من فولدر المشروع:
   - `supabase login` ثم `supabase link --project-ref <ref>`
   - `supabase secrets set VAPID_PUBLIC=... VAPID_PRIVATE=... VAPID_SUBJECT=mailto:إيميلك`
   - `supabase functions deploy send-push`
8. **الربط التلقائي:** Database > Webhooks > Create: Table `nudges`، Event `Insert`، النوع Supabase Edge Functions، الدالة `send-push`.
9. **النشر:** Cloudflare > Workers & Pages > Create > Pages > Upload assets، ارفع فولدر `public` كامل. هتاخد رابط `xxxx.pages.dev`.
10. **التثبيت:** افتح الرابط على الموبايل، Android/Huawei من Chrome: Add to Home screen. iPhone من Safari: Share ثم Add to Home Screen، وافتحه من الأيقونة.
11. سجّلوا حسابين، واحد يعمل كود والتاني يدخله، وفعّلوا الإشعارات من الزرار.
