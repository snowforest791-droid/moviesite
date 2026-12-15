import { app, db, imageNode, setImageSource, typeName, el, card } from "./firebase.js";
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getMessaging, getToken, onMessage, isSupported }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";

const $ = (id) => document.getElementById(id);

// localStorage မရတဲ့ browser မှာလည်း site အလုပ်လုပ်အောင်
// load ကို အသုံးမပြုမီ အရင်ကြေညာထားရမည် (Temporal Dead Zone error ကို ကာကွယ်ရန်)
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let movies = [], featured = [], slide = 0, view = "all", current = null, openedFromUrl = false, playerSettings = {}, progressMap = load("mz_progress", {}), activeFrame = null, progressTimer = null, activeMedia = null, activeEpisode = null;
const saved = { list: load("mz_list", []), later: load("mz_later", []) };

const meta = (m) => [typeName(m), m.year || "-", `⭐ ${Number(m.rating || 0).toFixed(1)}`, m.releaseStatus, ...(m.genres || [])].filter(Boolean).join(" • ");
const linkList = (links, subtitleUrl = "") => (links || []).filter((l) => /^https?:\/\//i.test(l.url))
  .map((l) => el("button", {
    type: "button", className: "play-source watch-here", textContent: "🎬 Watch Here",
    title: l.label || "Watch video", "aria-label": `Watch Here — ${l.label || "video"}`,
    onclick: () => playSource(l.url, l.label, current, subtitleUrl)
  }));

function keepFastOptions(url) {
  try {
    const u = new URL(url);
    if (u.hostname !== "keepfast.st" && !u.hostname.endsWith(".keepfast.st")) return u.href;
    const defaults = { autoplay: playerSettings.autoplay ?? 0, title: playerSettings.title ?? false,
      poster: playerSettings.poster ?? true, autonext: playerSettings.autonext ?? 1,
      nextbutton: playerSettings.nextbutton ?? 1, color: playerSettings.color || "ff3d00" };
    if (playerSettings.sub) defaults.sub = playerSettings.sub;
    Object.entries(defaults).forEach(([k,v]) => { if (!u.searchParams.has(k)) u.searchParams.set(k, String(v)); });
    return u.href;
  } catch { return url; }
}
function saveProgress(data) {
  if (!data || typeof data !== "object") return;
  const incoming = data.data && typeof data.data === "object" ? data.data : data;
  const merged = { ...progressMap };
  for (const [key, value] of Object.entries(incoming)) {
    if (value && typeof value === "object") merged[String(key)] = { ...(merged[String(key)] || {}), ...value, last_updated: Date.now() };
  }
  progressMap = merged;
  save("mz_progress", progressMap);
  drawContinue();
}
function drawContinue() {
  const rows = [];
  for (const [key, value] of Object.entries(progressMap)) {
    const m = movies.find(x => String(x.tmdbId) === String(key) || String(x.id) === String(key));
    if (!m || !value || typeof value !== "object") continue;
    if (m.type === "tv" && value.show_progress && typeof value.show_progress === "object") {
      const episodes = Object.values(value.show_progress).filter(Boolean).sort((a,b) => (b.last_updated || 0) - (a.last_updated || 0));
      const ep = episodes[0];
      if (ep) {
        const raw = ep.progress;
        const watched = typeof raw === "number" ? raw : Number(raw?.watched ?? raw?.position ?? raw?.currentTime ?? 0);
        rows.push({ m, watched, duration: Number(raw?.duration || 0), season: ep.season || value.last_season_watched || 1, episode: ep.episode || value.last_episode_watched || 1 });
      }
    } else {
      const p = value.progress || value;
      const watched = Number(p.watched ?? p.position ?? p.currentTime ?? 0);
      const duration = Number(p.duration || 0);
      if (duration > 0 && watched < duration) rows.push({ m, watched, duration, season: null, episode: null });
    }
  }
  $("continueSection").hidden = !rows.length;
  $("continueGrid").replaceChildren(...rows.slice(0, 12).map(({m,watched,duration,season,episode}) => {
    const b = el("button", { type: "button", className: "continue-card", onclick: () => {
      open(m);
      const link = m.anilistId
        ? `https://api.yenime.net/?ani=${encodeURIComponent(m.anilistId)}&ep=${encodeURIComponent(episode || 1)}`
        : season && episode
          ? `https://keepfast.st/embed/tv/${m.tmdbId}/${season}/${episode}`
          : (m.links || []).find(l => /keepfast\.st/i.test(l.url))?.url;
      const resumeLink = duration > 0
        ? (m.anilistId ? withStartAt(link, watched) : withTime(link, watched))
        : link;
      if (link) playSource(resumeLink, m.anilistId ? "Yenime" : "KeepFast", m);
    }}, imageNode(m.posterPath, m.title, "w185", m.posterFallbackUrl),
    el("span", { className: "continue-info" }, el("strong", { textContent: m.title }), el("small", { textContent: season && episode ? `Season ${season} · Episode ${episode}` : "Continue watching" })));
    if (duration > 0) {
      const bar = el("div", { className: "progress-track" }, el("span", { style: `width:${Math.max(0,Math.min(100,watched/duration*100))}%` }));
      b.append(bar);
    } else if (season && episode) {
      b.append(el("small", { className: "progress-label", textContent: `Continue • S${season} E${episode}` }));
    }
    return b;
  }));
}
function withTime(url, seconds) { try { const u = new URL(url); u.searchParams.set("t", String(Math.floor(seconds))); return u.href; } catch { return url; } }
function withStartAt(url, seconds) { try { const u = new URL(url); u.searchParams.set("startAt", String(Math.floor(seconds))); return u.href; } catch { return url; } }
function onKeepFastMessage(event) {
  if (event.origin !== "https://keepfast.st") return;
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "MEDIA_DATA") saveProgress(msg.data);
  if (msg.type === "KF_EVENT" && msg.data) {
    const detail = msg.data;
    if (["pause", "seeked", "ended"].includes(detail.event)) saveProgress(detail.data || detail.progress || detail);
  }
}
window.addEventListener("message", onKeepFastMessage);
function onYenimeMessage(event) {
  if (event.origin !== "https://api.yenime.net") return;
  const message = event.data;
  if (message?.type !== "PLAYER_EVENT" || !message.data || !activeMedia?.id) return;
  const { event: playerEvent, currentTime, duration } = message.data;
  if (!["timeupdate", "pause", "seeked", "ended"].includes(playerEvent)) return;
  const watched = Math.max(0, Number(currentTime) || 0);
  const total = Math.max(0, Number(duration) || 0);
  if (!total) return;
  const key = String(activeMedia.id);
  const next = { ...progressMap };
  if (activeMedia.type === "tv") {
    const old = next[key] || {};
    const showProgress = { ...(old.show_progress || {}) };
    showProgress[String(activeEpisode || 1)] = {
      season: 1, episode: activeEpisode || 1,
      progress: { watched, duration: total }, last_updated: Date.now()
    };
    next[key] = { ...old, show_progress: showProgress, last_season_watched: 1,
      last_episode_watched: activeEpisode || 1, last_updated: Date.now() };
  } else {
    next[key] = { progress: { watched, duration: total }, last_updated: Date.now() };
  }
  progressMap = next;
  save("mz_progress", progressMap);
  drawContinue();
}
window.addEventListener("message", onYenimeMessage);
function playSource(url, label = "Player", media = current, subtitleUrl = "") {
  let safeUrl;
  try { safeUrl = new URL(url, location.href); } catch { return toast("This video link is invalid."); }
  if (!["https:", "http:"].includes(safeUrl.protocol)) return toast("This link cannot be opened.");
  const directVideo = /\.(mp4|webm|ogg)(?:$|[?#])/i.test(safeUrl.href);
  activeMedia = media || current;
  const isYenime = safeUrl.hostname === "api.yenime.net";
  activeEpisode = isYenime ? Number(safeUrl.searchParams.get("ep") || 1) : null;
  $("detail").classList.toggle("yenime-fullscreen", isYenime);
  $("playerFullscreen").hidden = !isYenime;
  const finalUrl = directVideo ? safeUrl.href : keepFastOptions(safeUrl.href);
  const frame = directVideo
    ? el("video", { src: safeUrl.href, controls: true, autoplay: false, playsInline: true, preload: "metadata" })
    : el("iframe", {
        src: finalUrl, title: label,
        allow: "autoplay; fullscreen; picture-in-picture; encrypted-media; screen-wake-lock",
        allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin",
        loading: "eager"
      });
  if (directVideo && /^https:\/\//i.test(subtitleUrl) && /\.vtt(?:$|[?#])/i.test(subtitleUrl)) {
    frame.append(el("track", { kind: "subtitles", src: subtitleUrl, srclang: "en", label: "English", default: true }));
  }
  activeFrame = frame;
  $("media").replaceChildren(frame);
  $("detail").scrollTop = 0;
}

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
  $("heroImg").hidden = !(m.backdropPath || m.posterPath || m.posterFallbackUrl);
  setImageSource($("heroImg"), m.backdropPath || m.posterPath, "w1280", m.posterFallbackUrl);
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
  $("count").textContent = `${found.length} titles`;
  $("status").textContent = found.length ? "" : "No titles found. Try another search or filter.";
  drawHero();
}

function savedButtons() {
  $("dList").textContent = saved.list.includes(current.id) ? "♥ Saved to My List" : "♡ Add to My List";
  $("dLater").textContent = saved.later.includes(current.id) ? "✓ In Watch Later" : "🕒 Watch Later";
}

function toggle(name) {
  const i = saved[name].indexOf(current.id);
  i < 0 ? saved[name].push(current.id) : saved[name].splice(i, 1);
  save("mz_" + name, saved[name]);
  savedButtons();
  render();
}

function open(m) {
  $("detail").classList.remove("yenime-fullscreen");
  $("playerFullscreen").hidden = true;
  current = m;
  const artwork = imageNode(m.backdropPath || m.posterPath, "", "w1280", m.posterFallbackUrl);
  $("media").replaceChildren(...(artwork.hasAttribute("src") ? [artwork] : []));
  $("dTitle").textContent = m.title;
  $("dMeta").textContent = meta(m);
  $("dOverview").textContent = m.overview || "";
  $("dTrailer").hidden = !m.trailerKey;
  $("dReview").textContent = m.review || "";
  $("dReview").hidden = !m.review;
  const movieLinks = linkList(m.links, m.subtitleUrl);
  if (m.subtitleUrl && /^https:\/\//i.test(m.subtitleUrl)) {
    const isOpenSubtitles = /opensubtitles\./i.test(m.subtitleUrl);
    movieLinks.push(el("a", { href: m.subtitleUrl, target: "_blank", rel: "noopener noreferrer", className: "subtitle-link", textContent: isOpenSubtitles ? "Find English subtitles on OpenSubtitles" : "Open English subtitle file" }));
  }
  $("dLinks").replaceChildren(...(movieLinks.length ? movieLinks : [el("p", { className: "muted", textContent: "No streaming sources available yet." })]));
  $("dEpisodes").replaceChildren(...(m.episodes || []).map((ep) => {
    const sources = linkList(ep.links, ep.subtitleUrl);
    return el("details", {},
      el("summary", { textContent: `Season ${ep.season} · Episode ${ep.number} — ${ep.name}` }),
      el("div", { className: "links" },
        ...(sources.length ? sources : [el("p", { className: "muted", textContent: "No streaming links available for this episode." })]),
        ...(ep.subtitleUrl && /^https:\/\//i.test(ep.subtitleUrl) ? [el("a", { href: ep.subtitleUrl, target: "_blank", rel: "noopener noreferrer", className: "subtitle-link", textContent: /opensubtitles\./i.test(ep.subtitleUrl) ? "Find English subtitles on OpenSubtitles" : "Open English subtitle file" })] : [])));
  }));
  const similar = movies.filter((x) => x.id !== m.id && (x.genres || []).some((g) => (m.genres || []).includes(g))).slice(0, 6);
  $("simHead").hidden = !similar.length;
  $("similar").replaceChildren(...similar.map((x) => card(x, () => open(x))));
  savedButtons();
  drawContinue();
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
    else { await navigator.clipboard.writeText(location.href); toast("Link copied."); }
  } catch {}
};
$("closeBtn").onclick = () => $("detail").close();
$("playerFullscreen").onclick = async () => {
  const target = $("media");
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (target.requestFullscreen) await target.requestFullscreen();
    else toast("Fullscreen is not supported by this browser.");
  } catch { toast("Could not enter fullscreen. Use the player fullscreen control instead."); }
};
$("detail").onclose = () => {
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  $("detail").classList.remove("yenime-fullscreen");
  $("playerFullscreen").hidden = true;
  $("media").replaceChildren();
  activeMedia = null;
  activeEpisode = null;
  history.replaceState(null, "", location.pathname);
};

$("tabs").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  view = button.dataset.view;
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b === button));
  $("heading").textContent = view === "all" ? "Discover" : button.textContent.replace(/^\S+\s/, "");
  render();
};
let searchTimer;
$("search").oninput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(render, 160); };
["genre", "year", "sort"].forEach((id) => ($(id).onchange = render));
$("prev").onclick = () => { slide--; drawHero(); };
$("next").onclick = () => { slide++; drawHero(); };
setInterval(() => {
  if (!document.hidden && !$("detail").open && !$("hero").matches(":hover")) { slide++; drawHero(); }
}, 7000);

