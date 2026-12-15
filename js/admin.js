import { app, db, imageNode, el, card } from "./firebase.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { collection, query, orderBy, onSnapshot, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const auth = getAuth(app);
const say = (t) => ($("status").textContent = t);
let items = [], editing = null, episodes = [], stops = [], timer, searchNo = 0, pickNo = 0, playerDefaults = {};

// Error ဖြစ်ရင် မြင်ရအောင်
const run = async (task, done) => {
  try { await task(); if (done) say(done); }
  catch (err) { console.error(err); say("မအောင်မြင်ပါ: " + (err.code || err.message)); }
};

/* ---------- Login ---------- */
$("loginForm").onsubmit = (e) => {
  e.preventDefault();
  say("ဝင်နေပါသည်...");
  run(() => signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value), "");
};
$("logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, (user) => {
  $("loginForm").hidden = !!user;
  ["panel", "tabs", "logoutBtn"].forEach((id) => ($(id).hidden = !user));
  stops.forEach((s) => s());
  stops = [];
  if (user) start();
});

const fail = (err) => say("Data ဖတ်မရပါ (" + err.code + ")။ Firestore rules နဲ့ admin UID ကို စစ်ပါ။");

function start() {
  stops.push(onSnapshot(query(collection(db, "movies"), orderBy("createdAt", "desc")), (snap) => {
    items = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    // ယခင် version က တင်ထားတာတွေကို published သတ်မှတ်ပေး
    items.filter((m) => m.published === undefined)
      .forEach((m) => run(() => updateDoc(doc(db, "movies", m.id), { published: true })));
    drawStats();
    fillLibraryFilters();
    drawList();
  }, fail));
  stops.push(onSnapshot(query(collection(db, "messages"), orderBy("createdAt", "desc")), (snap) => {
    $("inbox").replaceChildren(...(snap.docs.length ? snap.docs.map((d) => {
      const m = d.data();
      return el("li", {},
        el("span", {}, el("strong", { textContent: m.name }), el("br"), m.text),
        el("button", { textContent: "ဖျက်", onclick: () => run(() => deleteDoc(d.ref)) }));
    }) : [el("li", { textContent: "စာ မရှိသေးပါ" })]));
  }, fail));
  run(async () => {
    $("tmdbKey").value = (await getDoc(doc(db, "private", "tmdb"))).data()?.key || "";
    const s = (await getDoc(doc(db, "settings", "site"))).data() || {};
    $("sName").value = (!s.siteName || s.siteName === "Movie Zone") ? "Flickverse" : s.siteName;
    $("sAnnounce").value = s.announcement || "";
    $("sAdText").value = s.adText || "";
    $("sAdLink").value = s.adLink || "";
    $("sTheme").value = s.theme || "midnight";
    $("sChristmas").checked = s.christmasMode === true;
    const player = (await getDoc(doc(db, "settings", "player"))).data() || {};
    playerDefaults = player;
    $("kfColor").value = player.color || "ff3d00";
    $("kfSub").value = player.sub || "";
    $("kfAutoplay").value = String(player.autoplay ?? 0);
    $("kfAutonext").value = String(player.autonext ?? 1);
    $("kfTitle").value = String(player.title ?? false);
    $("kfPoster").value = String(player.poster ?? true);
    $("kfNextButton").value = String(player.nextbutton ?? 1);
  });
}

function tab(name) {
  [...$("tabs").children].forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  say("");
}
$("tabs").onclick = (e) => { const b = e.target.closest("button"); if (b) tab(b.dataset.tab); };

function drawStats() {
  const count = (fn) => items.filter(fn).length;
  $("stats").replaceChildren(...[
    ["စုစုပေါင်း", items.length],
    ["Movies", count((m) => m.type !== "tv")],
    ["Series", count((m) => m.type === "tv")],
    ["Draft", count((m) => m.published === false)],
    ["Slide မှာပြ", count((m) => m.featured)],
    ["Link မရှိသေး", count((m) => !m.links?.length && !m.episodes?.some((x) => x.links?.length))]
  ].map(([label, n]) => el("div", {}, el("b", { textContent: n }), el("span", { textContent: label }))));
}

