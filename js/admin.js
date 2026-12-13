import { app, db, poster, card } from "./firebase.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { collection, query, orderBy, onSnapshot, doc, getDoc, setDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const auth = getAuth(app);
const say = (t) => ($("status").textContent = t);
let picked = null;
let stop = null;

$("tmdbKey").value = localStorage.getItem("tmdbKey") || "";
$("tmdbKey").onchange = () => localStorage.setItem("tmdbKey", $("tmdbKey").value.trim());

$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("email").value, $("password").value); say(""); }
  catch { say("Email သို့မဟုတ် password မှားနေပါတယ်"); }
};
$("logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, (user) => {
  $("loginForm").hidden = !!user;
  $("panel").hidden = !user;
  stop?.();
  if (!user) return;
  stop = onSnapshot(query(collection(db, "movies"), orderBy("createdAt", "desc")), (snap) => {
    $("list").replaceChildren(...snap.docs.map((d) => {
      const li = document.createElement("li");
      const name = Object.assign(document.createElement("span"), { textContent: d.data().title });
      const edit = Object.assign(document.createElement("button"), { textContent: "ပြင်", className: "ghost" });
      const del = Object.assign(document.createElement("button"), { textContent: "ဖျက်" });
      edit.onclick = () => pick(d.data());
      del.onclick = async () => {
        if (confirm("ဖျက်မှာ သေချာပါသလား?")) await deleteDoc(d.ref);
      };
      li.append(name, edit, del);
      return li;
    }));
  });
});

function addRow(label = "", url = "") {
  const row = document.createElement("div");
  row.className = "row";
  const a = Object.assign(document.createElement("input"), { placeholder: "အမည် (Trailer)", value: label });
  const b = Object.assign(document.createElement("input"), { placeholder: "https://...", type: "url", value: url });
  const x = Object.assign(document.createElement("button"), { type: "button", textContent: "✕", className: "ghost" });
  x.onclick = () => row.remove();
  row.append(a, b, x);
  $("linkRows").append(row);
}
$("addLink").onclick = () => addRow();
addRow();

async function pick(m) {
  picked = m;
  const old = await getDoc(doc(db, "movies", String(m.tmdbId)));
  $("linkRows").replaceChildren();
  (old.data()?.links || []).forEach((l) => addRow(l.label, l.url));
  if (!$("linkRows").children.length) addRow();
  $("notify").checked = !old.exists();
  $("picked").textContent = "ရွေးထားသည်: " + m.title;
  $("movieForm").scrollIntoView({ behavior: "smooth" });
}

$("searchForm").onsubmit = async (e) => {
  e.preventDefault();
  const key = $("tmdbKey").value.trim();
  if (!key) return say("TMDB API Key ထည့်ပါ");
  const res = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent($("query").value)}`);
  if (!res.ok) return say("TMDB error: " + res.status);
  const { results } = await res.json();
  say(results.length ? "" : "ရှာမတွေ့ပါ");
  $("results").replaceChildren(...results.slice(0, 8).map((r) => {
    const m = {
      tmdbId: r.id, title: r.title, year: (r.release_date || "").slice(0, 4),
      overview: r.overview, rating: r.vote_average, posterPath: r.poster_path || ""
    };
    return card(m, () => pick(m));
  }));
};

$("movieForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!picked) return say("ရုပ်ရှင် အရင်ရွေးပါ");
  const links = [...$("linkRows").children].map((row) => {
    const [a, b] = row.querySelectorAll("input");
    return { label: a.value.trim() || "ကြည့်ရန်", url: b.value.trim() };
  }).filter((l) => /^https?:\/\//i.test(l.url));
  const ref = doc(db, "movies", String(picked.tmdbId));
  try {
    const old = await getDoc(ref);
    const { tmdbId, title, year, overview, rating, posterPath } = picked;
    await setDoc(ref, {
      tmdbId, title, year, overview, rating, posterPath, links,
      createdAt: old.data()?.createdAt || serverTimestamp(),
      notifyPending: $("notify").checked
    });
    say("သိမ်းပြီးပါပြီ ✅");
  } catch (err) { say("သိမ်းမရပါ: " + err.message); }
};
