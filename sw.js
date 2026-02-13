const CACHE_NAME = 'muslim-libya-v3.1';
const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './manifest.json',
    'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@300;400;600;700;800;900&display=swap',
    'https://cdn.jsdelivr.net/npm/marked/marked.min.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    // Audio and media - cache-first
    if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.m4a') || url.hostname.includes('cdn.islamic.network')) {
        e.respondWith(caches.open('muslim-libya-audio-v1').then(async cache => {
            const cached = await cache.match(e.request);
            if (cached) return cached;
            try {
                const res = await fetch(e.request);
                if (res && res.ok) cache.put(e.request, res.clone());
                return res;
            } catch (err) { return cached || Response.error(); }
        }));
        return;
    }

    // API requests - network first, fallback to cache
    if (url.hostname.includes('api.aladhan.com') || url.hostname.includes('alquran.cloud') || url.hostname.includes('raw.githubusercontent.com')) {
        e.respondWith((async () => {
            try {
                const networkResponse = await fetch(e.request);
                const cache = await caches.open(CACHE_NAME);
                if (networkResponse && networkResponse.ok) cache.put(e.request, networkResponse.clone());
                return networkResponse;
            } catch (err) {
                const cached = await caches.match(e.request);
                return cached || new Response('[]', { headers: { 'Content-Type': 'application/json' } });
            }
        })());
        return;
    }

    // Default cache-first for app shell
    e.respondWith(caches.match(e.request).then((res) => res || fetch(e.request)));
});