function fillLibraryFilters() {
  const update = (id, values) => {
    const select = $(id), chosen = select.value;
    select.replaceChildren(select.options[0], ...values.map((v) => el("option", { value: v, textContent: v })));
    select.value = values.includes(chosen) ? chosen : "";
  };
  update("libGenre", [...new Set(items.flatMap((m) => m.genres || []))].sort());
  update("libYear", [...new Set(items.map((m) => String(m.year || "")).filter(Boolean))].sort().reverse());
}
function drawList() {
  const q = $("libSearch").value.trim().toLowerCase();
  const genre = $("libGenre").value, year = $("libYear").value, type = $("libType").value;
  const found = items.filter((m) => m.title.toLowerCase().includes(q) && (!genre || (m.genres || []).includes(genre)) && (!year || String(m.year) === year) && (!type || (m.type || "movie") === type));
  $("libraryCount").textContent = `${found.length} / ${items.length} titles`;
  $("list").replaceChildren(...found.map((m) =>
    el("li", {},
      Object.assign(imageNode(m.posterPath, "", "w92", m.posterFallbackUrl), { className: "thumb" }),
      el("span", { textContent: `${m.title} (${m.year || "-"})${m.published === false ? " • Draft" : ""}` }),
      el("button", { className: "ghost", textContent: "ပြင်", onclick: () => { fillForm(m, m.id); tab("editor"); } }),
      el("button", { textContent: "ဖျက်", onclick: () => {
        if (confirm(`"${m.title}" ကို ဖျက်မှာ သေချာပါသလား?`)) run(() => deleteDoc(doc(db, "movies", m.id)), "ဖျက်ပြီးပါပြီ");
      } }))));
}
["libSearch", "libGenre", "libYear", "libType"].forEach((id) => $(id).addEventListener("input", drawList));

/* ---------- TMDB ---------- */
async function tmdb(path, params = {}) {
  const key = $("tmdbKey").value.trim();
  if (!key) throw new Error("Settings မှာ TMDB key အရင်ထည့်ပါ");
  const url = new URL("https://api.themoviedb.org/3/" + path);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const options = {};
  if (key.startsWith("eyJ")) options.headers = { Authorization: "Bearer " + key };
  else url.searchParams.set("api_key", key);
  const res = await fetch(url, options);
  if (!res.ok) throw new Error("TMDB error " + res.status);
  return res.json();
}

// Metadata Source: TMDB သို့မဟုတ် AniList
async function anilistSearch(search) {
  const query = `query ($search: String!) {
    Page(page: 1, perPage: 12) {
      media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        id idMal format episodes seasonYear
        startDate { year }
        title { romaji english native userPreferred }
        coverImage { extraLarge large }
        bannerImage
        description(asHtml: false)
        averageScore genres status
        trailer { id site }
      }
    }
  }`;
  const response = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables: { search } })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.errors?.length) {
    throw new Error(payload.errors?.[0]?.message || `AniList API error ${response.status}`);
  }
  return payload.data?.Page?.media || [];
}

function updateSearchMode() {
  clearTimeout(timer);
  const source = $("metaSource").value;
  const isAniList = source === "anilist";
  $("searchHeading").textContent = isAniList ? "AniList မှ Anime ရှာရန်" : "TMDB မှ ရှာရန်";
  $("query").placeholder = isAniList ? "Anime Movie / Series အမည် ရိုက်ပါ..." : "Movie / Series အမည် ရိုက်ပါ...";
  $("metaSourceNote").textContent = isAniList
    ? "AniList က Anime metadata ကို အခမဲ့ ရယူပေးပါမည်။ API Key မလိုပါ။ ရွေးပြီးသည့်အခါ Yenime Embed Link ကို အလိုအလျောက်ဖန်တီးပါမည်။"
    : "TMDB မှ ရှာဖွေပါမည်။ TMDB API Key လိုအပ်ပါသည်။ KeepFast Auto Link ကို မူလအတိုင်း ထည့်ပေးပါမည်။";
  $("results").replaceChildren();
  searchNo++;
}
$("metaSource").onchange = updateSearchMode;

