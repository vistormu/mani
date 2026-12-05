import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import preact from "@preact/preset-vite";
import tailwind from "@tailwindcss/vite";

function appShell(): Plugin {
  return {
    name: "mani-app-shell",
    apply: "build",
    async writeBundle(options) {
      const root = resolve(options.dir ?? "dist");
      const assets = (await readdir(join(root, "assets"), { recursive: true, withFileTypes: true }))
        .filter(entry => entry.isFile())
        .map(entry => relative(root, join(entry.parentPath, entry.name)));
      const files = ["index.html", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png",
        "apple-touch-icon.png", "manifest.webmanifest", ...assets].sort();
      const hash = createHash("sha256");
      for (const file of files) hash.update(file).update(await readFile(join(root, file)));
      const version = hash.digest("hex").slice(0, 20);
      await writeFile(join(root, "sw.js"), `
const cacheName = "mani-shell-${version}";
const files = ${JSON.stringify(files.map(file => "/" + file))};
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(files.map(url => new Request(url, { cache: "reload" })));
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith("mani-shell-") && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const path = event.request.mode === "navigate" ? "/index.html" : url.pathname;
  if (files.includes(path)) event.respondWith(caches.open(cacheName).then(cache => cache.match(path)).then(hit => hit || fetch(event.request)));
});
`);
    }
  };
}

export default defineConfig({ plugins: [preact(), tailwind(), appShell()] });
