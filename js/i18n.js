const dictionaries = {
  en: {
    search: "Search movies and series...", theme: "Change appearance", notify: "Enable notifications",
    language: "မြန်မာ", languageAria: "Switch to Burmese", closePlayer: "Close player", tmdbDisclaimer: "This product uses the TMDB API but is not endorsed or certified by TMDB.", home: "⌂ Home", movies: "🎬 Movies", series: "📺 Series",
    list: "♥ My List", later: "🕒 Watch Later", showing: "● NOW SHOWING", details: "▶ View details",
    allGenres: "All genres", allYears: "All years", newest: "Newest", topRated: "Top rated", az: "Name A–Z",
    discover: "Discover", all: "All", loading: "Loading your library…", count: "titles", empty: "No titles found. Try another search or filter.",
    similar: "You May Also Like", contact: "✉️ Contact / Request a title", name: "Your name", message: "Your message", send: "Send",
    trailer: "▶ Trailer", share: "↗ Share", clearHistory: "Clear history", continueWatching: "Continue Watching",
    continue: "Continue watching", season: "Season", episode: "Episode", watchHere: "🎬 Watch Here", watchVideo: "Watch video",
    subtitleFind: "Find English subtitles on OpenSubtitles", subtitleOpen: "Open English subtitle file",
    noSources: "No streaming sources available yet.", noEpisodeSources: "No streaming links available for this episode.",
    saved: "♥ Saved to My List", addList: "♡ Add to My List", inLater: "✓ In Watch Later", addLater: "🕒 Watch Later",
    copied: "Link copied.", sent: "Message sent.", sendFail: "Could not send your message.",
    noNotify: "Notifications are not supported in this browser.", denied: "Notification permission was not granted.",
    notifyOn: "Notifications enabled.", notifyFail: "Could not enable notifications: ",
    loadFail: "Unable to load the library. Check Firebase configuration and Firestore rules.",
    progressClear: "Clear your Continue Watching history?", themePrefix: "Theme: ",
    invalidVideo: "This video link is invalid.", invalidLink: "This link cannot be opened.", noTitles: "No titles yet."
  },
  my: {
    search: "ရုပ်ရှင်၊ ဇာတ်လမ်းတွဲ ရှာပါ...", theme: "အသွင်အပြင် ပြောင်းရန်", notify: "အသိပေးချက် ဖွင့်ရန်",
    language: "English", languageAria: "Switch to English", closePlayer: "Player ကို ပိတ်မည်", tmdbDisclaimer: "ဤ Website သည် TMDB API ကို အသုံးပြုထားသော်လည်း TMDB မှ တရားဝင် ထောက်ခံထားခြင်း မဟုတ်ပါ။", home: "⌂ ပင်မ", movies: "🎬 ရုပ်ရှင်", series: "📺 ဇာတ်လမ်းတွဲ",
    list: "♥ ကျွန်ုပ်၏စာရင်း", later: "🕒 နောက်မှကြည့်ရန်", showing: "● ယခုပြသနေသည်", details: "▶ အသေးစိတ်ကြည့်ရန်",
    allGenres: "အမျိုးအစား အားလုံး", allYears: "ခုနှစ် အားလုံး", newest: "အသစ်ဆုံး", topRated: "Rating အမြင့်ဆုံး", az: "အမည် A–Z",
    discover: "ရှာဖွေကြည့်ရှုရန်", all: "အားလုံး", loading: "စာရင်းဖတ်နေပါသည်...", count: "ကား", empty: "ရှာမတွေ့ပါ။ စကားလုံး သို့မဟုတ် Filter ပြောင်းကြည့်ပါ။",
    similar: "သင်နှစ်သက်နိုင်မည့် ဇာတ်ကားများ", contact: "✉️ ဆက်သွယ်ရန် / ဇာတ်ကားတောင်းဆိုရန်", name: "သင့်အမည်", message: "စာရေးရန်", send: "ပို့မည်",
    trailer: "▶ နမူနာဗီဒီယို", share: "↗ မျှဝေမည်", clearHistory: "မှတ်တမ်းရှင်းမည်", continueWatching: "ဆက်လက်ကြည့်ရှုရန်",
    continue: "ဆက်လက်ကြည့်ရှုရန်", season: "Season", episode: "အပိုင်း", watchHere: "🎬 ဒီမှာကြည့်မည်", watchVideo: "ဗီဒီယိုကြည့်ရန်",
    subtitleFind: "OpenSubtitles မှ English စာတန်းထိုး ရှာရန်", subtitleOpen: "English စာတန်းထိုးဖိုင် ဖွင့်ရန်",
    noSources: "ကြည့်ရှုရန် Link မရှိသေးပါ။", noEpisodeSources: "ဒီအပိုင်းအတွက် ကြည့်ရှုရန် Link မရှိသေးပါ။",
    saved: "♥ My List ထဲသို့ သိမ်းထားသည်", addList: "♡ My List ထဲသိမ်းမည်", inLater: "✓ နောက်မှကြည့်ရန်ထဲရှိသည်", addLater: "🕒 နောက်မှကြည့်မည်",
    copied: "Link ကူးပြီးပါပြီ။", sent: "စာပို့ပြီးပါပြီ။", sendFail: "စာပို့မရပါ။",
    noNotify: "ဒီ Browser မှာ အသိပေးချက် မရနိုင်ပါ။", denied: "အသိပေးချက် ခွင့်ပြုချက် မရပါ။",
    notifyOn: "အသိပေးချက် ဖွင့်ပြီးပါပြီ။", notifyFail: "အသိပေးချက် ဖွင့်မရပါ: ",
    loadFail: "စာရင်းဖတ်မရပါ။ Firebase Configuration နဲ့ Firestore Rules ကို စစ်ဆေးပါ။",
    progressClear: "ဆက်လက်ကြည့်ရှုမှု မှတ်တမ်းကို ရှင်းမှာ သေချာပါသလား။", themePrefix: "အပြင်အဆင်: ",
    invalidVideo: "ဒီဗီဒီယို Link မမှန်ပါ။", invalidLink: "ဒီ Link ကို ဖွင့်လို့မရပါ။", noTitles: "ဇာတ်ကား မရှိသေးပါ။"
  }
};

export let lang = "en";
try { if (localStorage.getItem("mz_lang") === "my") lang = "my"; } catch {}
export const getLang = () => lang;
export const t = (key) => dictionaries[lang]?.[key] ?? dictionaries.en[key] ?? key;

export function translate() {
  document.documentElement.lang = lang === "my" ? "my" : "en";
  document.querySelectorAll("[data-t]").forEach((node) => {
    const value = t(node.dataset.t);
    if (value !== undefined) node.textContent = value;
  });
  document.querySelectorAll("[data-ph]").forEach((node) => {
    node.placeholder = t(node.dataset.ph);
  });
  document.querySelectorAll("[data-title]").forEach((node) => {
    node.title = t(node.dataset.title);
  });
  document.querySelectorAll("[data-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.aria));
  });
  const button = document.getElementById("langBtn");
  if (button) {
    button.textContent = t("language");
    button.setAttribute("aria-label", t("languageAria"));
    button.title = t("languageAria");
  }
}

export function setLanguage(next) {
  lang = next === "my" ? "my" : "en";
  try { localStorage.setItem("mz_lang", lang); } catch {}
  translate();
  document.dispatchEvent(new CustomEvent("languagechange", { detail: { language: lang } }));
}

export function switchLang() {
  setLanguage(lang === "en" ? "my" : "en");
}