function stripDescription(value) {
  const parser = new DOMParser().parseFromString(String(value || ""), "text/html");
  return (parser.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}
const yenimeUrl = (anilistId, episode = 1) =>
  anilistId ? `https://player.yenime.net/anime/ani/${encodeURIComponent(anilistId)}/${encodeURIComponent(episode)}` : "";
const anilistDocId = (anilistId) => `ani-${anilistId}`;

function importAniList(media) {
  const mine = ++pickNo;
  say("AniList မှ Anime အချက်အလက် ယူနေပါသည်...");
  run(async () => {
    const anilistId = Number(media.id);
    if (!Number.isInteger(anilistId) || anilistId <= 0) throw new Error("AniList ID မမှန်ပါ");
    const id = anilistDocId(anilistId);
    const existing = items.find((item) => item.id === id);
    if (existing) {
      fillForm(existing, id);
      $("results").replaceChildren();
      return say("ဒီ Anime ကို တင်ပြီးသားဖြစ်လို့ ပြင်ဆင်ရန် ဖွင့်ထားပါသည်");
    }
    if (mine !== pickNo) return;
    const type = media.format === "MOVIE" ? "movie" : "tv";
    const title = media.title?.english || media.title?.romaji || media.title?.native || media.title?.userPreferred || `Anime ${anilistId}`;
    const year = media.startDate?.year || media.seasonYear || "";
    const rating = Math.round((Number(media.averageScore || 0) / 10) * 10) / 10;
    const episodeCount = type === "tv" ? Math.min(500, Math.max(0, Number(media.episodes) || 0)) : 0;
    const generatedEpisodes = Array.from({ length: episodeCount }, (_, index) => {
      const number = index + 1;
      return { season: 1, number, name: `Episode ${number}`, links: [{ label: "Yenime", url: yenimeUrl(anilistId, number) }] };
    });
    const statusMap = { FINISHED: "Completed", RELEASING: "Ongoing", NOT_YET_RELEASED: "Coming Soon", CANCELLED: "Completed", HIATUS: "Ongoing" };
    fillForm({
      metaSource: "anilist", anilistId, malId: media.idMal || null, tmdbId: null, type, title, year: String(year || ""), rating,
      genres: media.genres || [], overview: stripDescription(media.description), posterPath: media.coverImage?.extraLarge || media.coverImage?.large || "",
      backdropPath: media.bannerImage || "", trailerKey: media.trailer?.site?.toLowerCase() === "youtube" ? media.trailer.id : "",
      subtitleUrl: openSubtitlesSearchUrl(title, year), releaseStatus: statusMap[media.status] || "",
      episodes: generatedEpisodes, links: type === "movie" ? [{ label: "Yenime", url: yenimeUrl(anilistId, 1) }] : []
    }, null);
    $("results").replaceChildren();
    say(type === "movie"
      ? "AniList Anime Movie အချက်အလက်နဲ့ Yenime Link ထည့်ပြီးပါပြီ။ Save လုပ်ပါ။"
      : episodeCount
        ? `AniList အချက်အလက်နဲ့ Episode ${episodeCount} ပိုင်း၊ Yenime Auto Link များ ထည့်ပြီးပါပြီ။ Save လုပ်ပါ။`
        : "AniList အချက်အလက် ထည့်ပြီးပါပြီ။ Episode အရေအတွက် မပါလို့ လိုအပ်ရင် Episode ကိုယ်တိုင်ထည့်ပါ။");
  });
}

// စာရိုက်ရပ်တာနဲ့ ရွေးထားတဲ့ Metadata Source မှ အလိုလိုရှာ
$("query").oninput = () => {
  clearTimeout(timer);
  const q = $("query").value.trim();
  const mine = ++searchNo;
  if (q.length < 2) return $("results").replaceChildren();
  timer = setTimeout(() => run(async () => {
    if ($("metaSource").value === "anilist") {
      const found = await anilistSearch(q);
      if (mine !== searchNo) return;
      say(found.length ? "" : "AniList မှ Anime မတွေ့ပါ");
      $("results").replaceChildren(...found.map((r) => {
        const type = r.format === "MOVIE" ? "movie" : "tv";
        const title = r.title?.english || r.title?.romaji || r.title?.native || `Anime ${r.id}`;
        return card({ title, type, posterPath: r.coverImage?.large || r.coverImage?.extraLarge || "",
          year: String(r.startDate?.year || r.seasonYear || ""), rating: Number(r.averageScore || 0) / 10 }, () => importAniList(r));
      }));
      return;
    }
    const { results } = await tmdb("search/multi", { query: q });
    if (mine !== searchNo) return;
    const found = results.filter((r) => r.media_type === "movie" || r.media_type === "tv").slice(0, 9);
    say(found.length ? "" : "ရှာမတွေ့ပါ");
    $("results").replaceChildren(...found.map((r) => card({
      title: r.title || r.name, type: r.media_type, posterPath: r.poster_path,
      year: (r.release_date || r.first_air_date || "").slice(0, 4), rating: r.vote_average
    }, () => importTitle(r.media_type, r.id))));
  }), 450);
};

// Series နဲ့ Movie TMDB ID တူနိုင်လို့ series ကို tv- ခံ
const docId = (type, tmdbId) => (type === "tv" ? "tv-" : "") + tmdbId;

function importTitle(type, tmdbId) {
  const mine = ++pickNo;
  say("အချက်အလက် ယူနေပါသည်...");
  run(async () => {
    const id = docId(type, tmdbId);
    const existing = items.find((m) => m.id === id);
    if (existing) { fillForm(existing, id); $("results").replaceChildren(); return say("တင်ပြီးသားမို့ ပြင်ဆင်ရန် ဖွင့်ထားပါသည်"); }
    const d = await tmdb(`${type}/${tmdbId}`, { append_to_response: "videos,external_ids", include_video_language: "en,null" });
    if (mine !== pickNo) return;
    const videos = (d.videos?.results || []).filter((v) => v.site === "YouTube");
    const best = videos.find((v) => v.type === "Trailer" && v.official) ||
      videos.find((v) => v.type === "Trailer") || videos.find((v) => v.type === "Teaser") || videos[0];
    fillForm({
      tmdbId, imdbId: d.imdb_id || d.external_ids?.imdb_id || "", type, title: d.title || d.name,
      year: (d.release_date || d.first_air_date || "").slice(0, 4),
      rating: Math.round((d.vote_average || 0) * 10) / 10,
      genres: (d.genres || []).map((g) => g.name),
      overview: d.overview || "", posterPath: d.poster_path || "", backdropPath: d.backdrop_path || "",
      trailerKey: best?.key || "",
      subtitleUrl: openSubtitlesSearchUrl(d.title || d.name, (d.release_date || d.first_air_date || "").slice(0, 4)),
      releaseStatus: type === "tv" ? (d.status === "Ended" ? "Completed" : "Ongoing") : ""
    }, null);
    $("results").replaceChildren();
    say(best ? "အချက်အလက်နဲ့ Trailer ဝင်ပါပြီ ✅" : "Trailer မတွေ့ပါ၊ ကိုယ်တိုင်ထည့်နိုင်ပါသည်");
  });
}

/* ---------- Form ---------- */
function openSubtitlesSearchUrl(title, year = "", season = null, episode = null) {
  const slug = String(title || "").trim().toLowerCase().normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return "";
  let url = `https://www.opensubtitles.org/en/search2/sublanguageid-eng/moviename-${slug}`;
  if (season && episode) url += `/season-${season}/episode-${episode}`;
  return url;
}
function linkRow(label = "", url = "") {
  const row = el("div", { className: "row" },
    el("input", { placeholder: "Server အမည်", value: label }),
    el("input", { placeholder: "HTTPS URL သို့ iframe HTML code", type: "text", value: url }),
    el("button", { type: "button", className: "ghost", textContent: "✕", onclick: () => row.remove() }));
  return row;
}
function normalizeEmbedInput(value) {
  const raw = (value || "").trim();
  if (!raw) return "";
  // HTML iframe code ထဲက src ကိုသာ ယူပြီး သိမ်းမည်
  const src = raw.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
  const url = src || raw;
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
  } catch { return ""; }
}
const readLinks = (box) => [...box.children].map((row) => {
  const [a, b] = row.querySelectorAll("input");
  return { label: a.value.trim() || "ကြည့်ရန်", url: normalizeEmbedInput(b.value) };
}).filter((l) => l.url);
$("addLink").onclick = () => $("linkRows").append(linkRow());

