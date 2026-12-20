import { app, db, image, imageNode, setImageSource, typeName, el, card } from "./firebase.js";
import { lang, t, translate, switchLang } from "./i18n.js";
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getMessaging, getToken, onMessage, isSupported }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";

const $ = (id) => document.getElementById(id);
translate();
$("langBtn").onclick = switchLang;
function updateHeading() {
  const headings = { all: t("discover"), movie: t("movies").replace(/^\S+\s/, ""), tv: t("series").replace(/^\S+\s/, ""), list: t("list").replace(/^\S+\s/, ""), later: t("later").replace(/^\S+\s/, "") };
  const title = headings[view] || t("discover");
  $("heading").textContent = view === "all" ? (experienceMode === "animation" ? (lang === "my" ? "ကာတွန်းနှင့် Animation များ" : "Explore Animation") : title) : title;
}
document.addEventListener("languagechange", () => {
  paintExperienceMode(experienceMode);
  updateHeading();
  if (current) {
    savedButtons();
    $("dMeta").textContent = meta(current);
    $("simHead").textContent = t("similar");
    $("dTrailer").textContent = t("trailer");
    $("dShare").textContent = t("share");
    renderDetailSources(current);
  }
  catalogPage = 1;
  render();
  drawContinue();
});

// localStorage မရတဲ့ browser မှာလည်း site အလုပ်လုပ်အောင်
// load ကို အသုံးမပြုမီ အရင်ကြေညာထားရမည် (Temporal Dead Zone error ကို ကာကွယ်ရန်)
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let movies = [], featured = [], slide = 0, view = "all", catalogPage = 1, current = null, openedFromUrl = false, playerSettings = {}, progressMap = load("mz_progress", {}), activeFrame = null, progressTimer = null, activeMedia = null, activeEpisode = null;
let experienceMode = load("mz_experience_mode", "cinema");
const launchParams = new URLSearchParams(location.search);
const launchMode = launchParams.get("mode");
if (["cinema", "animation"].includes(launchMode)) experienceMode = launchMode;
if (!["cinema", "animation"].includes(experienceMode)) experienceMode = "cinema";
const launchView = launchParams.get("view");
if (["all", "movie", "tv", "list", "later"].includes(launchView)) view = launchView;
if (["all", "movie", "tv", "list", "later"].includes(view)) {
  document.querySelectorAll("#tabs [data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
  document.querySelectorAll("[data-dock-view]").forEach((button) => button.classList.toggle("active", button.dataset.dockView === view));
}
const saved = { list: load("mz_list", []), later: load("mz_later", []) };

// TMDB genre IDs and names are both supported so older imported records are classified too.
function contentModeFor(item) {
  if (item?.anilistId || String(item?.metaSource || "").toLowerCase() === "anilist") return "animation";
  if (item?.contentMode === "animation" || item?.contentMode === "cinema") return item.contentMode;
  const genres = (Array.isArray(item?.genres) ? item.genres : [item?.genres]).filter(Boolean).map((g) => {
    if (typeof g === "object") return String(g.name || g.id || "").trim().toLowerCase();
    return String(g).trim().toLowerCase();
  });
  const animationGenres = new Set(["animation", "anime", "cartoon", "cartoons", "kids", "children", "childrens", "children's", "16", "10762"]);
  return genres.some((g) => animationGenres.has(g) || /^(animation|anime|cartoon|kids|children)(\b|\s)/i.test(g)) ? "animation" : "cinema";
}
const modeMovies = () => movies.filter((m) => contentModeFor(m) === experienceMode);
function refreshModeFilters() {
  const subset = modeMovies();
  fill($("genre"), [...new Set(subset.flatMap((m) => (m.genres || []).map((g) => typeof g === "object" ? g.name : g)).filter(Boolean))].sort());
  fill($("year"), [...new Set(subset.map((m) => m.year).filter(Boolean))].sort().reverse());
}
function paintExperienceMode(mode) {
  experienceMode = mode;
  document.documentElement.dataset.experience = mode;
  document.body.dataset.experience = mode;
  $("cinemaModeBtn").classList.toggle("active", mode === "cinema");
  $("animationModeBtn").classList.toggle("active", mode === "animation");
  $("cinemaModeBtn").setAttribute("aria-pressed", String(mode === "cinema"));
  $("animationModeBtn").setAttribute("aria-pressed", String(mode === "animation"));
  const isAnimation = mode === "animation";
  $("modeEyebrow").textContent = isAnimation ? (lang === "my" ? "ကာတွန်းနှင့် မိသားစုဖျော်ဖြေရေးကမ္ဘာ" : "FAMILY & CARTOON UNIVERSE") : (lang === "my" ? "ရုပ်ရှင်လောက" : "THE CINEMA COLLECTION");
  $("modeTitle").textContent = isAnimation ? (lang === "my" ? "Animation ကမ္ဘာ" : "Animation World") : (lang === "my" ? "ရုပ်ရှင်နှင့် ဇာတ်လမ်းတွဲများ" : "Movies & Series");
  $("modeDescription").textContent = isAnimation
    ? (lang === "my" ? "ကလေးများအတွက် ကာတွန်း၊ Anime နှင့် Animation ဇာတ်ကားများကို တစ်နေရာတည်းမှာ ကြည့်ရှုလိုက်ပါ" : "Discover cartoons, anime and animated adventures for the whole family.")
    : (lang === "my" ? "ရင်ခုန်စရာ ရုပ်ရှင်များနှင့် ဇာတ်လမ်းတွဲကောင်းများကို ရုပ်ရှင်ရုံအတွေ့အကြုံနဲ့ ခံစားလိုက်ပါ" : "Enter a cinematic world of unforgettable movies and series.");
  // Decorative icons are optional; don't let missing artwork nodes stop mode switching.
  if ($("modeDecoA")) $("modeDecoA").textContent = isAnimation ? "🪄" : "🎬";
  if ($("modeDecoB")) $("modeDecoB").textContent = isAnimation ? "☁️" : "🍿";
  if ($("modeDecoC")) $("modeDecoC").textContent = isAnimation ? "🦋" : "✦";
  document.querySelector(".brand small").textContent = isAnimation ? "ANIMATION UNIVERSE" : "MOVIES & SERIES";
  updateHeading();
}
async function transitionExperienceMode(nextMode) {
  if (!["cinema", "animation"].includes(nextMode) || nextMode === experienceMode || document.body.classList.contains("mode-changing")) return;
  const overlay = $("modeTransition");
  overlay.dataset.next = nextMode;
  $("transitionSymbol").textContent = nextMode === "animation" ? "✨" : "🎞️";
  $("transitionLabel").textContent = nextMode === "animation" ? "ENTERING ANIMATION WORLD" : "ENTERING THE CINEMA";
  document.body.classList.add("mode-changing");
  overlay.classList.add("active");
  await new Promise((resolve) => setTimeout(resolve, 360));
  paintExperienceMode(nextMode);
  save("mz_experience_mode", nextMode);
  view = "all"; catalogPage = 1; slide = 0;
  $("search").value = ""; $("genre").value = ""; $("year").value = "";
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b.dataset.view === "all"));
  refreshModeFilters();
  drawAmbientPosters();
  render();
  drawContinue();
  window.scrollTo({ top: 0, behavior: "smooth" });
  await new Promise((resolve) => setTimeout(resolve, 440));
  overlay.classList.remove("active");
  document.body.classList.remove("mode-changing");
}
paintExperienceMode(experienceMode);
$("cinemaModeBtn").onclick = () => transitionExperienceMode("cinema");
$("animationModeBtn").onclick = () => transitionExperienceMode("animation");

