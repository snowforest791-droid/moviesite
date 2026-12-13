const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore();
const site = process.env.SITE_URL.replace(/\/?$/, "/");

(async () => {
  const pending = await db.collection("movies").where("notifyPending", "==", true).get();
  if (pending.empty) return console.log("No new movies");
  const tokens = (await db.collection("tokens").get()).docs.map((d) => d.id);

  for (const movie of pending.docs) {
    const m = movie.data();
    for (let i = 0; i < tokens.length; i += 500) {
      const batch = tokens.slice(i, i + 500);
      const res = await getMessaging().sendEachForMulticast({
        tokens: batch,
        data: {
          title: "🎬 ရုပ်ရှင်အသစ်",
          body: m.title,
          icon: m.posterPath ? "https://image.tmdb.org/t/p/w185" + m.posterPath : "",
          url: `${site}?movie=${movie.id}`
        }
      });
      // မသုံးတော့တဲ့ token တွေ ဖျက်
      await Promise.all(res.responses.map((r, j) =>
        r.error?.code === "messaging/registration-token-not-registered"
          ? db.collection("tokens").doc(batch[j]).delete() : null));
      console.log(`${m.title}: ${res.successCount} sent, ${res.failureCount} failed`);
    }
    await movie.ref.update({ notifyPending: false });
  }
})().catch((e) => { console.error(e); process.exit(1); });
