import { coverUrl, isDemo, isLandscape, resizedUrl } from "./gameData";

// Copertine salvate sul dispositivo (Cache Storage) per vederle anche offline.
// Una sola dimensione per gioco: 560 px per le copertine orizzontali (GOG), 420 px per le verticali. Il service worker
// (public/sw.js) le serve da qui quando manca la rete, anche se una vista chiede una larghezza diversa.
// La cache «ygg-covers» non cambia a ogni build; il pulsante «Cancella tutto» della pagina Privacy la elimina come le altre.
export const COVERS_CACHE = "ygg-covers";
export const canSaveCovers = () => typeof caches !== "undefined" && typeof fetch === "function";

const coverRequestUrl = (g) => {
  if (isDemo(g)) return null; // le immagini della demo sono già file dell'app
  const wide = isLandscape(g);
  const original = wide ? g.cover : coverUrl(g);
  return original && !original.startsWith("/") ? resizedUrl(original, wide ? 560 : 420) : null;
};

// Numero di copertine già salvate (tra quelle dei giochi indicati)
export async function countSavedCovers(games) {
  if (!canSaveCovers()) return { saved: 0, total: 0 };
  const urls = games.map(coverRequestUrl).filter(Boolean);
  const cache = await caches.open(COVERS_CACHE);
  const hits = await Promise.all(urls.map((u) => cache.match(u)));
  return { saved: hits.filter(Boolean).length, total: urls.length };
}

// Scarica le copertine mancanti (4 alla volta). `onProgress({done, total, failed})`; `signal` per annullare.
export async function saveCovers(games, onProgress, signal) {
  const urls = [...new Set(games.map(coverRequestUrl).filter(Boolean))];
  const cache = await caches.open(COVERS_CACHE);
  const state = { done: 0, total: urls.length, failed: 0 };
  let next = 0;
  const worker = async () => {
    while (next < urls.length && !signal?.aborted) {
      const url = urls[next++];
      try {
        if (!(await cache.match(url))) {
          const res = await fetch(url, { signal });
          if (res.ok) await cache.put(url, res); else state.failed++;
        }
      } catch { if (!signal?.aborted) state.failed++; }
      state.done++;
      onProgress?.({ ...state });
    }
  };
  onProgress?.({ ...state });
  await Promise.all([worker(), worker(), worker(), worker()]);
  return state;
}
