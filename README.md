# Movie Zone - တပ်ဆင်နည်း

## 1. Firebase (console.firebase.google.com)
1. Project အသစ်ဖွင့်ပြီး Web app (</>) ထည့်ပါ။ ပြလာတဲ့ config ကို `config.js` ထဲ ထည့်ပါ။
2. Authentication > Sign-in method > Email/Password ဖွင့်ပါ။ Users မှာ admin account ထည့်ပြီး UID ကို ကူးပါ။
3. Firestore Database ဖန်တီးပါ။ Rules မှာ `firestore.rules` ကို ထည့်၊ `YOUR_ADMIN_UID` ကို ပြောင်းပြီး Publish လုပ်ပါ။
4. Project settings > Cloud Messaging > Web Push certificates > Generate key pair။ Key ကို `config.js` ရဲ့ `VAPID_KEY` မှာ ထည့်ပါ။

## 2. TMDB (themoviedb.org)
Account ဖွင့် > Settings > API မှ API Key (v3) ယူပါ။ Admin စာမျက်နှာမှာပဲ ထည့်ပါ (code ထဲ မထည့်ပါနဲ့)။

## 3. GitHub
1. Repository အသစ်ဖွင့်ပြီး ဒီ folder ထဲက file အားလုံး တင်ပါ (`.github` folder ပါရပါမယ်)။
2. Settings > Pages > Deploy from a branch > `main` / root။
3. Firebase Authentication > Settings > Authorized domains မှာ `USERNAME.github.io` ထည့်ပါ။

## 4. Notification
1. Firebase > Project settings > Service accounts > Generate new private key။
2. GitHub > Settings > Secrets and variables > Actions:
   - Secret `FIREBASE_SERVICE_ACCOUNT` = JSON file ထဲက စာအားလုံး
   - Variable `SITE_URL` = `https://USERNAME.github.io/REPO/`
3. Private key JSON ကို repository ထဲ **လုံးဝ မတင်ပါနဲ့**။

Movie အသစ်တင်ပြီး ၁၅ မိနစ်လောက်အတွင်း notification ရောက်ပါမယ် (GitHub က တခါတရံ နောက်ကျတတ်ပါတယ်)။
ချက်ချင်းပို့ချင်ရင် Actions > Send notifications > Run workflow ကို နှိပ်ပါ။
Public repo မှာ ရက် ၆၀ လှုပ်ရှားမှုမရှိရင် schedule ရပ်သွားတတ်လို့ ပြန်ဖွင့်ပေးရပါမယ်။

## သတိပြုရန်
Link နေရာမှာ တရားဝင် trailer သို့မဟုတ် ဖြန့်ချိခွင့်ရှိတဲ့ link တွေပဲ ထည့်ပါ။
