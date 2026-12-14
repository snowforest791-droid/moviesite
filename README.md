# Movie Zone (Firebase + GitHub Pages)

## Update လုပ်နည်း
1. ဒီဖိုင်အားလုံးကို GitHub repository ထဲ upload လုပ်ပြီး Commit (`config.js` မပါလို့ မပျက်ပါ)
2. Firebase > Firestore > Rules မှာ `firestore.rules` ကို ထည့်၊ `YOUR_ADMIN_UID` ပြောင်း၊ Publish
3. `admin.html` > Settings မှာ TMDB key ထည့်

## Admin
- Overview: အရေအတွက်များ
- ထည့်/ပြင်: TMDB ရှာ၊ အချက်အလက်နဲ့ trailer အလိုလိုဝင်၊ series episode
- စာရင်း: ရှာ / ပြင် / ဖျက်
- ကြေညာ/ကြော်ငြာ: ကြေညာချက်၊ ကြော်ငြာ၊ notification စာ
- Inbox: visitor များ ပို့သောစာ

## Premium UI update
- Redesigned cinematic dark theme with responsive mobile layout, motion effects, glass-style surfaces and updated cards.
- Admin Control Center with animated overview cards and improved content editor/library layouts.
- Admin library filters: search, genre, release year and content type.
- Website name is editable from Admin > ကြေညာ/ကြော်ငြာ > Website အမည်; blank value falls back to Movie Zone.
- Public catalog keeps genre and year filters.
- Existing Firebase collections, authentication, KeepFast embed links, direct HTTPS links and iframe HTML parsing are retained.
