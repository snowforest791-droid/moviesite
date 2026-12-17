import { cp, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const root = process.cwd();
const source = resolve(root, "native/android/res");
const target = resolve(root, "android/app/src/main/res");
await mkdir(target, { recursive: true });
for (const density of ["mipmap-mdpi", "mipmap-hdpi", "mipmap-xhdpi", "mipmap-xxhdpi", "mipmap-xxxhdpi", "mipmap-anydpi-v26", "values"]) {
  await cp(resolve(source, density), resolve(target, density), { recursive: true, force: true });
}
console.log("Applied Flickverse launcher icons to the Android project.");
