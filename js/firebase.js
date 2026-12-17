import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export const app = initializeApp(self.FIREBASE_CONFIG);
// Persist documents and query results so the library can reopen offline after
// the user has viewed it at least once. Fall back cleanly on older browsers.
let firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (error) {
  console.warn("Persistent Firestore cache unavailable; using default cache.", error);
  firestore = getFirestore(app);
}
export const db = firestore;
export const image = (path, size = "w500") =>
  !path ? "" : path.startsWith("/") ? `https://image.tmdb.org/t/p/${size}${path}` : /^https:\/\//i.test(path) ? path : "";
export const typeName = (m) => (m.type === "tv" ? "Series" : "Movie");

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function setImageSource(node, path, size = "w500", fallbackUrl = "") {
  const primary = image(path, size);
  const fallback = /^https:\/\//i.test(fallbackUrl || "") ? fallbackUrl : "";
  node.onerror = null;
  if (!primary && !fallback) {
    node.removeAttribute("src");
    return;
  }
  node.src = primary || fallback;
  if (primary && fallback && primary !== fallback) {
    node.onerror = () => {
      node.onerror = null;
      node.src = fallback;
    };
  }
}

export function imageNode(path, alt = "", size = "w500", fallbackUrl = "") {
  const node = el("img", { alt, loading: "lazy", decoding: "async" });
  setImageSource(node, path, size, fallbackUrl);
  return node;
}

export function card(m, onClick) {
  return el("button", { type: "button", className: "card", onclick: onClick },
    imageNode(m.posterPath, m.title, "w342", m.posterFallbackUrl),
    el("span", { className: "badge", textContent: typeName(m) }),
    el("strong", { textContent: m.title }),
    el("small", { textContent: `${m.year || "-"} • ⭐ ${Number(m.rating || 0).toFixed(1)}` }));
}
