# Flickverse — Android app (native Kotlin + Jetpack Compose)

ဒီ website ရဲ့ Firebase database အတူတူကို သုံးတဲ့ native Android app ပါ။ Admin က website မှာ တင်တဲ့ ရုပ်ရှင်/ဇာတ်လမ်းတွဲတွေ app ထဲမှာ တန်းပေါ်ပါတယ်။

## APK ထုတ်နည်း (GitHub Actions)
1. ဒီ folder အားလုံး (`android/` နဲ့ `.github/workflows/android.yml` ပါ) ကို GitHub repo ကို push လုပ်ပါ။
2. GitHub > **Actions** > **Build Android APK** က အလိုလို run ပါမယ် (သို့မဟုတ် **Run workflow** နှိပ်ပါ)။
3. ပြီးရင် run ထဲက **Artifacts > Flickverse-apk** ကို download လုပ်ပြီး `Flickverse.apk` ကို phone မှာ install လုပ်ပါ။
4. `v1.0.0` လို tag တင်ရင် **Releases** မှာလည်း APK တန်းတင်ပေးပါမယ်။

## ကိုယ်ပိုင် signing key သုံးချင်ရင် (Play Store အတွက်)
Repo > Settings > Secrets and variables > Actions မှာ ထည့်ပါ: `KEYSTORE_BASE64` (keystore ကို base64 လုပ်ထားတာ)၊ `KEYSTORE_PASSWORD`၊ `KEY_ALIAS`၊ `KEY_PASSWORD`။ မထည့်ရင် debug key နဲ့ sign လုပ်ပြီး install လုပ်လို့ရပါတယ်။

## Features
Home (featured slider, search, Movies/Series/genre filter, sort), Detail (sources, trailer, episodes by season, similar titles, share), My List / Watch Later (phone ထဲမှာသိမ်း), Contact form, in-app player (fullscreen ပါ), phone ရဲ့ light/dark mode အတိုင်း။

## Config
`app/build.gradle.kts` ထဲက `API_KEY`, `PROJECT_ID`, `SITE_URL` (website ရဲ့ `config.js` နဲ့တူတူ)။ Package name: `com.flickverse.app`။
Android Studio နဲ့လည်း `android/` folder ကို တိုက်ရိုက်ဖွင့်လို့ရပါတယ်။

## မပါသေးတာများ
Push notification (Firebase `google-services.json` လိုတယ်)၊ Continue Watching၊ Admin panel။
