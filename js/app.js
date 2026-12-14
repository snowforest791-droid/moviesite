import { app, db, image, typeName, el, card } from "./firebase.js";
import { t, lang, translate, switchLang } from "./i18n.js";
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getMessaging, getToken, onMessage, isSupported }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";

const $ = (id) => document.getElementById(id);
let loaded = false, movies = [], featured = [], slide = 0, view = "all", current = null, openedFromUrl = false;

// localStorage မရတဲ့ browser မှာလည်း site အလုပ်လုပ်အောင်
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const saved = { list: load("mz_list", []), later: load("mz_later", []) };

const meta = (m) => [typeName(m), m.year || "-", `⭐ ${Number(m.rating || 0).toFixed(1)}`, m.releaseStatus, ...(m.genres || [])].filter(Boolean).join(" • ");
// keepfast.st နဲ့ /embed/ link တွေကို website ထဲမှာပဲ ဖွင့်
const isEmbed = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (/(^|\.)keepfast\.st$/.test(u.hostname) || /\/(embed|e)\//.test(u.pathname));
  } catch { return false; }
};
function play(url) {
  // sandbox က ကြော်ငြာ popup နဲ့ စာမျက်နှာလွှဲတာကို တားပေးပါတယ်
  const frame = el("iframe", { title: "Player", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true });
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-forms");
  frame.src = url;
  $("media").replaceChildren(frame, el("a", { href: url, target: "_blank", rel: "noopener noreferrer", className: "newtab", textContent: t("newTab") }));
  $("detail").scrollTop = 0;
}
const linkList = (links) => (links || []).filter((l) => /^https?:\/\//i.test(l.url))
  .map((l) => isEmbed(l.url)
    ? el("button", { type: "button", className: "primary play", textContent: "▶ " + l.label, onclick: () => play(l.url) })
    : el("a", { href: l.url, textContent: l.label, target: "_blank", rel: "noopener noreferrer" }));

function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  setTimeout(() => ($("toast").hidden = true), 5000);
}

function drawHero() {
  const show = featured.length && view === "all" && !$("search").value.trim();
  $("hero").hidden = !show;
  if (!show) return;
  slide = (slide + featured.length) % featured.length;
  const m = featured[slide];
  $("heroImg").hidden = !(m.backdropPath || m.posterPath);
  $("heroImg").src = image(m.backdropPath || m.posterPath, "w1280");
  $("heroTitle").textContent = m.title;
  $("heroMeta").textContent = meta(m);
  $("heroText").textContent = m.overview || "";
  $("heroOpen").onclick = () => open(m);
  $("pips").replaceChildren(...featured.map((_, i) =>
    el("button", { className: i === slide ? "active" : "", ariaLabel: `Slide ${i + 1}`, onclick: () => { slide = i; drawHero(); } })));
}

function fill(select, values) {
  const chosen = select.value;
  select.replaceChildren(select.options[0], ...values.map((v) => el("option", { value: v, textContent: v })));
  select.value = values.includes(chosen) ? chosen : "";
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const found = movies.filter((m) =>
    (view === "all" || (view === "movie" && m.type !== "tv") || (view === "tv" && m.type === "tv") || saved[view]?.includes(m.id)) &&
    m.title.toLowerCase().includes(q) &&
    (!$("genre").value || (m.genres || []).includes($("genre").value)) &&
    (!$("year").value || m.year === $("year").value));
  if ($("sort").value === "rating") found.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if ($("sort").value === "name") found.sort((a, b) => a.title.localeCompare(b.title));
  $("grid").replaceChildren(...found.map((m) => card(m, () => open(m))));
  $("count").textContent = `${found.length} ${t("count")}`;
  $("status").textContent = found.length ? "" : t("empty");
  drawHero();
}

function savedButtons() {
  $("dList").textContent = saved.list.includes(current.id) ? t("inList") : t("addList");
  $("dLater").textContent = saved.later.includes(current.id) ? t("inLater") : "🕒 " + t("later");
}

function toggle(name) {
  const i = saved[name].indexOf(current.id);
  i < 0 ? saved[name].push(current.id) : saved[name].splice(i, 1);
  save("mz_" + name, saved[name]);
  savedButtons();
  render();
}