function drawEpisodes() {
  episodes.sort((a, b) => a.season - b.season || a.number - b.number);
  $("episodes").replaceChildren(...episodes.map((ep) => {
    const links = el("div", {}, ...(ep.links || []).map((l) => linkRow(l.label, l.url)));
    const sync = () => { ep.links = readLinks(links); };
    links.oninput = sync;
    links.onclick = () => queueMicrotask(sync);
    const subtitleInput = el("input", {
      type: "url", placeholder: "Subtitle URL သို့ OpenSubtitles Search URL",
      value: ep.subtitleUrl || openSubtitlesSearchUrl(editing?.title || $("fTitle").value, $("fYear").value, ep.season, ep.number),
      oninput: (e) => { ep.subtitleUrl = e.target.value.trim(); }
    });
    const fileInput = el("input", { type: "file", accept: ".srt,.vtt,.ass,.ssa,text/plain,text/vtt" });
    const uploadStatus = el("p", { className: "muted", textContent: "Subtitle ဖိုင် မတင်ရသေးပါ။" });
    const uploadButton = el("button", { type: "button", className: "ghost", textContent: "☁️ Episode Subtitle တင်မည်" });
    const details = el("details", {},
      el("summary", { textContent: `S${ep.season} E${ep.number} - ${ep.name}${ep.links?.length ? " ✅" : ""}` }),
      links,
      el("label", { textContent: "Episode Subtitle URL" }, subtitleInput),
      el("div", { className: "subtitle-upload" }, fileInput, uploadButton, uploadStatus),
      el("button", { type: "button", className: "ghost", textContent: "+ Link", onclick: () => links.append(linkRow()) }),
      el("button", { type: "button", className: "ghost", textContent: "Episode ဖျက်", onclick: () => { episodes.splice(episodes.indexOf(ep), 1); drawEpisodes(); } })
    );
    uploadButton.onclick = async () => {
      uploadButton.disabled = true;
      uploadStatus.textContent = "Subtitle တင်နေပါသည်...";
      try {
        const url = await uploadSubtitleFile(fileInput.files?.[0]);
        ep.subtitleUrl = url;
        subtitleInput.value = url;
        fileInput.value = "";
        uploadStatus.textContent = "Upload အောင်မြင်ပါပြီ။ Movie ကို Save လုပ်ပါ။";
      } catch (error) {
        uploadStatus.textContent = "Upload မအောင်မြင်ပါ: " + error.message;
      } finally {
        uploadButton.disabled = false;
      }
    };
    return details;
  }));
}
function addEpisodes(list) {
  list.forEach((x) => {
    if (!episodes.some((e) => e.season === x.season && e.number === x.number)) episodes.push(x);
  });
  drawEpisodes();
}
const seasonNo = () => editing?.anilistId ? 1 : Math.max(1, Math.floor(+$("season").value) || 1);
$("loadSeason").onclick = () => run(async () => {
  if (editing?.anilistId) throw new Error("AniList က Season ခွဲစာရင်းကို မပေးပါ။ AniList Series အတွက် Episode များကို အလိုအလျောက်ထည့်ထားပြီး မပါသေးပါက + Episode ကိုယ်တိုင်ထည့် ကို အသုံးပြုပါ။");
  if (!editing?.tmdbId) throw new Error("TMDB မှ ရွေးထားတဲ့ series ဖြစ်ရပါမည်");
  const current = pickNo, season = seasonNo();
  const data = await tmdb(`tv/${editing.tmdbId}/season/${season}`);
  if (current !== pickNo) return;
  addEpisodes(data.episodes.map((e) => ({ season, number: e.episode_number, name: e.name, links: [] })));
  say(`Season ${season}: ${data.episodes.length} ပိုင်း`);
});
$("addEpisode").onclick = () => {
  const season = seasonNo();
  const number = 1 + Math.max(0, ...episodes.filter((e) => e.season === season).map((e) => e.number));
  addEpisodes([{ season, number, name: "Episode " + number,
    links: editing?.anilistId ? [{ label: "Yenime", url: yenimeUrl(editing.anilistId, number) }] : [] }]);
};
const syncType = () => {
  $("episodeBox").hidden = $("fType").value !== "tv";
  const isAniList = !!editing?.anilistId;
  $("anilistEpisodeNote").hidden = !isAniList || $("fType").value !== "tv";
  $("season").disabled = isAniList;
  $("loadSeason").disabled = isAniList;
  if (isAniList) $("season").value = "1";
};
$("fType").onchange = syncType;

