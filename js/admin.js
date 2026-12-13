import { app, db, card } from "./firebase.js";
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
  catch (err) { say("ဝင်မရပါ: " + err.code); }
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
      edit.onclick = () => pick({ ...d.data(), id: d.id });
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

// Series နဲ့ Movie TMDB ID တူနိုင်လို့ series ကို tv- ခံထားပါတယ်
const docId = (m) => (m.type === "tv" ? "tv-" : "") + m.tmdbId;
const tmdb = (path, params = "") =>
  fetch(`https://api.themoviedb.org/3/${path}?api_key=${encodeURIComponent($("tmdbKey").value.trim())}${params}`)
    .then((r) => { if (!r.ok) throw new Error("TMDB error: " + r.status); return r.json(); });

async function pick(m) {
  picked = null;
  say("");
  const old = await getDoc(doc(db, "movies", docId(m)));
  let extra = {};
  try {
    const full = await tmdb(`${m.type === "tv" ? "tv" : "movie"}/${m.tmdbId}`, "&append_to_response=videos");
    const videos = (full.videos?.results || []).filter((v) => v.site === "YouTube");
    extra = {
      genres: (full.genres || []).map((g) => g.name),
      backdropPath: full.backdrop_path || "",
      trailerKey: (videos.find((v) => v.type === "Trailer") || videos[0])?.key || ""
    };
  } catch (err) { say("Trailer/genre မရပါ (" + err.message + ")"); }
  picked = { ...old.data(), ...m, ...extra };
  $("linkRows").replaceChildren();
  (old.data()?.links || []).forEach((l) => addRow(l.label, l.url));
  if (!$("linkRows").children.length) addRow();
  $("notify").checked = !old.exists();
  $("featured").checked = !!old.data()?.featured;
  $("picked").textContent = "ရွေးထားသည်: " + m.title;
  $("movieForm").scrollIntoView({ behavior: "smooth" });
}

$("searchForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!$("tmdbKey").value.trim()) return say("TMDB API Key ထည့်ပါ");
  try {
    const { results } = await tmdb("search/multi", "&query=" + encodeURIComponent($("query").value));
    const found = results.filter((r) => r.media_type === "movie" || r.media_type === "tv").slice(0, 8);
    say(found.length ? "" : "ရှာမတွေ့ပါ");
    $("results").replaceChildren(...found.map((r) => {
      const m = {
        tmdbId: r.id, type: r.media_type, title: r.title || r.name,
        year: (r.release_date || r.first_air_date || "").slice(0, 4),
        overview: r.overview || "", rating: r.vote_average || 0, posterPath: r.poster_path || ""
      };
      return card(m, () => pick(m));
    }));
  } catch (err) { say(err.message); }
};

$("movieForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!picked) return say("ရုပ်ရှင် အရင်ရွေးပါ");
  const links = [...$("linkRows").children].map((row) => {
    const [a, b] = row.querySelectorAll("input");
    return { label: a.value.trim() || "ကြည့်ရန်", url: b.value.trim() };
  }).filter((l) => /^https?:\/\//i.test(l.url));
  const ref = doc(db, "movies", docId(picked));
  try {
    const old = await getDoc(ref);
    const { tmdbId, title, year, overview, rating, posterPath, type = "movie", genres = [], backdropPath = "", trailerKey = "" } = picked;
    await setDoc(ref, {
      tmdbId, title, year, overview, rating, posterPath, links, type, genres, backdropPath, trailerKey,
      featured: $("featured").checked,
      createdAt: old.data()?.createdAt || serverTimestamp(),
      notifyPending: $("notify").checked
    });
    say("သိမ်းပြီးပါပြီ ✅");
  } catch (err) { say("သိမ်းမရပါ: " + err.message); }
};
