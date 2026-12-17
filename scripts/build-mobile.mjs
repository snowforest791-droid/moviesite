import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
const root = process.cwd();
const out = resolve(root, "dist");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const entries = ["index.html", "admin.html", "style.css", "admin.css", "config.js", "firebase-messaging-sw.js", "sw.js", "manifest.webmanifest", "CNAME", "js", "scripts", "icons"];
for (const entry of entries) {
  try { await cp(resolve(root, entry), resolve(out, entry), { recursive: true }); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}
console.log(`Prepared Flickverse mobile web assets in ${out}`);
