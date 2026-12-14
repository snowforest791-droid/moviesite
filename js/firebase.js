import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export const app = initializeApp(self.FIREBASE_CONFIG);
export const db = getFirestore(app);
export const image = (path, size = "w500") =>
  !path ? "" : path.startsWith("/") ? `https://image.tmdb.org/t/p/${size}${path}` : /^https:\/\//i.test(path) ? path : "";
export const typeName = (m) => (m.type === "tv" ? "Series" : "Movie");

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function card(m, onClick) {
  return el("button", { type: "button", className: "card", onclick: onClick },
    el("img", { src: image(m.posterPath, "w500"), alt: m.title, loading: "lazy", decoding: "async" }),
    el("span", { className: "badge", textContent: typeName(m) }),
    el("strong", { textContent: m.title }),
    el("small", { textContent: `${m.year || "-"} • ⭐ ${Number(m.rating || 0).toFixed(1)}` }));
}
