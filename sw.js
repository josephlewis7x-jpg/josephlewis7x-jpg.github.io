// DJ Lewis Móvil: guarda la app en el celular para que abra rápido (y aunque no haya señal).
// Las radios y la TV siempre van directo a internet: aquí no se guardan.
const VER = 'djm-32';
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

// (18/12) El diseño de la app (index.html, app.js, app.css) se lee directo del ÚLTIMO envío en GitHub, por su número (sha).
// Así llega en segundos, sin esperar a que GitHub Pages publique (~1 min) ni sus copias viejas (hasta 10 min).
// Si algo falla (sin señal, GitHub ocupado), se usa la página de siempre o lo guardado.
const GHR = /^[\w-]+\.github\.io$/i.test(location.hostname) ? { o: location.hostname.split('.')[0], r: location.hostname } : null;
const CODE = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/app.css': 'app.css' };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8' };
const LAST = { sha: '', at: 0 };
function timed(url, ms, opt) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  return fetch(url, Object.assign({ signal: ctl.signal }, opt)).finally(() => clearTimeout(t));
}
async function lastSha() {
  if (Date.now() - LAST.at < 60000) return LAST.sha;             // a lo más una consulta por minuto
  LAST.at = Date.now();
  try {
    const r = await timed(`https://api.github.com/repos/${GHR.o}/${GHR.r}/commits?per_page=1`, 3000, { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); LAST.sha = (j && j[0] && j[0].sha) || ''; }
  } catch { }
  return LAST.sha;
}
async function codeFirst(req, file) {
  const sha = await lastSha();
  if (sha) try {
    const r = await timed(`https://raw.githubusercontent.com/${GHR.o}/${GHR.r}/${sha}/${file}`, 5000);
    if (r.ok) {
      const res = new Response(await r.arrayBuffer(), { headers: { 'Content-Type': TYPES[file.split('.').pop()] } });
      (await caches.open(VER)).put('./' + file, res.clone());
      return res;
    }
  } catch { }
  return netFirst(req);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;       // audio/video: no tocar
  const u = new URL(r.url);
  if (u.href === HLS) { e.respondWith(cacheFirst(r)); return; }
  if (u.origin !== location.origin) return;                         // logos de internet, Radio Browser, radios, TV: directo
  if (/\.(m3u8|ts|aac|mp3)$/i.test(u.pathname)) return;
  const file = GHR && CODE[u.pathname];
  if (file && (file !== 'index.html' || r.mode === 'navigate')) { e.respondWith(codeFirst(r, file)); return; }
  e.respondWith(netFirst(r));
});
