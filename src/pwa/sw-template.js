// Service worker de l'ardoise (M7). Modèle : scripts/vite-pwa.ts remplace self.__VERSION__ et
// self.__ASSETS__ au build (liste des fichiers de l'application à garder pour le hors ligne).
//  - Installation : tous les fichiers sont mis en cache d'un coup (version complète ou rien).
//  - Page (navigation) : réseau d'abord pour avoir la dernière version, cache si pas de réseau
//    ou s'il ne répond pas en 3 s (wifi de gymnase).
//  - Autres fichiers (noms hachés, immuables) : cache d'abord.
// Les données (bibliothèque, brouillon) sont dans localStorage, pas dans ce cache.

const VERSION = self.__VERSION__;
const ASSETS = self.__ASSETS__;
const PREFIX = 'basket-board-';
const CACHE = `${PREFIX}${VERSION}`;
const NAVIGATION_TIMEOUT_MS = 3000;

const scoped = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map(scoped)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function navigate(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await withTimeout(fetch(request), NAVIGATION_TIMEOUT_MS);
    if (response.ok) return response;
    return (await cache.match(scoped('index.html'), { ignoreVary: true })) ?? response;
  } catch {
    return (await cache.match(scoped('index.html'), { ignoreVary: true })) ?? Response.error();
  }
}

async function asset(request) {
  const cache = await caches.open(CACHE);
  // ignoreVary : les scripts et feuilles de style « crossorigin » envoient un en-tête Origin que
  // la mise en cache initiale n'avait pas ; avec « Vary: Origin », ils ne seraient pas retrouvés.
  return (await cache.match(request, { ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? navigate(request) : asset(request));
});
