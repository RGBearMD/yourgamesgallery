// Service worker minimale: rende l'app installabile e apribile anche offline.
// Conserva SOLO i file dell'app (e le immagini della demo). Non tocca le chiamate alle funzioni (/.netlify/*) né le immagini di Steam/GOG.
const CACHE = "ygg-__BUILD_ID__"; // il numero cambia a ogni build (vedi vite.config.js)
const COVERS = "ygg-covers"; // copertine salvate dall'utente con «Salva copertine offline» (vedi src/services/offlineCovers.js): non cambia a ogni build

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.webmanifest", "/favicon-48.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== COVERS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;

  if (url.pathname === "/.netlify/functions/img") {
    // Copertina ridimensionata: se è stata salvata si usa quella; se manca la rete si ripiega su una copia salvata della stessa immagine (anche di altra larghezza).
    e.respondWith(
      caches.open(COVERS).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        try { return await fetch(req); } catch (err) {
          const u = url.searchParams.get("u");
          for (const k of await c.keys()) if (new URL(k.url).searchParams.get("u") === u) return c.match(k);
          throw err;
        }
      })
    );
    return;
  }
  if (url.pathname.startsWith("/.netlify/")) return; // le altre chiamate al server non si toccano

  if (req.mode === "navigate") {
    // Pagina: prima la rete (così gli aggiornamenti arrivano subito), se offline la copia salvata.
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); } return res; })
        .catch(() => caches.match("/"))
    );
  } else if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/demo/")) {
    // File con l'hash nel nome (/assets) o immagini della demo (la cache cambia a ogni build): prima la copia salvata.
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }))
    );
  }
});
