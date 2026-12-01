const pagesCache = 'corviane-pages-v1';
const photosCache = 'corviane-photos-v1';
const core = [
  '/', '/catalogues/index.html', '/catalogues/Catalogue_CORVIANE_FR.html',
  '/catalogues/catalogue-aw/boutique.html', '/catalogues/checkout.html',
  '/catalogue-aw/boutique.html', '/checkout.html', '/checkout-aw.html',
  '/basket-notice.js', '/catalogues/panier-commun.js', '/catalogues/panier-matterhorn.js',
  '/catalogues/catalogue-matterhorn-index.json', '/catalogues/selection.js',
  '/catalogues/devis-public.js', '/catalogues/tva-panier.js', '/catalogues/prix-matterhorn-pays.json',
  '/catalogues/catalogue-aw/liste.json', '/catalogues/catalogue-aw/produits.json',
  '/catalogue-aw/produits.json',
  '/boutique-hors-ligne.js',
  '/catalogues/photos-matterhorn/1117947.jpg',
  '/catalogues/photos-matterhorn/1117948.jpg',
  '/catalogues/photos-matterhorn/1117949.jpg',
  '/catalogues/photos-matterhorn/1127911.jpg',
  '/catalogues/photos-matterhorn/1127912.jpg',
  '/catalogues/photos-matterhorn/1127913.jpg',
  '/catalogues/photos-matterhorn/1127917.jpg',
  '/catalogues/photos-matterhorn/1127918.jpg',
  '/catalogues/photos-matterhorn/1127919.jpg',
  '/catalogues/photos-matterhorn/1131144.jpg',
  '/catalogues/photos-matterhorn/1131145.jpg',
  '/catalogues/photos-matterhorn/1131146.jpg',
  '/catalogues/photos-matterhorn/1135226.jpg',
  '/catalogues/photos-matterhorn/1135227.jpg',
  '/catalogues/photos-matterhorn/1135268.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(pagesCache);
    await Promise.allSettled(core.map(path => cache.add(path)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

const imagePattern = /\.(?:avif|gif|jpe?g|png|webp)$/i;

async function remember(cache, key, response) {
  if (response.ok || response.type === 'opaque') {
    try {
      await cache.put(key, response.clone());
    } catch { /* The browser may have reached its storage quota. */ }
  }
}

async function photo(request, key) {
  const cache = await caches.open(photosCache);
  const known = await cache.match(key);
  if (known) return known;
  const response = await fetch(request);
  await remember(cache, key, response);
  return response;
}

async function storefront(request, key) {
  const cache = await caches.open(pagesCache);
  try {
    const response = await fetch(request);
    if (!response.ok) return response;
    await remember(cache, key, response);
    return response;
  } catch {
    return await cache.match(key) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const local = url.origin === self.location.origin;
  const image = request.destination === 'image' || (local && imagePattern.test(url.pathname));
  if (image && (local || url.protocol === 'https:')) {
    event.respondWith(photo(request, url.href));
  } else if (local && (request.mode === 'navigate' || url.pathname.startsWith('/catalogues/') || core.includes(url.pathname))) {
    const path = url.pathname === '/index.html' ? '/' : url.pathname;
    event.respondWith(storefront(request, request.mode === 'navigate' ? path : url.href));
  }
});