function fillForm(m, id) {
  pickNo++;
  editing = { id, tmdbId: m.tmdbId || null, anilistId: m.anilistId || null, malId: m.malId || null,
    metaSource: m.metaSource || (m.anilistId ? "anilist" : m.tmdbId ? "tmdb" : $("metaSource").value || "tmdb"),
    imdbId: m.imdbId || "", title: m.title || "", createdAt: m.createdAt || null, notifyPending: !!m.notifyPending };
  $("metaSource").value = editing.metaSource;
  updateSearchMode();
  $("formTitle").textContent = id ? "ပြင်ဆင်ရန်: " + m.title : "အသစ်ထည့်ရန်";
  const values = {
    fTitle: m.title, fType: m.type || "movie", fYear: m.year, fRating: m.rating, fRelease: m.releaseStatus,
    fGenres: (m.genres || []).join(", "), fOverview: m.overview, fReview: m.review,
    fPoster: m.posterPath, fPosterFallback: m.posterFallbackUrl, fBackdrop: m.backdropPath, fTrailer: m.trailerKey,
    fSubtitleUrl: m.subtitleUrl || openSubtitlesSearchUrl(m.title, m.year)
  };
  Object.entries(values).forEach(([k, v]) => ($(k).value = v ?? ""));
  $("fPublished").checked = m.published !== false;
  $("fFeatured").checked = !!m.featured;
  $("fNotify").checked = !id || !!m.notifyPending;
  $("linkRows").replaceChildren(...(m.links?.length ? m.links : [{}]).map((l) => linkRow(l.label, l.url)));
  episodes = structuredClone(m.episodes || []);
  drawEpisodes();
  $("fPosterFile").value = "";
  $("fSubtitleFile").value = "";
  $("subtitleUploadStatus").textContent = "Subtitle ဖိုင်ကို R2 သို့တင်ပြီး URL ကို အလိုအလျောက်ဖြည့်နိုင်ပါသည်။";
  $("r2UploadStatus").textContent = "Poster fallback URL ကို လိုအပ်ပါက R2 သို့ အသစ်တင်နိုင်ပါသည်။";
  syncType();
}
const reset = () => { fillForm({}, null); $("query").value = ""; $("results").replaceChildren(); };
$("resetBtn").onclick = reset;
reset();

function keepFastUrl(type, tmdbId, season, episode) {
  if (!tmdbId) return "";
  const base = type === "tv"
    ? (season && episode ? `https://keepfast.st/embed/tv/${tmdbId}/${season}/${episode}` : `https://keepfast.st/embed/tv/${tmdbId}`)
    : `https://keepfast.st/embed/movie/${tmdbId}`;
  const options = { autoplay: playerDefaults.autoplay ?? 0, title: playerDefaults.title ?? false,
    poster: playerDefaults.poster ?? true, autonext: playerDefaults.autonext ?? 1,
    nextbutton: playerDefaults.nextbutton ?? 1, color: playerDefaults.color || "ff3d00" };
  if (playerDefaults.sub) options.sub = playerDefaults.sub;
  return base + "?" + new URLSearchParams(options).toString();
}

