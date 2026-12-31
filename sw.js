// Praxo hors connexion : l'appli est gardée en entier, les cartes déjà vues aussi
const V = 'praxo-839ee0c4', APP = ['./', 'index.html', 'style.css', 'leaflet.css', 'leaflet.js', 'core.js', 'stats.js', 'coach.js', 'store.js', 'engine.js', 'live.js', 'files.js', 'icons.js', 'people.js', 'moves.js', 'nav.js', 'voice.js', 'f/main.woff2', 'draw.js', 'demo.js', 'app.js', 'f/titre.woff2', 'f/instrument.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'badge.png'], MAPS = 'praxo-cartes', SON = 'praxo-voix-ad69f6ba', VOIX = ['voix.json', 'voix1.mp3', 'voix2.mp3', 'voix3.mp3'];
// la voix est lourde : gardée à part, elle ne se retélécharge que si elle change
const voix = async r => { const c = await caches.open(SON), h = await c.match(r, { ignoreSearch: true }); if (h) return h; const x = await fetch(r); if (x.ok && x.status == 200) c.put(r.url, x.clone()); return x; };
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^praxo-/.test(k) && k != V && k != MAPS && k != 'praxo-partage' && k != SON) await caches.delete(k); await self.clients.claim(); })()));
// l'appli demande la voix une fois l'écran prêt, pour ne pas ralentir le premier affichage
self.addEventListener('message', e => { if (e.data == 'voix') e.waitUntil((async () => { const c = await caches.open(SON); for (const u of VOIX) if (!await c.match(u)) await c.add(u).catch(() => {}); })()); });
let n = 0;
const tile = async r => {
  const c = await caches.open(MAPS), h = await c.match(r.url); if (h) return h;
  try { const x = await fetch(r.url, { mode: 'cors', credentials: 'omit' }); if (x.ok) { c.put(r.url, x.clone()); if (++n % 60 == 0) { const k = await c.keys(); for (const o of k.slice(0, Math.max(0, k.length - 3000))) c.delete(o); } } return x; } catch { return fetch(r); }
};
const share = async r => { // fichier envoyé vers Praxo depuis une autre appli
  const f = (await r.formData()).getAll('f'), c = await caches.open('praxo-partage'); let i = 0; for (const x of f) if (x.name) await c.put(`./partage/${Date.now()}-${i++}?n=${encodeURIComponent(x.name)}`, new Response(x)); return Response.redirect('./?partage=1', 303);
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method == 'POST' && u.origin == location.origin && u.pathname.endsWith('/partage')) return e.respondWith(share(e.request));
  if (e.request.method != 'GET') return;
  if (u.hostname == 'data.geopf.fr' && u.pathname == '/wmts') return e.respondWith(tile(e.request));
  if (u.origin != location.origin) return;
  if (/\/voix(\d\.mp3|\.json)$/.test(u.pathname)) return e.respondWith(voix(e.request));
  e.respondWith((async () => { const c = await caches.open(V), h = await c.match(e.request.mode == 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }); return h || fetch(e.request); })());
});
self.addEventListener('notificationclick', e => {
  const a = e.action; if (!a) e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => { if (a) return l.forEach(c => c.postMessage(a)); return l[0] ? l[0].focus() : self.clients.openWindow('./'); }));
});