function applyTheme(theme) {
  const allowed = ["midnight", "light", "ocean", "emerald", "burgundy"];
  document.documentElement.dataset.theme = allowed.includes(theme) ? theme : "midnight";
}
applyTheme(load("mz_theme", "midnight"));
$("themeBtn").onclick = () => {
  const themes = ["midnight", "light", "ocean", "emerald", "burgundy"];
  const currentTheme = document.documentElement.dataset.theme || "midnight";
  const next = themes[(themes.indexOf(currentTheme) + 1) % themes.length];
  applyTheme(next); save("mz_theme", next);
  toast(`Theme: ${next}`);
};
function setChristmasMode(enabled) {
  const decor = $("seasonalDecor");
  decor.hidden = !enabled;
  const layer = $("snowLayer");
  layer.replaceChildren();
  if (!enabled) return;
  const flakes = Array.from({ length: 28 }, (_, i) => {
    const f = el("span", { className: "snowflake", textContent: i % 4 === 0 ? "❄" : "·" });
    f.style.left = `${(i * 37) % 100}%`;
    f.style.animationDelay = `${-(i % 13)}s`;
    f.style.animationDuration = `${10 + (i % 9)}s`;
    f.style.opacity = String(.35 + (i % 5) * .12);
    return f;
  });
  layer.append(...flakes);
}