const youtubeId = (v) => v.trim().match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/)?.[1] || (/^[\w-]{1,20}$/.test(v.trim()) ? v.trim() : "");

async function uploadPosterFallback() {
  const file = $("fPosterFile").files?.[0];
  if (!file) throw new Error("အရင်ဆုံး Poster ပုံဖိုင်ကို ရွေးပါ");
  if (file.size > 10 * 1024 * 1024) throw new Error("Poster ဖိုင်အရွယ်အစား 10 MB ထက် မကျော်ရပါ");
  const endpoint = String(self.R2_UPLOAD_ENDPOINT || "").trim().replace(/\/+$/, "");
  if (!endpoint) throw new Error("config.js ထဲက R2_UPLOAD_ENDPOINT ကို Worker URL နဲ့ ဖြည့်ရန်လိုပါတယ်");
  if (!auth.currentUser) throw new Error("Admin account နဲ့ ပြန်ဝင်ပါ");

  const token = await auth.currentUser.getIdToken();
  const body = new FormData();
  body.set("file", file, file.name);
  body.set("kind", "poster");
  const response = await fetch(`${endpoint}/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success || !result.url) {
    throw new Error(result.error || `R2 upload မအောင်မြင်ပါ (${response.status})`);
  }
  $("fPosterFallback").value = result.url;
  $("fPosterFile").value = "";
  return result.url;
}

$("uploadPosterBtn").onclick = async () => {
  const button = $("uploadPosterBtn");
  button.disabled = true;
  $("r2UploadStatus").textContent = "R2 သို့ Poster တင်နေပါသည်...";
  try {
    const url = await uploadPosterFallback();
    $("r2UploadStatus").textContent = "Upload အောင်မြင်ပါပြီ။ URL ကို Fallback field ထဲဖြည့်ပြီးပါပြီ။ Movie ကို Save လုပ်ပါ။";
    say("R2 Poster upload အောင်မြင်ပါပြီ ✅");
  } catch (err) {
    console.error(err);
    $("r2UploadStatus").textContent = "Upload မအောင်မြင်ပါ: " + err.message;
    say("R2 upload မအောင်မြင်ပါ: " + err.message);
  } finally {
    button.disabled = false;
  }
};

async function uploadSubtitleFile(file) {
  if (!file) throw new Error("Subtitle ဖိုင်ကို အရင်ရွေးပါ");
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error("Subtitle ဖိုင်သည် 5 MB အောက် ဖြစ်ရပါမည်");
  if (!/\.(srt|vtt|ass|ssa)$/i.test(file.name)) throw new Error(".srt, .vtt, .ass, .ssa ဖိုင်များသာ တင်နိုင်ပါသည်");
  const endpoint = String(self.R2_UPLOAD_ENDPOINT || "").trim().replace(/\/+$/, "");
  if (!endpoint) throw new Error("R2_UPLOAD_ENDPOINT ကို config.js မှာ သတ်မှတ်ပါ");
  if (!auth.currentUser) throw new Error("Admin account နဲ့ ပြန်ဝင်ပါ");
  const token = await auth.currentUser.getIdToken();
  const body = new FormData();
  body.set("file", file, file.name);
  const response = await fetch(`${endpoint}/upload-subtitle`, {
    method: "POST", headers: { Authorization: `Bearer ${token}` }, body
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success || !result.url) throw new Error(result.error || `Subtitle upload မအောင်မြင်ပါ (${response.status})`);
  return result.url;
}

$("uploadSubtitleBtn").onclick = async () => {
  const button = $("uploadSubtitleBtn");
  button.disabled = true;
  $("subtitleUploadStatus").textContent = "Subtitle တင်နေပါသည်...";
  try {
    const url = await uploadSubtitleFile($("fSubtitleFile").files?.[0]);
    $("fSubtitleUrl").value = url;
    $("fSubtitleFile").value = "";
    $("subtitleUploadStatus").textContent = "Upload အောင်မြင်ပါပြီ။ Movie ကို Save လုပ်ပါ။";
  } catch (error) {
    $("subtitleUploadStatus").textContent = "Upload မအောင်မြင်ပါ: " + error.message;
  } finally { button.disabled = false; }
};

$("workerHealthBtn").onclick = async () => {
  const button = $("workerHealthBtn");
  const status = $("workerHealthStatus");
  const endpoint = String(self.R2_UPLOAD_ENDPOINT || "").trim().replace(/\/+$/, "");
  if (!endpoint) { status.textContent = "config.js ထဲမှာ R2_UPLOAD_ENDPOINT မသတ်မှတ်ရသေးပါ။"; return; }
  button.disabled = true;
  status.textContent = "Worker ကို စစ်ဆေးနေပါသည်...";
  try {
    const response = await fetch(`${endpoint}/health`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || `HTTP ${response.status}`);
    status.textContent = result.bucketBound ? "ချိတ်ဆက်မှု အောင်မြင်ပါပြီ — R2 Bucket Ready ✅" : "Worker တုံ့ပြန်ပါတယ်၊ ဒါပေမဲ့ R2 Bucket binding မတွေ့ပါ။";
  } catch (error) {
    status.textContent = "Worker ချိတ်ဆက်မရပါ: " + error.message;
  } finally { button.disabled = false; }
};

$("movieForm").onsubmit = (e) => {
  e.preventDefault();
  const trailer = $("fTrailer").value.trim();
  if (trailer && !youtubeId(trailer)) return say("Trailer link မမှန်ပါ");
  run(async () => {
    const type = $("fType").value;
    const id = editing.id || (editing.anilistId ? anilistDocId(editing.anilistId) : editing.tmdbId ? docId(type, editing.tmdbId) : "m-" + Date.now());
    const published = $("fPublished").checked;
    await setDoc(doc(db, "movies", id), {
      tmdbId: editing.tmdbId || null, anilistId: editing.anilistId || null, malId: editing.malId || null,
      metaSource: editing.anilistId ? "anilist" : editing.tmdbId ? "tmdb" : $("metaSource").value,
      imdbId: editing.imdbId || "", type, published,
      title: $("fTitle").value.trim(), year: $("fYear").value.trim(), rating: +$("fRating").value || 0,
      releaseStatus: $("fRelease").value,
      genres: $("fGenres").value.split(",").map((g) => g.trim()).filter(Boolean),
      overview: $("fOverview").value.trim(), review: $("fReview").value.trim(),
      posterPath: $("fPoster").value.trim(), posterFallbackUrl: $("fPosterFallback").value.trim(),
      backdropPath: $("fBackdrop").value.trim(),
      trailerKey: youtubeId(trailer),
      subtitleUrl: $("fSubtitleUrl").value.trim() || openSubtitlesSearchUrl($("fTitle").value, $("fYear").value),
      links: (() => {
        const manual = readLinks($("linkRows"));
        const automatic = editing.anilistId
          ? (type === "movie" ? [{ label: "Yenime", url: yenimeUrl(editing.anilistId, 1) }] : [])
          : editing.tmdbId ? [{ label: "KeepFast", url: keepFastUrl(type, editing.tmdbId) }] : [];
        return [...automatic, ...manual.filter((l) => l.url !== automatic[0]?.url)];
      })(),
      episodes: type === "tv" ? episodes.map((ep) => {
        const automatic = editing.anilistId
          ? { label: "Yenime", url: yenimeUrl(editing.anilistId, ep.number) }
          : editing.tmdbId ? { label: "KeepFast", url: keepFastUrl("tv", editing.tmdbId, ep.season, ep.number) } : null;
        const manual = (ep.links || []).filter((l) => l.url !== automatic?.url &&
          !(editing.anilistId && l.label === "Yenime") && !(editing.tmdbId && l.label === "KeepFast"));
        return {
          ...ep,
          subtitleUrl: ep.subtitleUrl || openSubtitlesSearchUrl($("fTitle").value, $("fYear").value, ep.season, ep.number),
          links: [...(automatic ? [automatic] : []), ...manual]
        };
      }) : [],
      featured: $("fFeatured").checked,
      notifyPending: published && $("fNotify").checked,
      createdAt: editing.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    reset();
  }, "သိမ်းပြီးပါပြီ ✅");
};

/* ---------- KeepFast Latest API ---------- */
let latestRows = [];
function latestItems(payload) {
  if (Array.isArray(payload)) return payload;
  for (const key of ["results", "data", "items", "movies", "tv", "titles"]) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  if (payload && typeof payload === "object") {
    const arrays = Object.values(payload).filter(Array.isArray);
    if (arrays.length) return arrays[0];
  }
  return [];
}
function normalizeLatest(row, type) {
  const tmdbId = Number(row.tmdb_id ?? row.tmdbId ?? row.tmdb ?? row.id);
  const imdbId = row.imdb_id ?? row.imdbId ?? row.imdb ?? "";
  const title = row.title ?? row.name ?? row.original_title ?? row.original_name ?? `TMDB ${tmdbId || ""}`;
  const embed = row.embed ?? row.embed_url ?? row.embedUrl ?? row.embed_address ?? row.url ?? "";
  const poster = row.poster_path ?? row.poster ?? row.posterPath ?? "";
  const year = String(row.year ?? row.release_date ?? row.first_air_date ?? "").slice(0, 4);
  const id = tmdbId ? docId(type === "tv" ? "tv" : "movie", tmdbId) : `${type}-${imdbId || Date.now()}-${Math.random().toString(36).slice(2,7)}`;
  const autoEmbed = embed || (tmdbId ? (type === "tv" ? `https://keepfast.st/embed/tv/${tmdbId}` : `https://keepfast.st/embed/movie/${tmdbId}`) : "");
  return { id, tmdbId: tmdbId || null, imdbId, type: type === "tv" ? "tv" : "movie", title, year, posterPath: poster, overview: row.overview ?? row.description ?? "", rating: Number(row.rating ?? row.vote_average ?? 0), genres: Array.isArray(row.genres) ? row.genres : [], links: autoEmbed ? [{ label: "KeepFast", url: autoEmbed }] : [], raw: row };
}
async function fetchLatest() {
  const type = $("kfType").value;
  const page = Math.max(1, Number($("kfPage").value) || 1);
  const endpoint = `https://keepfast.st/api/latest/${type}?page=${page}`;
  $("kfStatus").textContent = "API မှ ရယူနေပါသည်...";
  const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`KeepFast API ${response.status}`);
  const payload = await response.json();
  latestRows = latestItems(payload).map((r) => normalizeLatest(r, type === "tv" ? "tv" : "movie"));
  $("kfStatus").textContent = latestRows.length ? `${latestRows.length} ခု ရရှိပါသည်။ Import လုပ်ရန် ရွေးပါ။` : "ဒီစာမျက်နှာမှာ Data မရှိပါ သို့မဟုတ် API Response ပုံစံ မသိရှိပါ။";
  $("kfResults").replaceChildren(...latestRows.map((m, i) => {
    const item = el("article", { className: "latest-card" },
      imageNode(m.posterPath, "", "w185", m.posterFallbackUrl),
      el("div", { className: "latest-info" }, el("strong", { textContent: m.title }), el("small", { textContent: `${m.type === "tv" ? "Series" : "Movie"} • ${m.year || "Year မသိ"} • TMDB ${m.tmdbId || "-"}` }),
        el("button", { type: "button", className: "primary", textContent: "Draft အဖြစ် Import", onclick: () => importLatest(i) })));
    return item;
  }));
}
async function importLatest(index) {
  const m = latestRows[index];
  if (!m) return;
  await setDoc(doc(db, "movies", m.id), {
    tmdbId: m.tmdbId, imdbId: m.imdbId, type: m.type, title: m.title, year: m.year,
    posterPath: m.posterPath, overview: m.overview, rating: m.rating, genres: m.genres,
    links: m.links, episodes: [], published: false, featured: false,
    source: "keepfast-latest", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }, { merge: true });
  say(`${m.title} ကို Draft အဖြစ် Import လုပ်ပြီးပါပြီ။ Library မှာစစ်ပြီး Publish လုပ်ပါ။`);
}
$("kfFetch").onclick = () => run(fetchLatest);
$("kfPrev").onclick = () => { $("kfPage").value = Math.max(1, (+$("kfPage").value || 1) - 1); run(fetchLatest); };
$("kfNext").onclick = () => { $("kfPage").value = (+$("kfPage").value || 1) + 1; run(fetchLatest); };

