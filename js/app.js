import { app, db, poster, card } from "./firebase.js";
import { collection, query, orderBy, onSnapshot, doc, setDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getMessaging, getToken, onMessage, isSupported }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";

const $ = (id) => document.getElementById(id);
let movies = [];
let openedFromUrl = false;

function show(m) {
  $("dPoster").src = poster(m.posterPath);
  $("dTitle").textContent = m.title;
  $("dMeta").textContent = `${m.year || "-"} • ⭐ ${Number(m.rating || 0).toFixed(1)}`;
  $("dOverview").textContent = m.overview || "";
  $("dLinks").replaceChildren(...(m.links || [])
    .filter((l) => /^https?:\/\//i.test(l.url))
    .map((l) => Object.assign(document.createElement("a"),
      { href: l.url, textContent: l.label, target: "_blank", rel: "noopener noreferrer" })));
  $("detail").showModal();
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const found = movies.filter((m) => m.title.toLowerCase().includes(q));
  $("grid").replaceChildren(...found.map((m) => card(m, () => show(m))));
  $("status").textContent = found.length ? "" : "ရုပ်ရှင် မရှိသေးပါ";
}

onSnapshot(query(collection(db, "movies"), orderBy("createdAt", "desc")), (snap) => {
  movies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  render();
  const id = new URLSearchParams(location.search).get("movie");
  const target = movies.find((m) => m.id === id);
  if (target && !openedFromUrl) { openedFromUrl = true; show(target); }
}, () => { $("status").textContent = "Data ဖတ်မရပါ။ config.js နဲ့ Firestore rules ကို စစ်ပါ။"; });

$("search").oninput = render;
$("closeBtn").onclick = () => $("detail").close();

function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  setTimeout(() => ($("toast").hidden = true), 5000);
}

$("notifyBtn").onclick = async () => {
  try {
    if (!(await isSupported())) return toast("ဒီ browser မှာ notification မရပါ");
    if ((await Notification.requestPermission()) !== "granted") return toast("ခွင့်မပြုထားပါ");
    const serviceWorkerRegistration = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration });
    await setDoc(doc(db, "tokens", token), { createdAt: serverTimestamp() });
    onMessage(messaging, (p) => toast(`${p.data.title} - ${p.data.body}`));
    toast("အသိပေးချက် ဖွင့်ပြီးပါပြီ ✅");
  } catch (e) {
    console.error(e);
    toast("မအောင်မြင်ပါ: " + e.message);
  }
};
