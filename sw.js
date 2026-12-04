// Service worker : l'appli s'ouvre même sans connexion.
// Stratégie : on sert la copie en cache tout de suite, et on la met à jour en arrière-plan.
// Une nouvelle version mise en ligne est donc visible au 2e lancement.
// Si tu ajoutes ou renommes un fichier, augmente CACHE et complète FICHIERS.
const CACHE = 'calories-v1';
const FICHIERS = [
  './', 'index.html', 'style.css', 'storage.js', 'calc.js', 'parse.js', 'app.js',
  'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const enCache = await cache.match(req, { ignoreSearch: true });
    const reseau = fetch(req).then(rep => {
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    }).catch(() => null);
    if (enCache) { e.waitUntil(reseau); return enCache; }
    return (await reseau) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
  }));
});