const localizedType = (m) => lang === "my" ? (m.type === "tv" ? "ဇာတ်လမ်းတွဲ" : "ရုပ်ရှင်") : typeName(m);
const catalogCard = (m, onClick) => {
  const node = card(m, onClick);
  if (m.featured) {
    node.append(el("span", {
      className: "pin-ribbon",
      textContent: "📌 " + (lang === "my" ? "ပင်ထိုးထားသည်" : "PINNED"),
      "aria-label": lang === "my" ? "ပင်ထိုးထားသော အကြောင်းအရာ" : "Pinned title"
    }));
  }
  const badge = node.querySelector(".badge");
  if (badge) badge.textContent = localizedType(m);
  return node;
};
const meta = (m) => [localizedType(m), m.year || "-", `⭐ ${Number(m.rating || 0).toFixed(1)}`, m.releaseStatus, ...(m.genres || [])].filter(Boolean).join(" • ");
const linkList = (links, subtitleUrl = "") => (links || []).filter((l) => /^https?:\/\//i.test(l.url))
  .map((l) => el("button", {
    type: "button", className: "play-source watch-here", textContent: t("watchHere"),
    title: l.label || t("watchVideo"), "aria-label": `${t("watchHere")} — ${l.label || t("watchVideo")}`,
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
    if (!m || contentModeFor(m) !== experienceMode || !value || typeof value !== "object") continue;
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
        ? `https://player.yenime.net/anime/ani/${encodeURIComponent(m.anilistId)}/${encodeURIComponent(episode || 1)}`
        : season && episode
          ? `https://keepfast.st/embed/tv/${m.tmdbId}/${season}/${episode}`
          : (m.links || []).find(l => /keepfast\.st/i.test(l.url))?.url;
      const resumeLink = duration > 0
        ? (m.anilistId ? withStartAt(link, watched) : withTime(link, watched))
        : link;
      if (link) playSource(resumeLink, m.anilistId ? "Yenime" : "KeepFast", m);
    }}, imageNode(m.posterPath, m.title, "w342", m.posterFallbackUrl),
    el("span", { className: "continue-info" }, el("strong", { textContent: m.title }), el("small", { textContent: season && episode ? `${t("season")} ${season} · ${t("episode")} ${episode}` : t("continue") })));
    if (duration > 0) {
      const bar = el("div", { className: "progress-track" }, el("span", { style: `width:${Math.max(0,Math.min(100,watched/duration*100))}%` }));
      b.append(bar);
    } else if (season && episode) {
      b.append(el("small", { className: "progress-label", textContent: `${t("continue")} • S${season} E${episode}` }));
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
  if (!["https://player.yenime.net", "https://api.yenime.net"].includes(event.origin)) return;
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
  try { safeUrl = new URL(url, location.href); } catch { return toast(t("invalidVideo")); }
  if (!["https:", "http:"].includes(safeUrl.protocol)) return toast(t("invalidLink"));
  // Automatically upgrade previously saved Yenime API URLs to the dedicated player page.
  if (safeUrl.hostname === "api.yenime.net") {
    const ani = safeUrl.searchParams.get("ani");
    const episode = safeUrl.searchParams.get("ep") || "1";
    if (ani) {
      const playerUrl = new URL(`https://player.yenime.net/anime/ani/${encodeURIComponent(ani)}/${encodeURIComponent(episode)}`);
      const startAt = safeUrl.searchParams.get("startAt");
      if (startAt) playerUrl.searchParams.set("startAt", startAt);
      safeUrl = playerUrl;
    }
  }
  const directVideo = /\.(mp4|webm|ogg)(?:$|[?#])/i.test(safeUrl.href);
  activeMedia = media || current;
  const isYenime = ["player.yenime.net", "api.yenime.net"].includes(safeUrl.hostname);
  const pathEpisode = safeUrl.pathname.split("/").filter(Boolean).pop();
  activeEpisode = isYenime
    ? Number(safeUrl.hostname === "player.yenime.net" ? (pathEpisode || 1) : (safeUrl.searchParams.get("ep") || 1))
    : null;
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
  $("detail").classList.remove("is-detail");
  $("detail").classList.add("is-playing");
  $("media").replaceChildren(frame);
  $("detail").scrollTop = 0;
  updateDetailNavigation();
}

function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  setTimeout(() => ($("toast").hidden = true), 5000);
}

function drawHero() {
  const featuredForMode = featured.filter((m) => contentModeFor(m) === experienceMode);
  const show = featuredForMode.length && view === "all" && !$("search").value.trim();
  $("hero").hidden = !show;
  if (!show) return;
  slide = (slide + featuredForMode.length) % featuredForMode.length;
  const m = featuredForMode[slide];
  const heroTag = $("hero").querySelector(".tag");
  if (heroTag) heroTag.textContent = lang === "my" ? "📌 ပင်ထိုးထားသော ရွေးချယ်မှု" : "📌 PINNED PICKS";
  $("heroImg").hidden = !(m.backdropPath || m.posterPath || m.posterFallbackUrl);
  setImageSource($("heroImg"), (navigator.onLine && m.backdropPath) ? m.backdropPath : m.posterPath, (navigator.onLine && m.backdropPath) ? "w1280" : "w342", m.posterFallbackUrl);
  $("heroTitle").textContent = m.title;
  $("heroMeta").textContent = meta(m);
  $("heroText").textContent = m.overview || "";
  $("heroOpen").onclick = () => open(m);
  $("pips").replaceChildren(...featuredForMode.map((_, i) =>
    el("button", { className: i === slide ? "active" : "", ariaLabel: `Slide ${i + 1}`, onclick: () => { slide = i; drawHero(); } })));
}

function fill(select, values) {
  const chosen = select.value;
  select.replaceChildren(select.options[0], ...values.map((v) => el("option", { value: v, textContent: v })));
  select.value = values.includes(chosen) ? chosen : "";
}

let ambientPosterSignature = "";
function drawAmbientPosters() {
  const host = $("ambientPosters");
  if (!host || !movies.length) return;
  const candidates = modeMovies().filter((m) => m.posterPath || m.posterFallbackUrl);
  if (!candidates.length) { host.replaceChildren(); ambientPosterSignature = experienceMode + ":none"; return; }
  const signature = experienceMode + ":" + candidates.map((m) => m.id).join("|");
  if (signature === ambientPosterSignature && host.childElementCount) return;
  ambientPosterSignature = signature;

  // Keep this decorative layer intentionally light: four low-resolution poster images,
  // no timers, no network polling, and CSS transforms only.
  const pool = [...candidates];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const mobile = window.matchMedia("(max-width: 700px)").matches;
  const slots = mobile
    ? [
        { left: "-22px", top: "18%" },
        { right: "-24px", top: "35%" },
        { right: "-18px", bottom: "4%" }
      ]
    : [
        { left: "-28px", top: "18%" },
        { right: "-30px", top: "15%" },
        { left: "-18px", bottom: "5%" },
        { right: "-20px", bottom: "7%" }
      ];
  const fragment = document.createDocumentFragment();
  pool.slice(0, slots.length).forEach((movie, index) => {
    const tile = el("div", { className: "poster-float" });
    Object.assign(tile.style, slots[index]);
    tile.style.setProperty("--float-duration", `${21 + Math.round(Math.random() * 14)}s`);
    tile.style.setProperty("--float-delay", `${-Math.round(Math.random() * 18)}s`);
    tile.style.setProperty("--float-shift", `${8 + Math.round(Math.random() * 10)}px`);
    tile.style.setProperty("--poster-tilt", `${Math.round(Math.random() * 8 - 4)}deg`);
    const poster = imageNode(movie.posterPath, "", "w342", movie.posterFallbackUrl);
    poster.alt = "";
    poster.loading = "lazy";
    poster.decoding = "async";
    poster.fetchPriority = "low";
    tile.append(poster);
    fragment.append(tile);
  });
  host.replaceChildren(fragment);
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const found = movies.filter((m) =>
    contentModeFor(m) === experienceMode &&
    (view === "all" || (view === "movie" && m.type !== "tv") || (view === "tv" && m.type === "tv") || saved[view]?.includes(m.id)) &&
    m.title.toLowerCase().includes(q) &&
    (!$("genre").value || (m.genres || []).includes($("genre").value)) &&
    (!$("year").value || m.year === $("year").value));
  if ($("sort").value === "rating") found.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if ($("sort").value === "name") found.sort((a, b) => a.title.localeCompare(b.title));
  const pageSize = window.matchMedia("(max-width: 600px)").matches ? 12 : 24;
  const totalPages = Math.max(1, Math.ceil(found.length / pageSize));
  catalogPage = Math.min(catalogPage, totalPages);
  const start = (catalogPage - 1) * pageSize;
  $("grid").replaceChildren(...found.slice(start, start + pageSize).map((m) => catalogCard(m, () => open(m))));
  $("count").textContent = `${found.length} ${t("count")}`;
  $("status").textContent = found.length ? "" : t("empty");
  const pager = $("catalogPagination");
  pager.hidden = found.length <= pageSize;
  $("pageInfo").textContent = `${catalogPage} / ${totalPages}`;
  $("pagePrev").disabled = catalogPage <= 1;
  $("pageNext").disabled = catalogPage >= totalPages;
  drawHero();
}

function savedButtons() {
  $("dList").textContent = saved.list.includes(current.id) ? t("saved") : t("addList");
  $("dLater").textContent = saved.later.includes(current.id) ? t("inLater") : t("addLater");
}

function toggle(name) {
  const i = saved[name].indexOf(current.id);
  i < 0 ? saved[name].push(current.id) : saved[name].splice(i, 1);
  save("mz_" + name, saved[name]);
  savedButtons();
  render();
}

function renderDetailSources(m) {
  const movieLinks = linkList(m.links, m.subtitleUrl);
  if (m.subtitleUrl && /^https:\/\//i.test(m.subtitleUrl)) {
    const isOpenSubtitles = /opensubtitles\./i.test(m.subtitleUrl);
    movieLinks.push(el("a", { href: m.subtitleUrl, target: "_blank", rel: "noopener noreferrer", className: "subtitle-link", textContent: isOpenSubtitles ? t("subtitleFind") : t("subtitleOpen") }));
  }
  $("dLinks").replaceChildren(...(movieLinks.length ? movieLinks : [el("p", { className: "muted", textContent: t("noSources") })]));
  $("dEpisodes").replaceChildren(...(m.episodes || []).map((ep) => {
    const sources = linkList(ep.links, ep.subtitleUrl);
    return el("details", {},
      el("summary", { textContent: `${t("season")} ${ep.season} · ${t("episode")} ${ep.number} — ${ep.name}` }),
      el("div", { className: "links" },
        ...(sources.length ? sources : [el("p", { className: "muted", textContent: t("noEpisodeSources") })]),
        ...(ep.subtitleUrl && /^https:\/\//i.test(ep.subtitleUrl) ? [el("a", { href: ep.subtitleUrl, target: "_blank", rel: "noopener noreferrer", className: "subtitle-link", textContent: /opensubtitles\./i.test(ep.subtitleUrl) ? t("subtitleFind") : t("subtitleOpen") })] : [])));
  }));
 }

function open(m, updateHistory = true) {
  current = m;
  $("detail").classList.remove("is-playing");
  $("detail").classList.add("is-detail");
  const useBackdrop = Boolean(navigator.onLine && m.backdropPath);
  const artwork = imageNode(useBackdrop ? m.backdropPath : m.posterPath, "", useBackdrop ? "w1280" : "w342", m.posterFallbackUrl);
  if (!useBackdrop) artwork.classList.add("portrait-artwork");
  $("media").replaceChildren(...(artwork.hasAttribute("src") ? [artwork] : []));
  $("dTitle").textContent = m.title;
  $("dMeta").textContent = meta(m);
  $("dOverview").textContent = m.overview || "";
  $("dTrailer").hidden = !m.trailerKey;
  $("dReview").textContent = m.review || "";
  $("dReview").hidden = !m.review;
  renderDetailSources(m);
  const similar = movies.filter((x) => x.id !== m.id && contentModeFor(x) === experienceMode && (x.genres || []).some((g) => (m.genres || []).includes(g))).slice(0, 6);
  $("simHead").hidden = !similar.length;
  $("similar").replaceChildren(...similar.map((x) => catalogCard(x, () => open(x))));
  savedButtons();
  drawContinue();
  if (updateHistory) history.pushState({ flickverseDetail: true, movieId: m.id }, "", "?movie=" + encodeURIComponent(m.id));
  if (!$("detail").open) $("detail").showModal();
  updateDetailNavigation();
  $("detail").scrollTop = 0;
}

$("dTrailer").onclick = () => {
  const frame = el("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(current.trailerKey)}?autoplay=1`,
    title: "Trailer", allow: "autoplay; encrypted-media; picture-in-picture", allowFullscreen: true,
    referrerPolicy: "strict-origin-when-cross-origin"
  });
  $("detail").classList.remove("is-detail");
  $("detail").classList.add("is-playing");
  $("media").replaceChildren(frame);
  $("detail").scrollTop = 0;
  updateDetailNavigation();
};
$("dList").onclick = () => toggle("list");
$("dLater").onclick = () => toggle("later");
$("dShare").onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: current.title, url: location.href });
    else { await navigator.clipboard.writeText(location.href); toast(t("copied")); }
  } catch {}
};
function updateDetailNavigation() {
  const playing = $("detail").classList.contains("is-playing");
  $("detailBackLabel").textContent = playing ? "Details" : "Back";
  $("detailBackBtn").setAttribute("aria-label", playing ? "Back to details" : "Back to library");
}
$("detailBackBtn").onclick = () => {
  if ($("detail").classList.contains("is-playing") && current) {
    open(current, false);
    return;
  }
  $("detail").close();
};
$("detailHomeBtn").onclick = (event) => {
  event.preventDefault();
  $("detail").close();
  view = "all";
  $("search").value = "";
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b.dataset.view === "all"));
  updateHeading();
  render();
  history.replaceState({ flickverseHome: true }, "", location.pathname);
  window.scrollTo({ top: 0, behavior: "smooth" });
};
$("closeBtn").onclick = () => $("detail").close();
window.addEventListener("popstate", () => {
  if ($("detail").open) $("detail").close();
});
$("detail").onclose = () => {
  $("detail").classList.remove("is-detail", "is-playing");
  $("media").replaceChildren();
  activeMedia = null;
  activeEpisode = null;
  if (location.search.includes("movie=")) history.replaceState({ flickverseHome: true }, "", location.pathname);
};

