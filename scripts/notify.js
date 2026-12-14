const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();
const site = process.env.SITE_URL.replace(/\/?$/, "/");

async function send(tokens, data) {
  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    const res = await getMessaging().sendEachForMulticast({ tokens: batch, data });
    // မသုံးတော့တဲ့ token တွေ ဖျက်
    await Promise.all(res.responses.map((r, j) =>
      r.error?.code === "messaging/registration-token-not-registered"
        ? db.collection("tokens").doc(batch[j]).delete() : null));
    console.log(`${data.body}: ${res.successCount} sent, ${res.failureCount} failed`);
  }
}

(async () => {
  const movies = await db.collection("movies").where("notifyPending", "==", true).get();
  const custom = await db.collection("notifications").where("pending", "==", true).get();
  if (movies.empty && custom.empty) return console.log("Nothing to send");
  const tokens = (await db.collection("tokens").get()).docs.map((d) => d.id);

  for (const movie of movies.docs) {
    const m = movie.data();
    if (m.published === false) continue;
    const poster = m.posterFallbackUrl || m.posterPath || "";
    await send(tokens, {
      title: "🎬 အသစ်တင်ထားပါသည်",
      body: m.title,
      icon: poster.startsWith("/") ? "https://image.tmdb.org/t/p/w185" + poster : poster,
      url: `${site}?movie=${movie.id}`
    });
    await movie.ref.update({ notifyPending: false });
  }
  for (const note of custom.docs) {
    const n = note.data();
    await send(tokens, { title: n.title, body: n.body, icon: "", url: site });
    await note.ref.update({ pending: false });
  }
})().catch((e) => { console.error(e); process.exit(1); });
