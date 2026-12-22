// AniTrack PWA Service Worker — Network-First App Shell (Safe for Supabase & Live Updates)
const CACHE_NAME = 'anitrack-shell-v20261222i';
const APP_SHELL = [
    './',
    './index.html',
    './karya.html',
    './admin.html',
    './pembimbing.html',
    './siswa.html',
    './anitrack-core.js',
    './logo-anitrack.png',
    './anibot-icon.png',
    './logo-jatim.webp',
    './logo-smkn4.webp',
    './manifest.json'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // Hanya cache file statis dari origin sendiri — jangan pernah intercept API Supabase / Google Apps Script
    if (url.origin !== self.location.origin) return;

    const isDocOrScript = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js');
    const netReq = isDocOrScript
        ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'follow' })
        : req;

    event.respondWith(
        fetch(netReq)
            .then((res) => {
                if (res && res.status === 200 && res.type === 'basic') {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
});