$("tabs").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  view = button.dataset.view;
  catalogPage = 1;
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b === button));
  document.querySelectorAll("[data-dock-view]").forEach((b) => b.classList.toggle("active", b.dataset.dockView === view));
  updateHeading();
  render();
};
let searchTimer;
$("search").oninput = () => { catalogPage = 1; clearTimeout(searchTimer); searchTimer = setTimeout(render, 160); };
["genre", "year", "sort"].forEach((id) => ($(id).onchange = () => { catalogPage = 1; render(); }));
$("pagePrev").onclick = () => { catalogPage = Math.max(1, catalogPage - 1); render(); $("grid").scrollIntoView({ behavior: "smooth", block: "start" }); };
$("pageNext").onclick = () => { catalogPage += 1; render(); $("grid").scrollIntoView({ behavior: "smooth", block: "start" }); };
$("prev").onclick = () => { slide--; drawHero(); };
$("next").onclick = () => { slide++; drawHero(); };
setInterval(() => {
  if (!document.hidden && !$("detail").open && !$("hero").matches(":hover")) { slide++; drawHero(); }
}, 7000);

function applyTheme(theme) {
  const allowed = ["midnight", "light", "ocean", "emerald", "burgundy"];
  const selected = allowed.includes(theme) ? theme : "midnight";
  document.documentElement.dataset.theme = selected;
  const isLight = selected === "light";
  const toggle = $("themeBtn");
  if (toggle) {
    toggle.setAttribute("aria-checked", String(isLight));
    toggle.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
    toggle.title = isLight ? "Switch to dark theme" : "Switch to light theme";
    const icon = toggle.querySelector(".theme-switch-icon");
    if (icon) icon.textContent = isLight ? "☀" : "☾";
    toggle.classList.toggle("is-light", isLight);
  }
}
applyTheme(load("mz_theme", "midnight"));
$("themeBtn").onclick = () => {
  const currentTheme = document.documentElement.dataset.theme || "midnight";
  const next = currentTheme === "light" ? load("mz_dark_theme", "midnight") : "light";
  if (currentTheme !== "light") save("mz_dark_theme", currentTheme);
  applyTheme(next); save("mz_theme", next);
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
$("clearProgress").onclick = () => { if (confirm(t("progressClear"))) { progressMap = {}; save("mz_progress", progressMap); drawContinue(); } };

onSnapshot(query(collection(db, "movies"), where("published", "==", true)), (snap) => {
  movies = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const starred = movies.filter((m) => m.featured && m.published !== false);
  featured = starred.slice(0, 5);
  drawAmbientPosters();
  refreshModeFilters();
  render();
  drawContinue();
  const target = movies.find((m) => m.id === new URLSearchParams(location.search).get("movie"));
  if (target && !openedFromUrl) open(target);
  openedFromUrl = true;
}, () => { $("status").textContent = t("loadFail"); });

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
    toast(t("sent"));
  } catch { toast(t("sendFail")); }
};

