const CACHE_PREFIX = 'daktent-inventaris-shell-';
const CACHE = CACHE_PREFIX + 'offline8-private-seed';
const OLD_DAKTENT_CACHES = ['daktent-v23-load1', 'daktent-v23-history2'];
const scope = self.registration.scope;
const shell = new URL('index.html', scope).href;
const FILES = [
  'index.html', 'styles.css', 'loading.css', 'complete.css', 'v16.css',
  'active-view.css?v=21', 'v20.css?v=21', 'v21.css?v=21', 'login.css',
  'background.css?history=2', 'v23.css?category=1', 'offline.css?v=1', 'background.jpg',
  'app.js?functies=1', 'offline.js?v=1', 'departure.js?v=1', 'navigation.js?clear=1',
  'preparation.js?find=1', 'preparation.js?location=1', 'preparation.js?v=24', 'article-photos.js?fix=2',
  'api.js?functies=1', 'auth.js?v=21', 'storage.js?v=21', 'seed.js?functies=1', 'config.js?v=21',
  'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png'
];
const shellUrls = new Set(FILES.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    [...shellUrls].map(url => new Request(url, { cache: 'reload' }))
  )).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE && (key.startsWith(CACHE_PREFIX) || OLD_DAKTENT_CACHES.includes(key)))
    .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const inScope = new URL(scope);
  const navigation = request.mode === 'navigate' && url.origin === inScope.origin &&
    (url.pathname === inScope.pathname || url.pathname === new URL(shell).pathname);
  if (!navigation && !shellUrls.has(url.href)) return;
  const fallback = navigation ? shell : url.href;
  event.respondWith(fetch(request, { cache: 'no-cache' }).then(response => {
    if (response.ok || response.status < 500) return response;
    return caches.open(CACHE).then(cache => cache.match(fallback)).then(cached => cached || response);
  }, async () => {
    const cached = await (await caches.open(CACHE)).match(fallback);
    return cached || Response.error();
  }));
});