/* ---------- Settings ---------- */
$("playerForm").onsubmit = (e) => {
  e.preventDefault();
  const color = $("kfColor").value.trim().replace(/^#/, "");
  if (color && !/^[0-9a-f]{6}$/i.test(color)) return say("Player Color ကို HEX 6 လုံး ထည့်ပါ");
  run(() => setDoc(doc(db, "settings", "player"), {
    color: color || "ff3d00", sub: $("kfSub").value.trim(), autoplay: Number($("kfAutoplay").value),
    autonext: Number($("kfAutonext").value), title: $("kfTitle").value === "true",
    poster: $("kfPoster").value === "true", nextbutton: Number($("kfNextButton").value)
  }), "KeepFast Player Settings သိမ်းပြီးပါပြီ ✅");
};

$("siteForm").onsubmit = (e) => {
  e.preventDefault();
  run(() => setDoc(doc(db, "settings", "site"), {
    siteName: $("sName").value.trim() || "Flickverse", announcement: $("sAnnounce").value.trim(),
    adText: $("sAdText").value.trim(), adLink: $("sAdLink").value.trim(),
    theme: $("sTheme").value, christmasMode: $("sChristmas").checked
  }, { merge: true }), "Website appearance settings saved successfully.");
};
$("pushForm").onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    await addDoc(collection(db, "notifications"), { title: $("pTitle").value.trim(), body: $("pBody").value.trim(), pending: true, createdAt: serverTimestamp() });
    $("pushForm").reset();
  }, "တန်းစီထားပါပြီ ✅");
};
$("keyForm").onsubmit = (e) => {
  e.preventDefault();
  run(() => setDoc(doc(db, "private", "tmdb"), { key: $("tmdbKey").value.trim() }, { merge: true }), "သိမ်းပြီးပါပြီ ✅");
};