function open(m) {
  current = m;
  const src = image(m.backdropPath || m.posterPath, "w1280");
  $("media").replaceChildren(...(src ? [el("img", { src, alt: "" })] : []));
  $("dTitle").textContent = m.title;
  $("dMeta").textContent = meta(m);
  $("dOverview").textContent = m.overview || "";
  $("dTrailer").hidden = !m.trailerKey;
  $("dImdb").hidden = !/^tt\d+$/.test(m.imdbId || "");
  $("dImdb").href = `https://www.imdb.com/title/${m.imdbId}/`;
  $("dReview").textContent = m.review || "";
  $("dReview").hidden = !m.review;
  $("dLinks").replaceChildren(...linkList(m.links));
  $("dEpisodes").replaceChildren(...(m.episodes || []).map((ep) => el("details", {},
    el("summary", { textContent: `S${ep.season} E${ep.number} - ${ep.name}` }),
    el("div", { className: "links" }, ...(linkList(ep.links).length ? linkList(ep.links) : [el("p", { className: "muted", textContent: t("noLink") })])))));
  const similar = movies.filter((x) => x.id !== m.id && (x.genres || []).some((g) => (m.genres || []).includes(g))).slice(0, 6);
  $("simHead").hidden = !similar.length;
  $("similar").replaceChildren(...similar.map((x) => card(x, () => open(x))));
  savedButtons();
  history.replaceState(null, "", "?movie=" + m.id);
  if (!$("detail").open) $("detail").showModal();
  $("detail").scrollTop = 0;
}

$("dTrailer").onclick = () => {
  const frame = el("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(current.trailerKey)}?autoplay=1`,
    title: "Trailer", allow: "autoplay; encrypted-media; picture-in-picture", allowFullscreen: true,
    referrerPolicy: "strict-origin-when-cross-origin"
  });
  $("media").replaceChildren(frame);
  $("detail").scrollTop = 0;
};
$("dList").onclick = () => toggle("list");
$("dLater").onclick = () => toggle("later");
$("dShare").onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: current.title, url: location.href });
    else { await navigator.clipboard.writeText(location.href); toast(t("copied")); }
  } catch {}
};
$("closeBtn").onclick = () => $("detail").close();
$("detail").onclose = () => { $("media").replaceChildren(); history.replaceState(null, "", location.pathname); };

function heading() {
  $("heading").textContent = t({ all: "all", movie: "movies", tv: "series", list: "list", later: "later" }[view]);
}
function language() {
  translate();
  $("langBtn").textContent = lang === "en" ? "EN" : "မြန်";
  heading();
  if (loaded) render();
}
$("langBtn").onclick = () => { switchLang(); language(); };

$("tabs").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  view = button.dataset.view;
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b === button));
  heading();
  render();
};
["search", "genre", "year", "sort"].forEach((id) => ($(id).oninput = render));
$("prev").onclick = () => { slide--; drawHero(); };
$("next").onclick = () => { slide++; drawHero(); };
setInterval(() => {
  if (!document.hidden && !$("detail").open && !$("hero").matches(":hover")) { slide++; drawHero(); }
}, 7000);

document.documentElement.dataset.theme = load("mz_theme", "dark");
$("themeBtn").onclick = () => {
  const theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  save("mz_theme", theme);
};

onSnapshot(query(collection(db, "movies"), where("published", "==", true)), (snap) => {
  movies = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const starred = movies.filter((m) => m.featured);
  featured = (starred.length ? starred : movies).slice(0, 5);
  fill($("genre"), [...new Set(movies.flatMap((m) => m.genres || []))].sort());
  fill($("year"), [...new Set(movies.map((m) => m.year).filter(Boolean))].sort().reverse());
  loaded = true;
  render();
  const target = movies.find((m) => m.id === new URLSearchParams(location.search).get("movie"));
  if (target && !openedFromUrl) open(target);
  openedFromUrl = true;
}, () => { $("status").textContent = t("loadFail"); });

onSnapshot(doc(db, "settings", "site"), (snap) => {
  const site = snap.data() || {};
  const name = site.siteName || "Movie Zone";
  document.title = name;
  document.querySelector(".brand b").firstChild.textContent = name;
  $("footName").textContent = name;
  $("announce").textContent = "📢 " + (site.announcement || "");
  $("announce").hidden = !site.announcement;
  const link = /^https?:\/\//i.test(site.adLink || "") ? site.adLink : "";
  $("ad").textContent = site.adText || "";
  link ? ($("ad").href = link) : $("ad").removeAttribute("href");
  $("ad").hidden = !site.adText;
}, () => {});

$("contactForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await addDoc(collection(db, "messages"), { name: $("cName").value.trim(), text: $("cText").value.trim(), createdAt: serverTimestamp() });
    $("contactForm").reset();
    toast(t("sent"));
  } catch { toast(t("sendFail")); }
};

$("notifyBtn").onclick = async () => {
  try {
    if (!(await isSupported())) return toast(t("noNotify"));
    if ((await Notification.requestPermission()) !== "granted") return toast(t("denied"));
    const serviceWorkerRegistration = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration });
    await setDoc(doc(db, "tokens", token), { createdAt: serverTimestamp() });
    onMessage(messaging, (p) => toast(`${p.data.title} - ${p.data.body}`));
    toast(t("notifyOn"));
  } catch (e) {
    console.error(e);
    toast(t("failed") + e.message);
  }
};

language();
