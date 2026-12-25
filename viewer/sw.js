// DriveTrace service worker: keeps the app working offline and receives files shared from other apps.
// tools/build-site.mjs replaces __VERSION__ with a hash of the site, so each release gets fresh caches.
const VERSION = '__VERSION__';
const APP = 'dt-app-' + VERSION;      // the page, manifest and icons
const FONTS = 'dt-fonts';             // Google Fonts stylesheet and font files
const SHARE = 'dt-share';             // a file shared to DriveTrace, kept until the page opens it
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('dt-app-') && k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);

  // Android's Share menu posts the file here (see share_target in manifest.webmanifest). It is kept in the cache, and
  // the page opens it from there; nothing leaves the device.
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const file = (await req.formData()).getAll('file').find((f) => f && f.size);
        if (file) {
          const c = await caches.open(SHARE);
          await c.put('shared-file', new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream', 'x-name': encodeURIComponent(file.name || 'shared-file') } }));
        }
      } catch {}
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;

  // The page: the network first so updates arrive at once, the saved copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(APP);
      try {
        const res = await fetch(req);
        if (res.ok && url.origin === location.origin) c.put('./', res.clone());
        return res;
      } catch {
        return (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Fonts: saved copy first, then the network. Font files never change at a given address.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONTS), hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    })());
    return;
  }

  // The app's own files: saved copy first.
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
  }
});
