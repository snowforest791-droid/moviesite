import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export const app = initializeApp(self.FIREBASE_CONFIG);
export const db = getFirestore(app);
export const poster = (path) => path ? "https://image.tmdb.org/t/p/w500" + path : "";

export function card(movie, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "card";
  const img = document.createElement("img");
  img.src = poster(movie.posterPath);
  img.alt = movie.title;
  img.loading = "lazy";
  const s = document.createElement("span");
  s.textContent = `${movie.title} (${movie.year || "-"})`;
  b.append(img, s);
  b.onclick = onClick;
  return b;
}
