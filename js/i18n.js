// English က default ဖြစ်ပြီး ခလုတ်နဲ့ မြန်မာ ပြောင်းနိုင်
const text = {
  en: {
    search: "Search movies and series...", theme: "Light / dark", notify: "Turn on notifications",
    home: "Home", movies: "Movies", series: "Series", list: "My List", later: "Watch Later",
    showing: "● NOW SHOWING", details: "▶ View details",
    allGenres: "All genres", allYears: "All years", newest: "Newest", topRated: "Top rated", az: "Title A-Z",
    all: "All", loading: "Loading...", count: "titles", empty: "No titles yet", share: "↗ Share",
    similar: "Similar titles", contact: "✉️ Contact us / Request a title", name: "Name", message: "Your message", send: "Send",
    newTab: "Not playing? Open in a new tab ↗", noLink: "No link yet", inList: "♥ In My List", addList: "♡ My List",
    inLater: "✓ In Watch Later", copied: "Link copied", sent: "Sent ✅", sendFail: "Could not send",
    noNotify: "This browser does not support notifications", denied: "Permission was not granted",
    notifyOn: "Notifications are on ✅", failed: "Failed: ", loadFail: "Could not load data. Please try again later."
  },
  my: {
    search: "ရုပ်ရှင်၊ ဇာတ်လမ်းတွဲ ရှာပါ...", theme: "အလင်း/အမှောင်", notify: "အသိပေးချက် ဖွင့်ရန်",
    home: "ပင်မ", movies: "ရုပ်ရှင်", series: "ဇာတ်လမ်းတွဲ", list: "My List", later: "Watch Later",
    showing: "● ယခုပြသနေသည်", details: "▶ အသေးစိတ်ကြည့်ရန်",
    allGenres: "အမျိုးအစား အားလုံး", allYears: "ခုနှစ် အားလုံး", newest: "အသစ်ဆုံး", topRated: "Rating အမြင့်", az: "အမည် A-Z",
    all: "အားလုံး", loading: "ခဏစောင့်ပါ...", count: "ကား", empty: "ဇာတ်ကား မရှိသေးပါ", share: "↗ မျှဝေ",
    similar: "ဆင်တူ ဇာတ်ကားများ", contact: "✉️ ဆက်သွယ်ရန် / ဇာတ်ကားတောင်းဆိုရန်", name: "အမည်", message: "ပြောချင်တာ ရေးပါ", send: "ပို့မည်",
    newTab: "မပွင့်ရင် tab အသစ်မှာ ဖွင့်ရန် ↗", noLink: "Link မရှိသေးပါ", inList: "♥ My List ထဲရှိ", addList: "♡ My List",
    inLater: "✓ Watch Later ထဲရှိ", copied: "Link ကူးပြီးပါပြီ", sent: "ပို့ပြီးပါပြီ ✅", sendFail: "ပို့မရပါ",
    noNotify: "ဒီ browser မှာ notification မရပါ", denied: "ခွင့်မပြုထားပါ",
    notifyOn: "အသိပေးချက် ဖွင့်ပြီးပါပြီ ✅", failed: "မအောင်မြင်ပါ: ", loadFail: "Data ဖတ်မရပါ။ နောက်မှ ပြန်စမ်းပါ။"
  }
};
export let lang = "en";
try { if (localStorage.getItem("mz_lang") === "my") lang = "my"; } catch {}
export const t = (key) => text[lang][key];
export function translate() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-t]").forEach((n) => (n.textContent = t(n.dataset.t)));
  document.querySelectorAll("[data-ph]").forEach((n) => (n.placeholder = t(n.dataset.ph)));
  document.querySelectorAll("[data-title]").forEach((n) => (n.title = t(n.dataset.title)));
}
export function switchLang() {
  lang = lang === "en" ? "my" : "en";
  try { localStorage.setItem("mz_lang", lang); } catch {}
  translate();
}