$("notifyBtn").onclick = async () => {
  try {
    if (!(await isSupported())) return toast(t("noNotify"));
    if ((await Notification.requestPermission()) !== "granted") return toast(t("denied"));
    const serviceWorkerRegistration = await navigator.serviceWorker.register("sw.js", { scope: "./" });
    await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration });
    await setDoc(doc(db, "tokens", token), { createdAt: serverTimestamp() });
    onMessage(messaging, (p) => toast(`${p.data.title} - ${p.data.body}`));
    toast(t("notifyOn"));
  } catch (e) {
    console.error(e);
    toast(t("notifyFail") + e.message);
  }
};


// ---- Mobile app, installation and offline poster library -------------------
const POSTER_CACHE_LIMIT = 150;
let installPromptEvent = null;
const offlineDialog = $("offlineManager");

function posterUrlFor(item) {
  return image(item?.posterPath, "w342") || (/^https:\/\//i.test(item?.posterFallbackUrl || "") ? item.posterFallbackUrl : "");
}
function uniquePosterUrls(items) {
  return [...new Set((items || []).map(posterUrlFor).filter(Boolean))];
}
async function getPosterCache() {
  if (!("caches" in window)) throw new Error("Offline poster storage is not supported in this browser.");
  return caches.open("flickverse-poster-cache-v1");
}
async function posterCacheInfo() {
  try {
    const cache = await getPosterCache();
    const keys = await cache.keys();
    let bytes = 0;
    for (const request of keys) {
      try { const response = await cache.match(request); const blob = await response?.clone().blob(); bytes += blob?.size || 0; } catch {}
    }
    try { const estimate = await navigator.storage?.estimate?.(); bytes = Math.max(bytes, Number(estimate?.usage) || 0); } catch {}
    return { count: keys.length, bytes };
  } catch { return { count: 0, bytes: 0 }; }
}
function formatBytes(bytes) {
  if (!bytes) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
async function refreshOfflineStats() {
  const info = await posterCacheInfo();
  if ($("offlinePosterCount")) $("offlinePosterCount").textContent = String(info.count);
  if ($("offlineStorageUsed")) $("offlineStorageUsed").textContent = formatBytes(info.bytes);
  if ($("offlineNetworkState")) $("offlineNetworkState").textContent = navigator.onLine ? "Online" : "Offline";
  return info;
}
function workerForOfflineTasks() {
  return navigator.serviceWorker?.controller || null;
}
async function cachePosterUrls(urls, label = "posters") {
  const deduped = [...new Set(urls.filter((url) => /^https:\/\//i.test(url)))];
  if (!deduped.length) { toast("No poster images found to save."); return; }
  const status = $("offlineProgress");
  const cache = await getPosterCache();
  const remaining = [];
  for (const url of deduped) if (!(await cache.match(url))) remaining.push(url);
  if (!remaining.length) {
    if (status) status.textContent = "These posters are already saved for offline use.";
    await refreshOfflineStats();
    return;
  }
  const queue = remaining.slice(0, POSTER_CACHE_LIMIT);
  const omitted = Math.max(0, remaining.length - queue.length);
  if (status) status.textContent = `Saving ${queue.length} ${label}… Keep Flickverse open until it finishes.`;
  let savedCount = 0;
  for (let i = 0; i < queue.length; i++) {
    const url = queue[i];
    try {
      const request = new Request(url, { mode: "no-cors", credentials: "omit" });
      const response = await fetch(request);
      if (response.ok || response.type === "opaque") {
        await cache.put(request, response.clone());
        savedCount++;
      }
    } catch (error) {
      console.warn("Poster could not be cached:", url, error);
    }
    if (status && (i % 5 === 0 || i === queue.length - 1)) {
      status.textContent = `Saving posters… ${i + 1}/${queue.length} checked · ${savedCount} saved`;
    }
  }
  if (status) status.textContent = `${savedCount} poster(s) saved for offline use.${omitted ? ` ${omitted} more remain; tap Save again for the next batch.` : ""}`;
  await refreshOfflineStats();
  if (savedCount) toast(`${savedCount} poster(s) saved offline.`);
}
async function openOfflineManager() {
  if (!offlineDialog.open) offlineDialog.showModal();
  const status = $("offlineProgress");
  if (status) status.textContent = navigator.onLine
    ? "Save posters from the current mode while you are online."
    : "You are offline. Previously saved posters remain available.";
  await refreshOfflineStats();
}
$("offlineDockBtn")?.addEventListener("click", openOfflineManager);
$("offlineClose")?.addEventListener("click", () => offlineDialog.close());
$("offlineSaveMode")?.addEventListener("click", async () => {
  if (!navigator.onLine) { $("offlineProgress").textContent = "Connect to the internet before saving new posters."; return; }
  const items = modeMovies().filter((m) => posterUrlFor(m));
  const urls = uniquePosterUrls(items);
  await cachePosterUrls(urls, experienceMode === "animation" ? "animation posters" : "movie and series posters");
});
$("offlineClear")?.addEventListener("click", async () => {
  if (!confirm("Remove all saved poster images from this device?")) return;
  await caches.delete("flickverse-poster-cache-v1");
  $("offlineProgress").textContent = "Offline poster downloads removed.";
  await refreshOfflineStats();
});
$("dPosterSave")?.addEventListener("click", async () => {
  if (!current) return;
  const url = posterUrlFor(current);
  if (!url) { toast("This title does not have a poster image."); return; }
  await cachePosterUrls([url], "poster");
});

// Bottom navigation mirrors the existing catalog tabs without changing the
// desktop navigation or the two-world experience selector.
document.querySelectorAll("[data-dock-view]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = document.querySelector(`#tabs [data-view="${button.dataset.dockView}"]`);
    target?.click();
    document.querySelectorAll("[data-dock-view]").forEach((item) => item.classList.toggle("active", item === button));
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

// Install prompt is available on supported Android browsers after the PWA
// criteria are met. The native Android APK is built separately by GitHub CI.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPromptEvent = event;
  $("installBtn").hidden = false;
});
$("installBtn")?.addEventListener("click", async () => {
  if (!installPromptEvent) return;
  installPromptEvent.prompt();
  await installPromptEvent.userChoice;
  installPromptEvent = null;
  $("installBtn").hidden = true;
});
window.addEventListener("appinstalled", () => {
  $("installBtn").hidden = true;
  toast("Flickverse installed successfully.");
});

function updateNetworkState() {
  document.body.classList.toggle("is-offline", !navigator.onLine);
  if ($("offlineNetworkState")) $("offlineNetworkState").textContent = navigator.onLine ? "Online" : "Offline";
}
window.addEventListener("online", updateNetworkState);
window.addEventListener("offline", updateNetworkState);
updateNetworkState();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
      await navigator.storage?.persist?.().catch(() => false);
      if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
      refreshOfflineStats();
    } catch (error) { console.warn("Offline support could not be enabled:", error); }
  }, { once: true });
}


// Full-screen Merry Christmas experience: temporarily hide the entire catalog.
const christmasExperience = $("christmasExperience");
const christmasOpen = $("christmasOpen");
const christmasClose = $("christmasClose");
function openChristmasExperience() {
  if (!christmasExperience) return;
  christmasExperience.hidden = false;
  christmasExperience.setAttribute("aria-hidden", "false");
  document.body.classList.add("christmas-active");
  document.body.style.overflow = "hidden";
  christmasClose?.focus();
}
function closeChristmasExperience() {
  if (!christmasExperience) return;
  christmasExperience.hidden = true;
  christmasExperience.setAttribute("aria-hidden", "true");
  document.body.classList.remove("christmas-active");
  document.body.style.overflow = "";
  christmasOpen?.focus();
}
christmasOpen?.addEventListener("click", openChristmasExperience);
christmasClose?.addEventListener("click", closeChristmasExperience);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && christmasExperience && !christmasExperience.hidden) closeChristmasExperience();
});