onSnapshot(doc(db, "settings", "player"), (snap) => { playerSettings = snap.data() || {}; }, () => {});
$("clearProgress").onclick = () => { if (confirm("Clear your Continue Watching history?")) { progressMap = {}; save("mz_progress", progressMap); drawContinue(); } };

onSnapshot(query(collection(db, "movies"), where("published", "==", true)), (snap) => {
  movies = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const starred = movies.filter((m) => m.featured);
  featured = (starred.length ? starred : movies).slice(0, 5);
  fill($("genre"), [...new Set(movies.flatMap((m) => m.genres || []))].sort());
  fill($("year"), [...new Set(movies.map((m) => m.year).filter(Boolean))].sort().reverse());
  render();
  drawContinue();
  const target = movies.find((m) => m.id === new URLSearchParams(location.search).get("movie"));
  if (target && !openedFromUrl) open(target);
  openedFromUrl = true;
}, () => { $("status").textContent = "Unable to load the library. Check Firebase configuration and Firestore rules."; });

onSnapshot(doc(db, "settings", "site"), (snap) => {
  const site = snap.data() || {};
  const name = (!site.siteName || site.siteName === "Movie Zone") ? "Flickverse" : site.siteName;
  applyTheme(site.theme || load("mz_theme", "midnight"));
  setChristmasMode(site.christmasMode === true);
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
    toast("Message sent.");
  } catch { toast("Could not send your message."); }
};

$("notifyBtn").onclick = async () => {
  try {
    if (!(await isSupported())) return toast("Notifications are not supported in this browser.");
    if ((await Notification.requestPermission()) !== "granted") return toast("Notification permission was not granted.");
    const serviceWorkerRegistration = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration });
    await setDoc(doc(db, "tokens", token), { createdAt: serverTimestamp() });
    onMessage(messaging, (p) => toast(`${p.data.title} - ${p.data.body}`));
    toast("Notifications enabled.");
  } catch (e) {
    console.error(e);
    toast("Could not enable notifications: " + e.message);
  }
};
