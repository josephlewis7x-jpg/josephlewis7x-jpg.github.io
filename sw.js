// DJ Lewis Móvil: guarda la app en el celular para que abra rápido (y aunque no haya señal).
// Las radios y la TV siempre van directo a internet: aquí no se guardan.
const VER = 'djm-27';
const SHELL = ['./index.html', './app.css', './app.js', './manifest.json',
  './img/dj-lewis.png', './img/icon-192.png', './img/icon-512.png', './img/icon-maskable-512.png', './img/fondo.jpg', './sfx/bienvenida.mp3',
  './datos/radios.json', './datos/tv.json', './datos/youtube.json'];
const HLS = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// primero internet (para tener siempre lo último); si no hay señal, lo guardado
async function netFirst(req) {
  const c = await caches.open(VER);
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(req, { signal: ctl.signal, cache: 'no-cache' });
    clearTimeout(t);
    if (res.ok) c.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') { const idx = await c.match('./index.html'); if (idx) return idx; }
    throw err;
  }
}
async function cacheFirst(req) {
  const c = await caches.open(VER);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;       // audio/video: no tocar
  const u = new URL(r.url);
  if (u.href === HLS) { e.respondWith(cacheFirst(r)); return; }
  if (u.origin !== location.origin) return;                         // logos de internet, Radio Browser, radios, TV: directo
  if (/\.(m3u8|ts|aac|mp3)$/i.test(u.pathname)) return;
  e.respondWith(netFirst(r));
});
