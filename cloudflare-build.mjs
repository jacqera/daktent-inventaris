// Cloudflare Workers: serve only the approved PWA files (no SQL or repository metadata).
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
const files = [
  "active-view.css",
  "api.js",
  "app.js",
  "article-photos.js",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/icon.svg",
  "auth.js",
  "background.css",
  "background.jpg",
  "complete.css",
  "config.js",
  "departure.js",
  "index.html",
  "loading.css",
  "login.css",
  "manifest.webmanifest",
  "navigation.js",
  "offline.css",
  "offline.js",
  "preparation.js",
  "seed.js",
  "storage.js",
  "styles.css",
  "sw.js",
  "v16.css",
  "v20.css",
  "v21.css",
  "v22.css",
  "v23.css",
  "v24.css"
];
const output = resolve('dist');
await rm(output, { recursive: true, force: true });
for (const file of files) {
  const target = resolve(output, file);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(file, target);
}
console.log(`Prepared ${files.length} PWA files for Cloudflare.`);
