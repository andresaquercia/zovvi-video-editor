/* ZOVVI v1.22 — Service Worker (modo simple, asistente mejorado, edición directa en la timeline; el nombre de la caché NO cambia, para conservar los modelos ya descargados)
   Cachea la app y los recursos de Transformers/Hugging Face que se descarguen
   mientras hay conexión. Los modelos grandes siguen sujetos al espacio disponible.
*/
const CACHE_NAME = 'zovvi-v1191-runtime-v1';
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
const ALLOWED_EXTERNAL = [
  'cdn.jsdelivr.net',
  'huggingface.co',
  'cdn-lfs.huggingface.co',
  'cas-bridge.xethub.hf.co',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async path => {
      try { const response = await fetch(path, {cache: 'reload'}); if (response.ok) await cache.put(path, response); }
      catch (_) { /* La instalación no debe fallar por una URL opcional. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('zovvi-') && k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const externalAllowed = ALLOWED_EXTERNAL.includes(url.hostname);
  if (!sameOrigin && !externalAllowed) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, {ignoreVary: true});
    if (cached) return cached;
    try {
      const response = await fetch(request);
      // Cachea respuestas correctas y respuestas opacas; no cachea errores HTTP.
      if (response && (response.ok || response.type === 'opaque')) {
        event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
      }
      return response;
    } catch (error) {
      // Fallback de navegación a la app guardada.
      if (request.mode === 'navigate') {
        const fallback = await cache.match('./index.html') || await cache.match('./');
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
