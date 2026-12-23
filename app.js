// DJ Lewis Móvil — radios en el celular sin la laptop (M.1)
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function hue(s) { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; }
const LS = {
  get(k, d) { try { const v = localStorage.getItem('djm.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('djm.' + k, JSON.stringify(v)); } catch { } }
};

// ---------- nombres y frecuencias (igual que en la PC) ----------
const RD_LIMA = { rpp: '89.7 FM', rppnoticias: '89.7 FM', exitosa: '95.5 FM', panamericana: '101.1 FM', moda: '97.3 FM', ritmoromantica: '93.1 FM',
  oxigeno: '102.1 FM', nuevaq: '107.1 FM', studio92: '92.5 FM', planeta: '107.7 FM', ondacero: '98.1 FM', corazon: '94.3 FM', felicidad: '88.9 FM',
  magica: '88.3 FM', lainolvidable: '93.7 FM', inolvidable: '93.7 FM', lakalle: '96.1 FM', radiomar: '106.3 FM', nacional: '103.9 FM', radionacional: '103.9 FM', capital: '96.7 FM' };
const rdKey = n => norm(n).replace(/\(.*?\)/g, ' ').replace(/\b(radio|fm|am|lima|peru|en vivo|online)\b/g, ' ').replace(/[\d.,]+/g, ' ').replace(/[^a-z]+/g, '');
function rdFreq(s) {
  if (s.freq) return s.freq;
  const n = String(s.name || '');
  if (RD_LIMA[rdKey(n)] && (!s.cc || s.cc === 'PE')) return RD_LIMA[rdKey(n)];
  let m = n.match(/(?:^|[^\d.,])(\d{2,3}[.,]\d{1,2})(?!\d)/);
  if (m) { const v = parseFloat(m[1].replace(',', '.')); if (v >= 87.5 && v <= 108) return v.toFixed(1) + ' FM'; }
  m = n.match(/(?:^|\D)(\d{3,4})\s*am\b/i);
  if (m && +m[1] >= 530 && +m[1] <= 1710) return m[1] + ' AM';
  return '';
}
function rdShort(name) {
  const E = '(?=[\\s,.)|_-]|$)';
  let n = String(name || '').replace(/\(.*?\)/g, ' ')
    .replace(/\b\d{2,3}[.,]\d{1,2}\s*(fm|am|mhz)?/gi, ' ')
    .replace(new RegExp('\\b\\d{3,4}\\s*(am|fm)' + E, 'gi'), ' ')
    .replace(new RegExp('[-–|_]\\s*(lima|per[uú]|en vivo|online)' + E + '.*$', 'i'), ' ')
    .replace(new RegExp('\\b(per[uú]|online|en vivo|fm|am)' + E, 'gi'), ' ')
    .replace(/\s+/g, ' ').trim();
  if (n.length > 3 && n === n.toUpperCase()) n = n.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase());
  return n || String(name || '?');
}
const initials = n => (String(n || '?').replace(/^(radio|la|el)\s+/i, '').match(/[A-Za-zÀ-ÿ0-9]/g) || ['?']).slice(0, 3).join('').toUpperCase();
const logoSrc = r => r.logo || (r.fav ? r.fav.replace(/^http:/i, 'https:') : '');
function artHtml(r, cls = '') {
  const src = logoSrc(r);
  return `<span class="art ${cls}" style="--h:${hue(r.name)}">${esc(initials(rdShort(r.name)))}${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
}

// ---------- datos ----------
let RADIOS = [];
let FAV = new Set(LS.get('fav', []));
const URLS = LS.get('urls', {});            // enlaces renovados en el celular
const SYNC = { net: false, at: 0, tvAt: 0 };
// enlace renovado en el celular: solo vale mientras la PC siga mandando el mismo enlace de antes
const urlFor = r => { const o = URLS[r.id]; return o && o.from === r.url ? o.url : r.url; };
const prepR = r => ({ ...r, orig: r.url, url: urlFor(r), fq: rdFreq(r), short: rdShort(r.name) });
// radios y canales guardados desde el buscador del celular (la PC no los ve)
let MYR = LS.get('myR', []), MYT = LS.get('myT', []);
async function loadData(cacheOnly) {
  let d = null;
  if (!cacheOnly) try { d = await getData('radios.json'); } catch { }
  const ok = !!(d && Array.isArray(d.radios));
  if (!cacheOnly) SYNC.net = ok;
  if (ok) LS.set('data', d); else d = LS.get('data', { radios: [] });   // sin internet: la última copia
  SYNC.at = d.at || 0;
  const pc = d.radios.filter(r => r && r.id && r.url).map(prepR);
  const have = new Set(pc.flatMap(r => [r.uuid, r.orig].filter(Boolean)));
  SYNC.pcR = pc.length;
  RADIOS = [...pc, ...MYR.filter(r => !have.has(r.uuid) && !have.has(r.url)).map(r => ({ ...prepR(r), mine: true }))];   // + las guardadas en el celular
  setCount();
}
function setCount() {      // el contador de arriba, según la pestaña abierta
  const p = (document.querySelector('.tabs button.on') || {}).dataset || {}, n = (k, a, b) => k ? `● ${k} ${k > 1 ? b : a}` : '';
  $('#count').textContent = p.p === 'pgTv' ? n(CHANNELS.length, 'canal', 'canales') : p.p === 'pgYt' ? n(YTD.videos.length, 'video', 'videos') : p.p === 'pgMu' ? n(M.songs.length, 'canción', 'canciones') : p.p === 'pgPc' ? (LS.get('rcUrl', '') ? '● PC guardada' : '') : n(RADIOS.length, 'radio', 'radios');
}
const ordered = () => [...RADIOS.filter(r => FAV.has(r.id)), ...RADIOS.filter(r => !FAV.has(r.id))];

// ---------- lista ----------
function tileHtml(r) {
  const on = P.cur && P.cur.id === r.id;
  return `<button class="tile${on ? ' on' : ''}" data-id="${esc(r.id)}">${r.mine ? '<span class="mine" title="Guardada en el celular">📱</span>' : ''}${artHtml(r)}<span class="nm">${esc(r.short)}</span><span class="fq">${esc(r.fq || ' ')}</span></button>`;
}
function renderList() {
  const q = norm($('#q').value.trim());
  const match = r => !q || norm(r.name + ' ' + r.fq + ' ' + (r.tags || '')).includes(q);
  const favs = RADIOS.filter(r => FAV.has(r.id) && match(r)), rest = RADIOS.filter(r => !FAV.has(r.id) && match(r));
  $('#favWrap').hidden = !favs.length;
  $('#favTiles').innerHTML = favs.map(tileHtml).join('');
  $('#tiles').innerHTML = rest.map(tileHtml).join('');
  const none = !favs.length && !rest.length;
  $('#empty').hidden = !none;
  $('#empty').textContent = RADIOS.length ? 'Ninguna radio con ese nombre.' : !SYNC.ready ? 'Cargando…'
    : 'Todavía no hay radios. En la PC toca 📱 → 🌎 DJ Lewis Móvil → 📲 Enviar al celular.';
  markEq();
}
function markEq() {
  document.querySelectorAll('.tile').forEach(t => {
    const on = P.cur && t.dataset.id === P.cur.id;
    t.classList.toggle('on', !!on);
    const a = t.querySelector('.art'), eq = a.querySelector('.eq');
    if (on && P.state === 'live') { if (!eq) a.insertAdjacentHTML('beforeend', '<span class="eq"><i></i><i></i><i></i></span>'); }
    else if (eq) eq.remove();
  });
}
document.addEventListener('click', e => {
  const t = e.target.closest('.tile'); if (!t) return;
  const r = RADIOS.find(x => x.id === t.dataset.id); if (!r) return;
  if (P.cur && P.cur.id === r.id) { if (P.state === 'live' || P.state === 'wait') openSheet(); else play(r); }
  else play(r);
});
$('#q').addEventListener('input', renderList);

// ---------- reproductor ----------
const au = $('#au');
const P = { cur: null, state: 'idle', renewed: false, pausedAt: 0, waitT: 0, sleepEnd: 0, sleepMin: 0 };
au.volume = LS.get('vol', 100) / 100;
$('#vol').value = Math.round(au.volume * 100);

function setState(s) { P.state = s; paint(); }
function play(r, fresh) {
  if (!r) return;
  if (T.cur) tvStop();       // la radio cierra la TV
  if (Y.cur) ytStop();       // y YouTube
  muOff();                   // y pausa Mi música
  const same = P.cur && P.cur.id === r.id;
  P.cur = r; LS.set('last', r.id);
  if (!same) P.renewed = false;
  setState('wait');
  clearTimeout(P.waitT);
  P.waitT = setTimeout(() => { if (P.state === 'wait') fail('No responde'); }, 15000);
  attach(r);                 // radio en vivo: siempre desde "ahora"
  meta();
}
const go = () => au.play().catch(err => { if (err && err.name === 'NotAllowedError') setState('pause'); });
// radios HLS (.m3u8): si el celular no las abre solo, usa hls.js (se descarga solo la primera vez que hace falta)
let hls = null, hlsLib = null;
const isHls = r => r.hls || /\.m3u8(\?|$)/i.test(r.url);
function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls);
  return hlsLib || (hlsLib = new Promise(ok => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
    s.onload = () => ok(window.Hls || null);
    s.onerror = () => { hlsLib = null; ok(null); };
    document.head.appendChild(s);
  }));
}
function attach(r) {
  if (hls) { hls.destroy(); hls = null; }
  if (isHls(r) && (window.MediaSource || window.ManagedMediaSource)) {   // Chrome dice "maybe" a HLS pero falla: mejor hls.js
    const id = r.id;
    loadHls().then(H => {
      if (!P.cur || P.cur.id !== id || P.state !== 'wait') return;
      if (!H || !H.isSupported()) { au.src = r.url; go(); return; }      // sin hls.js: que lo intente el celular solo
      hls = new H({ maxBufferLength: 20 });
      hls.on(H.Events.ERROR, (e, d) => { if (d && d.fatal) fail('hls'); });
      hls.loadSource(r.url); hls.attachMedia(au); go();
    });
    return;
  }
  au.src = r.url; go();
}
function toggle() {
  if (!P.cur) return;
  if (P.state === 'live' || P.state === 'wait') { au.pause(); P.pausedAt = Date.now(); clearTimeout(P.waitT); setState('pause'); }
  else play(P.cur);
}
function step(d) {
  const L = ordered(); if (!L.length) return;
  const i = P.cur ? L.findIndex(r => r.id === P.cur.id) : -1;
  play(L[(i + d + L.length) % L.length]);
}
async function fail(why) {
  clearTimeout(P.waitT);
  if (!P.cur || P.state === 'pause') return;
  if (!P.renewed && P.cur.uuid) {          // primero intenta renovar el enlace solo
    P.renewed = true;
    if (await renew(P.cur, false)) return;
  }
  if (hls) { hls.destroy(); hls = null; }
  au.removeAttribute('src'); au.load();
  setState('err');
  toast(`<b>${esc(P.cur.short)}</b> no responde ahora.<br><small>Prueba 🔄 Renovar o vuelve a intentar en un rato.</small>`, 'bad', 6000);
}
au.addEventListener('playing', () => { clearTimeout(P.waitT); setState('live'); });
au.addEventListener('waiting', () => {
  if (P.state !== 'live') return;
  setState('wait');
  clearTimeout(P.waitT);
  P.waitT = setTimeout(() => { if (P.state === 'wait') play(P.cur); }, 12000);   // se cortó: reconecta
});
au.addEventListener('error', () => { if (P.cur && au.getAttribute('src')) fail('error'); });
au.addEventListener('pause', () => { if (P.state === 'live' && !au.ended) { P.pausedAt = Date.now(); setState('pause'); } });   // pausa desde la notificación o los audífonos
au.addEventListener('ended', () => { if (P.cur) play(P.cur); });

// Renovar: pide el enlace actual de la radio a Radio Browser (para radios cuyos enlaces caducan)
const RB = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info'];
async function renew(r, manual) {
  if (!r.uuid) { if (manual) { toast('Esta radio se agregó a mano en la PC; no se puede renovar desde aquí.', 'bad'); play(r); } return false; }
  if (manual) { setState('wait'); toast('🔄 Buscando el enlace nuevo…', '', 2500); }
  for (const h of RB) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
      const res = await fetch(`${h}/json/stations/byuuid/${encodeURIComponent(r.uuid)}`, { signal: ctl.signal });
      clearTimeout(t);
      if (!res.ok) continue;
      const s = (await res.json())[0];
      const url = s && (s.url_resolved || s.url);
      if (!url) break;
      if (/^https:/i.test(url)) { r.url = url; URLS[r.id] = { from: r.orig || r.url, url }; LS.set('urls', URLS); }
      if (P.cur && P.cur.id === r.id) play(r);
      if (manual) toast('✅ Enlace renovado.', '', 2500);
      return true;
    } catch { }
  }
  if (manual) { toast('No se pudo renovar (¿sin internet?).', 'bad'); if (P.cur && P.cur.id === r.id) setState('err'); }
  return false;
}

// ---------- pantalla "Sonando" y barrita ----------
function stHtml() {
  return { live: '<span class="live">● EN VIVO</span>', wait: '<span class="wait">Conectando…</span>', pause: '<span class="pause">⏸ En pausa</span>',
    err: '<span class="err">⚠ No responde</span>', idle: '' }[P.state] || '';
}
function paint() {
  const r = P.cur, on = P.state === 'live' || P.state === 'wait';
  const enRadio = !!document.querySelector('#pgRadio.on');
  $('#mini').hidden = !r || (!enRadio && !on);              // la última radio solo se ve en Radios (o en todas si está sonando)
  if (r) {
    $('#miniArt').outerHTML = artHtml(r, 'sm').replace('<span class="art sm"', '<span class="art sm" id="miniArt"');
    $('#miniName').textContent = r.short + (r.fq ? ' · ' + r.fq : '');
    $('#miniSt').textContent = { live: '● En vivo', wait: 'Conectando…', pause: 'En pausa · toca ▶', err: 'No responde', idle: 'Toca ▶ para escuchar' }[P.state] || '';
    $('#miniPlay').textContent = on ? '⏸' : '▶';
    $('#bPlay').textContent = on ? '⏸' : '▶';
    $('#shArt').outerHTML = artHtml(r, 'big').replace('<span class="art big"', '<span class="art big" id="shArt"');
    $('#shName').textContent = r.short;
    $('#shSub').textContent = [r.fq, (r.tags || '').split(',').slice(0, 2).join(', ')].filter(Boolean).join(' · ');
    $('#shSt').innerHTML = stHtml();
    const f = FAV.has(r.id);
    $('#shFav').textContent = f ? '★' : '☆'; $('#shFav').classList.toggle('on', f);
    $('#bSave').hidden = isSavedR(r); $('#bDel').hidden = !r.mine;
  }
  if ('mediaSession' in navigator && !M.active) navigator.mediaSession.playbackState = on ? 'playing' : (r ? 'paused' : 'none');
  markEq();
}
function openSheet() { if (P.cur) { $('#sheet').hidden = false; paint(); } }
function closeSheet() { if (!$('#sheet').hidden) { $('#sheet').hidden = true; } }
$('#shClose').onclick = closeSheet;
$('#mini').addEventListener('click', e => { if (!e.target.closest('#miniPlay')) openSheet(); });
$('#miniPlay').onclick = toggle;
$('#bPlay').onclick = toggle;
$('#bPrev').onclick = () => step(-1);
$('#bNext').onclick = () => step(1);
$('#bRenew').onclick = () => P.cur && renew(P.cur, true);
$('#shFav').onclick = () => {
  if (!P.cur) return;
  const id = P.cur.id;
  if (FAV.has(id)) FAV.delete(id); else FAV.add(id);
  LS.set('fav', [...FAV]);
  toast(FAV.has(id) ? '★ Agregada a favoritas (salen primero).' : 'Quitada de favoritas.', '', 2200);
  paint(); renderList();
};
$('#vol').addEventListener('input', e => { au.volume = e.target.value / 100; LS.set('vol', +e.target.value); });

// apagar solo (para dormir)
const SLEEP = [0, 15, 30, 60, 90];
$('#bSleep').onclick = () => {
  const i = (SLEEP.indexOf(P.sleepMin) + 1) % SLEEP.length;
  P.sleepMin = SLEEP[i];
  P.sleepEnd = P.sleepMin ? Date.now() + P.sleepMin * 60000 : 0;
  sleepTick();
  if (P.sleepMin) toast(`⏰ Se apagará en ${P.sleepMin} min.`, '', 2200);
};
function sleepTick() {
  const b = $('#bSleep');
  if (!P.sleepEnd) { b.textContent = '⏰ Apagar: no'; b.classList.remove('on'); return; }
  const left = Math.ceil((P.sleepEnd - Date.now()) / 60000);
  if (left <= 0) {
    P.sleepEnd = 0; P.sleepMin = 0;
    const v0 = au.volume; let k = 0;
    const fade = setInterval(() => {                 // baja el volumen poco a poco y pausa
      k++; au.volume = Math.max(0, v0 * (1 - k / 20));
      if (k >= 20) { clearInterval(fade); if (P.state === 'live' || P.state === 'wait') toggle(); au.volume = v0; }
    }, 150);
    b.textContent = '⏰ Apagar: no'; b.classList.remove('on');
    return;
  }
  b.textContent = `⏰ Apaga en ${left} min`; b.classList.add('on');
}
setInterval(sleepTick, 15000);

// controles en la notificación / pantalla bloqueada
function meta() {
  if (!('mediaSession' in navigator) || !P.cur) return;
  const r = P.cur, src = logoSrc(r);
  const art = src ? [{ src: new URL(src, location.href).href, sizes: '256x256' }] : [{ src: new URL('img/dj-lewis.png', location.href).href, sizes: '256x256', type: 'image/png' }];
  navigator.mediaSession.metadata = new MediaMetadata({ title: r.short, artist: (r.fq ? r.fq + ' · ' : '') + 'En vivo', album: 'DJ Lewis', artwork: art });
}
const MS_H = {};              // se guardan para que Mi música pueda tomar los controles cuando suena
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession, H = (a, f) => { MS_H[a] = f; try { ms.setActionHandler(a, f); } catch { } };
  H('play', () => { if (T.cur) vid.play(); else if (P.state !== 'live') play(P.cur); });
  H('pause', () => { if (T.cur) vid.pause(); else if (P.state === 'live' || P.state === 'wait') toggle(); });
  H('stop', () => { if (T.cur) tvStop(); else if (P.state === 'live' || P.state === 'wait') toggle(); });
  H('previoustrack', () => { if (!T.cur) step(-1); });
  H('nexttrack', () => { if (!T.cur) step(1); });
}

// ---------- TV (M.2) ----------
// Los canales con enlace "https" se ven aquí. Los "http" el celular los bloquea dentro de una app publicada: se abren en VLC.
let CHANNELS = [];
// (12/12) ya no se recuerda "este canal falló → VLC" ni "sí a VLC para siempre": se borra lo guardado antes
try { localStorage.removeItem('djm.tvVlc'); localStorage.removeItem('djm.vlcOk'); } catch { }
// (22/12) En la PC y la TV no hay VLC de Android: se usa la señal oficial del canal. "in" = enlace seguro del canal, se ve aquí;
// "emb" = el reproductor del propio canal (o su YouTube oficial) dentro de DJ Lewis; "web" = su página en vivo, en otra pestaña.
// Si hay "in" y "emb", se prueba primero "in" (directo, sin publicidad del reproductor) y, si falla, se pasa solo a "emb".
// Comprobados el 22/12/2026. Nativa, TV Perú y RPP: enlaces de la lista pública Famelack. Panamericana y Canal N siguen sin señal que funcione aquí.
// América TV prohíbe mostrar su reproductor en otras páginas: solo web. RPP y Exitosa también, por eso van con su YouTube oficial.
const VLC_OK = /Android/i.test(navigator.userAgent), EQ = VLC_OK ? 'este celular' : 'este equipo';
const YT_LIVE = 'https://www.youtube.com/embed/live_stream?autoplay=1&playsinline=1&rel=0&channel=';
const OFI = {
  'atv': { in: 'https://ddycmnicl95kp.cloudfront.net/live/1wk5g7itgjof/master.m3u8', web: 'https://www.atv.pe/envivo-atv/' },
  'latina': { emb: 'https://rudo.video/live/latina', web: 'https://www.latina.pe/vivo' },
  'america tv': { web: 'https://tvgo.americatv.com.pe/canalesenvivo' },
  'nativa': { in: 'https://oneplay.iptvperu.tv:1936/static/nativa1.stream/chunks.m3u8' },
  'tv peru': { in: 'https://cdnhd3.iblups.net/hls/2ee85c7a0aff45d4b0f05552d81cadb07.m3u8', emb: 'https://irtp-player.iblups.net/tvperuhd', web: 'https://www.irtpplay.gob.pe/tvperu/envivo' },
  'exitosa tv': { emb: YT_LIVE + 'UCxgO_rak_BKZP8VNVmYqbWg', web: 'https://www.exitosanoticias.pe/tv/envivo' },
  'rpp tv': { in: 'https://redirector.rudo.video/hls-video/567ffde3fa319fadf3419efda25619456231dfea/rpptv/rpptv.smil/playlist.m3u8', emb: 'https://www.youtube.com/embed/videoseries?list=UULV5j8-2FT0ZMMBkmK72R4aeA&autoplay=1&playsinline=1&rel=0', web: 'https://rpp.pe/tv-vivo' }   // tiene varias transmisiones a la vez y YT_LIVE no elige: se usa su lista "En vivo" (la actual va primero)
};
// (22/12) Canales agregados con un enlace que no es de video: el tipo va en el mismo enlace, así viaja igual a la PC y a los demás equipos.
// YouTube (canal o transmisión) · "#dj=emb" = página que se ve aquí dentro · "#dj=web" = página que se abre aparte · "#dj=lista" = lista "En vivo" del canal de YouTube
function linkOf(u) {
  u = String(u || '');
  let m = u.match(/^https:\/\/www\.youtube\.com\/channel\/UC([\w-]{22})/);
  if (m) return { yt: 1, web: `https://www.youtube.com/channel/UC${m[1]}/live`, emb: /#dj=lista$/.test(u) ? `https://www.youtube.com/embed/videoseries?list=UULV${m[1]}&autoplay=1&playsinline=1&rel=0` : YT_LIVE + 'UC' + m[1] };
  m = u.match(/^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})/);
  if (m) return { yt: 1, web: u, emb: `https://www.youtube.com/embed/${m[1]}?autoplay=1&playsinline=1&rel=0` };
  m = u.match(/^(https?:\/\/.+)#dj=(emb|web)$/);
  return m ? (m[2] === 'emb' ? { web: m[1], emb: m[1], box: 1 } : { web: m[1] }) : null;
}
const ofi = c => linkOf(c.url) || (!VLC_OK && OFI[tvShort(c.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')]) || {};
const secure = c => /^https:/i.test(c.url) && !linkOf(c.url);
const tvSrc = c => secure(c) ? c.url : ofi(c).in || c.url;
const IN_BAD = new Set();                   // canales cuyo enlace directo falló: se usa su reproductor oficial hasta recargar la app
const tvEmb = c => secure(c) || (ofi(c).in && !IN_BAD.has(c.id)) ? '' : ofi(c).emb || '';
const inApp = c => secure(c) || !!ofi(c).in || !!tvEmb(c);
const tvTag = c => inApp(c) ? '<span class="tag in">Aquí</span>' : ofi(c).web ? '<span class="tag web">Web oficial ↗</span>' : '<span class="tag vlc">VLC</span>';
function openTv(c) {
  if (inApp(c)) tvPlay(c); else if (ofi(c).web) openWeb(c); else askVlc(c);
}
function quiet() {                          // que no suenen dos cosas a la vez
  if (P.state === 'live' || P.state === 'wait') toggle();
  if (Y.cur) ytStop();
  muOff();
  if (T.cur) tvStop();
}
function openWeb(c) {
  quiet();
  window.open(ofi(c).web, '_blank', 'noopener');
}
async function loadTv(cacheOnly) {
  let d = null;
  if (!cacheOnly) try { d = await getData('tv.json'); } catch { }
  if (d && Array.isArray(d.channels)) LS.set('tv', d); else { d = LS.get('tv', { channels: [] }); if (!cacheOnly) SYNC.net = false; }
  SYNC.tvAt = d.at || 0;
  const pc = d.channels.filter(c => c && c.id && c.url), have = new Set(pc.map(c => c.url));
  SYNC.pcT = pc.length;
  CHANNELS = [...pc, ...MYT.filter(c => !have.has(c.url)).map(c => ({ ...c, mine: true }))];
}

// ---------- Pasar tu lista (M.4): la PC la envía a internet con "📲 Enviar al celular" ----------
const fmtAt = ms => ms ? new Date(ms).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
function renderSync() {
  const at = Math.max(SYNC.at, SYNC.tvAt, SYNC.ytAt || 0);
  $('#syncCard').innerHTML = (SYNC.net ? '<span class="ok">✓ Al día</span>' : '<span class="warn">⚠ Sin internet: usando la lista guardada</span>') +
    `<br><small>Lista de la PC del ${esc(fmtAt(at))}<br>${SYNC.pcR || 0} radios · ${SYNC.pcT || 0} canales · ${YTD.videos.length} videos</small>` +
    (RADIOS.length - (SYNC.pcR || 0) + CHANNELS.length - (SYNC.pcT || 0) > 0
      ? `<br><small>📱 Guardados solo en el celular: ${RADIOS.length - (SYNC.pcR || 0)} radios · ${CHANNELS.length - (SYNC.pcT || 0)} canales</small>` : '');
}
// (18/12) Lo último de la PC, casi al instante: se lee directo del repositorio de GitHub (por el código del último envío),
// sin esperar a que GitHub publique la página (~1 min) ni sus copias guardadas (hasta 10 min). Si falla, se usa la página.
const FRESH = { sha: '' };
async function freshSha() {
  const R = ghRepo(); if (!R) return '';
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(`https://api.github.com/repos/${R.o}/${R.r}/commits?path=datos&per_page=1`, { cache: 'no-store', signal: ctl.signal });
    if (!r.ok) return '';
    const j = await r.json(); return (j && j[0] && j[0].sha) || '';
  } catch { return ''; } finally { clearTimeout(t); }
}
async function getData(name) {
  const R = ghRepo();
  if (FRESH.sha && R) try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`https://raw.githubusercontent.com/${R.o}/${R.r}/${FRESH.sha}/datos/${name}`, { signal: ctl.signal }); clearTimeout(t);
    if (r.ok) return await r.json();
  } catch { }
  const r = await fetch('datos/' + name, { cache: 'no-cache' });
  return r.ok ? await r.json() : null;
}
// mientras la app está abierta y en pantalla, cada 2 minutos mira (con una consulta liviana) si la PC mandó algo nuevo
setInterval(async () => {
  if (document.visibilityState !== 'visible' || !SYNC.ready) return;
  const sha = await freshSha();
  if (sha && sha !== FRESH.sha) { SYNC.last = Date.now(); syncData(false, sha); }
}, 120000);
async function syncData(manual, sha) {
  FRESH.sha = sha || await freshSha() || FRESH.sha;
  const ids = l => new Set(l.map(x => x.id));
  const r0 = ids(RADIOS), t0 = ids(CHANNELS), y0 = ids(YTD.videos), at0 = Math.max(SYNC.at, SYNC.tvAt, SYNC.ytAt || 0);
  if (manual) { $('#syncNow').disabled = true; $('#syncNow').textContent = '🔄 Buscando…'; }
  await Promise.all([loadData(), loadTv(), loadYt()]);
  if (manual) { $('#syncNow').disabled = false; $('#syncNow').textContent = '🔄 Buscar cambios ahora'; }
  renderList(); renderTv(); renderYt(); renderSync(); setCount();
  const at = Math.max(SYNC.at, SYNC.tvAt, SYNC.ytAt || 0);
  if (!SYNC.net) { if (manual) toast('Sin internet. Se usa la lista guardada.', 'bad'); return; }
  if (at0 && at > at0) {
    const parts = [], n = l => l.length;
    const rAdd = RADIOS.filter(x => !r0.has(x.id)), rDel = [...r0].filter(id => !RADIOS.some(x => x.id === id));
    const tAdd = CHANNELS.filter(x => !t0.has(x.id)), tDel = [...t0].filter(id => !CHANNELS.some(x => x.id === id));
    if (n(rAdd)) parts.push(`+${n(rAdd)} radio${n(rAdd) > 1 ? 's' : ''}`);
    if (n(rDel)) parts.push(`−${n(rDel)} radio${n(rDel) > 1 ? 's' : ''}`);
    if (n(tAdd)) parts.push(`+${n(tAdd)} canal${n(tAdd) > 1 ? 'es' : ''}`);
    if (n(tDel)) parts.push(`−${n(tDel)} canal${n(tDel) > 1 ? 'es' : ''}`);
    const yAdd = YTD.videos.filter(x => !y0.has(x.id)), yDel = [...y0].filter(id => !YTD.videos.some(x => x.id === id));
    if (n(yAdd)) parts.push(`+${n(yAdd)} video${n(yAdd) > 1 ? 's' : ''}`);
    if (n(yDel)) parts.push(`−${n(yDel)} video${n(yDel) > 1 ? 's' : ''}`);
    toast(`🔄 Tu lista se actualizó desde la PC${parts.length ? ': ' + parts.join(', ') : ''}.`, '', 4500);
  } else if (manual) toast('✓ Ya tienes lo último de la PC.', '', 2500);
}
$('#syncNow').onclick = () => syncData(true);
document.addEventListener('visibilitychange', () => {        // al volver a la app (estaba en segundo plano), revisa si hay cambios
  if (document.visibilityState === 'visible' && Date.now() - (SYNC.last || 0) > 60000) { SYNC.last = Date.now(); syncData(false); }
});
const tvShort = n => String(n || '').replace(/\s*\((peru|perú)\)\s*/i, ' ').replace(/^America Television$/i, 'América TV').trim();
function chHtml(c) {
  const on = T.cur && T.cur.id === c.id;
  const sub = [c.cat, c.q ? (c.q >= 1080 ? 'HD' : c.q >= 720 ? 'HD 720' : 'SD') : ''].filter(Boolean).join(' · ');
  const art = `<span class="art" style="--h:${hue(c.name)}">${esc(initials(tvShort(c.name)))}${c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
  return `<button class="ch${on ? ' on' : ''}" data-tv="${esc(c.id)}">${art}<span class="ct"><b>${c.mine ? '<span class="mine">📱</span> ' : ''}${esc(tvShort(c.name))}</b><small>${esc(sub)}</small></span>${tvTag(c)}${c.mine ? `<span class="rm" role="button" aria-label="Quitar de mi lista" data-rmt="${esc(c.id)}">✕</span>` : ''}</button>`;
}
function renderTv() {
  const L = [...CHANNELS.filter(inApp), ...CHANNELS.filter(c => !inApp(c))];   // los que se ven aquí, primero
  $('#tvList').innerHTML = L.map(chHtml).join('');
  $('#tvEmpty').hidden = !!CHANNELS.length || !SYNC.ready;
  if (!VLC_OK) $('#tvNote').innerHTML = '<span class="tag in">Aquí</span> se ve dentro de DJ Lewis. <span class="tag web">Web oficial ↗</span> abre la página del canal en otra pestaña. <span class="tag vlc">VLC</span> solo se ve en el celular.';
}
document.addEventListener('click', e => {
  const rm = e.target.closest('[data-rmt]');
  if (rm) { const c = CHANNELS.find(x => x.id === rm.dataset.rmt); if (c && confirm(`¿Quitar "${tvShort(c.name)}" de tu lista de ${EQ}?`)) saveTv(c, false); return; }
  const b = e.target.closest('[data-tv]'); if (!b) return;
  const c = CHANNELS.find(x => x.id === b.dataset.tv); if (!c) return;
  openTv(c);
});

const vid = $('#vid');
const T = { cur: null, state: 'idle', waitT: 0 };
let vhls = null;
function tvSt(s) {
  T.state = s;
  $('#tvSt').innerHTML = { live: '<span class="live">● EN VIVO</span>', wait: '<span class="wait">Conectando…</span>', err: '<span class="err">⚠ No responde</span>' }[s] || '';
  const w = T.cur && ofi(T.cur).web;
  $('#tvVlc').hidden = (s !== 'err' && !(T.cur && tvEmb(T.cur))) || !(VLC_OK || w);
  $('#tvVlc').textContent = w ? (s !== 'err' ? 'Web oficial ↗' : 'Abrir web oficial ↗') : 'Abrir en VLC';
  $('#tvFull').hidden = s === 'err';
}
const FR_BOX = 'allow-scripts allow-same-origin allow-forms allow-presentation';   // una página agregada a mano no puede sacarte de DJ Lewis ni abrir ventanas
// reproductor del propio canal, dentro de un marco. La app no puede saber si falló: por eso siempre queda a la mano "Web oficial"
function tvFrame(url, box) {
  const old = $('#tvFr'); if (old) old.remove();
  vid.hidden = !!url;
  if (!url) return;
  const f = document.createElement('iframe');
  f.id = 'tvFr'; f.title = 'Canal en vivo'; f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  if (box) f.sandbox = FR_BOX;
  f.onload = () => { if (f.isConnected) tvSt('emb'); };
  f.src = url; vid.after(f);
}
function tvPlay(c) {
  if (P.state === 'live' || P.state === 'wait') toggle();     // pausa la radio
  if (Y.cur) ytStop();
  muOff();
  T.cur = c;
  $('#tvBox').hidden = false; $('#tvName').textContent = tvShort(c.name);
  $('#tvSave').hidden = isSavedT(c);
  tvSt('wait'); renderTv();
  if (vhls) { vhls.destroy(); vhls = null; }
  clearTimeout(T.waitT);
  const emb = tvEmb(c);
  tvFrame(emb, ofi(c).box);
  if (emb) {
    vid.pause(); vid.removeAttribute('src'); vid.load();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;   // lo maneja el reproductor del canal
    window.scrollTo(0, 0); return;
  }
  T.waitT = setTimeout(() => { if (T.state === 'wait') tvFail(); }, !secure(c) && ofi(c).in && ofi(c).emb ? 12000 : 20000);
  const vgo = () => vid.play().catch(() => { });
  if (window.MediaSource || window.ManagedMediaSource) {
    loadHls().then(H => {
      if (T.cur !== c) return;
      if (!H || !H.isSupported()) { vid.src = tvSrc(c); vgo(); return; }
      vhls = new H({ maxBufferLength: 20 });
      vhls.on(H.Events.ERROR, (e, d) => { if (d && d.fatal) tvFail(); });
      vhls.loadSource(tvSrc(c)); vhls.attachMedia(vid); vgo();
    });
  } else { vid.src = tvSrc(c); vgo(); }
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: tvShort(c.name), artist: 'TV en vivo', album: 'DJ Lewis',
    artwork: c.logo ? [{ src: c.logo, sizes: '512x512' }] : [] });
  window.scrollTo(0, 0);
}
function tvFail() {
  clearTimeout(T.waitT);
  if (!T.cur) return;
  if (vhls) { vhls.destroy(); vhls = null; }
  vid.removeAttribute('src'); vid.load();
  const c = T.cur, o = ofi(c);
  if (!secure(c) && o.in && o.emb && !IN_BAD.has(c.id)) { IN_BAD.add(c.id); tvPlay(c); return; }   // el directo falló: reproductor oficial
  tvSt('err');
  toast(`<b>${esc(tvShort(T.cur.name))}</b> no responde ahora.<br><small>Tócalo otra vez en un rato.${VLC_OK ? ' Si sigue sin verse, puedes usar "Abrir en VLC".' : ofi(T.cur).web ? ' O usa "Abrir web oficial".' : ''}</small>`, 'bad', 6000);
}
function tvStop() {
  clearTimeout(T.waitT);
  if (vhls) { vhls.destroy(); vhls = null; }
  vid.pause(); vid.removeAttribute('src'); vid.load();
  tvFrame(''); T.cur = null; tvSt('idle');
  $('#tvBox').hidden = true; renderTv();
  meta();
}
vid.addEventListener('playing', () => { clearTimeout(T.waitT); tvSt('live'); });
vid.addEventListener('error', () => { if (T.cur && vid.getAttribute('src')) tvFail(); });
$('#tvStop').onclick = tvStop;
$('#tvVlc').onclick = () => T.cur && (ofi(T.cur).web ? openWeb(T.cur) : askVlc(T.cur));
$('#tvFull').onclick = () => {
  const el = $('#tvFr') || vid;
  const fs = el.requestFullscreen ? el.requestFullscreen() : el.webkitEnterFullscreen ? (el.webkitEnterFullscreen(), Promise.resolve()) : Promise.reject();
  fs.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch { } }).catch(() => { });
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) try { screen.orientation.unlock(); } catch { } });

// abrir en VLC (Android): "intent://" con la app VLC; si no está instalada, Play Store
const VLC_STORE = 'https://play.google.com/store/apps/details?id=org.videolan.vlc';
function vlcLink(c) {
  const m = c.url.match(/^(https?):\/\/(.+)$/i);
  if (!m) return '';
  return `intent://${m[2]}#Intent;scheme=${m[1].toLowerCase()};package=org.videolan.vlc;type=video/*;S.title=${encodeURIComponent(tvShort(c.name))};S.browser_fallback_url=${encodeURIComponent(VLC_STORE)};end`;
}
let vlcPending = null;
function askVlc(c) {
  if (!VLC_OK) { toast(`<b>${esc(tvShort(c.name))}</b> no se puede ver en la PC ni en la TV.<br><small>No tiene señal oficial en internet. Ábrelo en el celular (con VLC) o en el programa DJ Lewis de tu PC.</small>`, 'bad', 6000); return; }
  vlcPending = c; $('#vlcDlg').hidden = false;      // siempre pregunta antes de salir de la app
}
function openVlc(c) {
  if (P.state === 'live' || P.state === 'wait') toggle();     // pausa la radio
  if (T.cur) tvStop();
  location.href = vlcLink(c);
}
$('#vlcNo').onclick = () => { $('#vlcDlg').hidden = true; vlcPending = null; };
$('#vlcGo').onclick = () => { $('#vlcDlg').hidden = true; if (vlcPending) openVlc(vlcPending); vlcPending = null; };

// ---------- YouTube (M.7): tus videos guardados en la PC (solo los enlaces) ----------
let YTD = { cats: [], videos: [], stats: {} };
const Y = { cur: null, tab: LS.get('ytTab', 'rec'), queue: [], player: null, api: null };
let MYV = LS.get('myV', []);      // videos agregados en el celular (M.11), hasta que la PC los devuelva en su lista
async function loadYt(cacheOnly) {
  let d = null;
  if (!cacheOnly) try { d = await getData('youtube.json'); } catch { }
  if (d && Array.isArray(d.videos)) LS.set('yt', d); else d = LS.get('yt', null) || { videos: [], cats: [] };
  SYNC.ytAt = d.at || 0;
  YTD = { cats: d.cats || [], videos: (d.videos || []).filter(v => v && /^[\w-]{11}$/.test(v.id)), stats: { ...(d.stats || {}) } };
  // + los agregados en el celular: si la PC ya los tiene (con su pestaña), se dejan de guardar aparte
  const byId = new Map(YTD.videos.map(v => [v.id, v]));
  MYV = MYV.filter(m => { const p = byId.get(m.id); return !p || !(m.cats || []).every(c => (p.cats || []).includes(c)); });
  LS.set('myV', MYV);
  for (const m of MYV) {
    const p = byId.get(m.id);
    if (p) p.cats = [...new Set([...(p.cats || []), ...(m.cats || [])])];
    else { YTD.videos.unshift({ id: m.id, title: m.title, artist: m.artist, cats: m.cats || [], mine: true }); if (!YTD.stats[m.id]) YTD.stats[m.id] = [m.at, m.at, 0]; }
  }
  if (Y.tab !== 'rec' && Y.tab !== 'fila' && !YTD.cats.some(c => c.id === Y.tab)) Y.tab = 'rec';     // (18/12) 'top' (Más oídas) ya no existe
}
const ytSt = (v, i) => (YTD.stats[v.id] || [0, 0, 0])[i] || 0;   // 0 = primera vez, 1 = última vez, 2 = veces
const fmtDur = s => s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';
// (17/12) Mi Fila de YouTube: los videos que elegiste para que suenen después (solo en el celular, queda guardada)
Y.fila = LS.get('ytFila', []);
const filaSave = () => LS.set('ytFila', Y.fila);
const ytById = id => YTD.videos.find(x => x.id === id);
function filaAdd(v) {
  if (!v) return;
  if (Y.fila.includes(v.id)) { toast(`Ya está en tu Fila (n.º ${Y.fila.indexOf(v.id) + 1}).`, '', 2200); return; }
  if (!Y.cur) { ytPlay(v); toast(`▶ <b>${esc(v.title)}</b>`, '', 2000); return; }    // si no suena nada, empieza de una vez
  Y.fila.push(v.id); filaSave(); renderYt(); ytUpShow();
  toast(`➕ En tu Fila (n.º ${Y.fila.length}): <b>${esc(v.title)}</b>`, '', 2400);
}
function ytUpShow() {
  const v = Y.fila.map(ytById).find(Boolean);
  $('#ytUp').hidden = !(Y.cur && v);
  if (v) $('#ytUp').textContent = '⏭ Sigue de tu Fila: ' + ytNice(v.title) + (Y.fila.length > 1 ? ` (+${Y.fila.length - 1} más)` : '');
}
function ytShown() {
  if (Y.tab === 'fila') return Y.fila.map(ytById).filter(Boolean);
  const L = YTD.videos.slice();
  if (Y.tab === 'rec') return L.sort((a, b) => ytSt(b, 0) - ytSt(a, 0));     // Todos: primero los últimos que agregaste
  return L.filter(v => (v.cats || []).includes(Y.tab));
}
// (18/12) Títulos más ordenados: los que vienen TODO EN MAYÚSCULAS se ven en letra normal; el canal sin "- Topic"
const YT_SMALL = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'al', 'mi', 'tu', 'con', 'por', 'para', 'que', 'un', 'una', 'o', 'ft', 'feat']);
function ytNice(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  const up = (t.match(/\p{Lu}/gu) || []).length, lo = (t.match(/\p{Ll}/gu) || []).length;
  if (up < 4 || up < lo * 2) return t;                       // ya tiene minúsculas: se deja como está
  return t.toLowerCase().replace(/[\p{L}\d']+/gu, (w, i) => {
    if (i > 0 && YT_SMALL.has(w) && !/[-–(\[:|]\s*$/.test(t.slice(0, i))) return w;
    if (/^(dj|mc|tv|hd|vip|ii|iii|iv)$/.test(w)) return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
}
const ytArt = a => ytNice(String(a || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, ''));
const ytCount = id => YTD.videos.filter(v => (v.cats || []).includes(id)).length;
const TXT = '\uFE0E';                                         // que ★ ♫ se vean como letra (con el color de la app), no como emoji amarillo
function renderYtGen() {
  const g = YTD.cats.find(c => c.id === Y.tab), box = $('#ytGen');
  if (!YTD.videos.length || !YTD.cats.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<button type="button" class="gbtn${g ? ' on' : ''}${Y.genOpen ? ' open' : ''}" data-ygen="1" aria-expanded="${!!Y.genOpen}">
      <span class="gi">♫${TXT}</span><span class="gt">${g ? esc(g.name) : 'Géneros'} <small>${g ? ytCount(g.id) + ' videos' : '(' + YTD.cats.length + ')'}</small></span><span class="ga">${Y.genOpen ? '▴' : '▾'}</span></button>`
    + (Y.genOpen ? `<div class="glist">${YTD.cats.map(c => `<button type="button" data-yg="${esc(c.id)}" class="${c.id === Y.tab ? 'on' : ''}"><span class="gi">♪${TXT}</span><span class="gt">${esc(c.name)}</span><small>${ytCount(c.id)}</small></button>`).join('')}</div>` : '');
}
function renderYt() {
  if (YTD.videos.length) Y.fila = Y.fila.filter(id => ytById(id));     // un video que la PC ya quitó, sale de la Fila
  const nf = Y.fila.length, fila = Y.tab === 'fila';
  const tabs = [['fila', `<span class="ti">☰${TXT}</span> Fila` + (nf ? ` (${nf})` : '')], ['rec', 'Todos']];
  $('#ytChips').innerHTML = (YTD.videos.length ? tabs.map(([k, t]) => `<button type="button" data-yc="${esc(k)}" class="${Y.tab === k ? 'on' : ''}">${t}</button>`).join('') : '')
    + '<button type="button" class="add" data-yadd="1" aria-label="Agregar video"><span class="ti">＋</span> Agregar</button>';
  renderYtGen();
  const L = ytShown();
  $('#ytList').classList.toggle('cards', !fila);      // (22/12) en pantalla grande: videos en cuadros; la Fila sigue como lista
  $('#ytList').innerHTML = (fila && nf ? `<div class="filahd"><span>Arrastra ≡ o usa ▲ ▼ para cambiar el turno</span><button type="button" data-yclear="1">Vaciar</button></div>` : '') + L.map((v, i) => {
    const on = Y.cur && Y.cur.id === v.id, q = Y.fila.indexOf(v.id), id = esc(v.id);
    const side = fila
      ? `<span class="fa sm" data-yup="${id}" role="button" aria-label="Subir un turno">▲</span><span class="fa sm" data-ydn="${id}" role="button" aria-label="Bajar un turno">▼</span><span class="fa sm" data-yx="${id}" role="button" aria-label="Quitar de la Fila">✕</span>`
      : `<span class="fa${q >= 0 ? ' in' : ''}" data-yq="${id}" role="button" aria-label="${q >= 0 ? 'En tu Fila' : 'Agregar a la Fila'}"><i class="m">${q >= 0 ? q + 1 : '➕'}</i><i class="w">${q >= 0 ? (q + 1) + 'º en Fila' : '＋ Fila'}</i></span>`;
    return `<button class="ch yt${fila ? ' fl' : ''}${on ? ' on' : ''}" data-yt="${id}">${fila ? `<span class="hdl" data-ydrag="${id}" role="button" aria-label="Arrastrar para cambiar el turno">≡</span><span class="num">${i + 1}</span>` : ''}<span class="art" style="--h:${hue(v.title)}">${v.dur ? `<span class="dur">${fmtDur(v.dur)}</span>` : ''}<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"></span>
      <span class="ct"><b>${esc(ytNice(v.title) || 'Video')}</b><small>${v.mine ? (pcStat('yt', v) === 'ok' ? '📱 Agregado en el celular · ✓ enviado a la PC' : '📱 Agregado en el celular') + (v.artist ? ' · ' : '') : ''}${esc(ytArt(v.artist))}</small></span>${side}</button>`;
  }).join('') || (fila ? '<div class="empty">Tu Fila está vacía. Toca ➕ al lado de un video para que suene después.</div>'
    : YTD.videos.length ? '<div class="empty">Esta pestaña no tiene videos.</div>' : '');
  $('#ytEmpty').hidden = !!YTD.videos.length || !SYNC.ready;
}
$('#ytChips').addEventListener('click', e => {
  if (e.target.closest('[data-yadd]')) { yaOpen(''); return; }
  const b = e.target.closest('[data-yc]'); if (!b) return;
  Y.tab = b.dataset.yc; Y.genOpen = false; LS.set('ytTab', Y.tab); renderYt();
});
$('#ytGen').addEventListener('click', e => {
  const g = e.target.closest('[data-yg]');
  if (g) { Y.tab = g.dataset.yg; Y.genOpen = false; LS.set('ytTab', Y.tab); renderYt(); scrollTo(0, 0); return; }
  if (e.target.closest('[data-ygen]')) { Y.genOpen = !Y.genOpen; renderYtGen(); }
});
// (20/12) Pantalla grande (laptop, TV): mientras suena un video, la página pasa a "video a la izquierda, lista a la derecha" (CSS)
new MutationObserver(() => $('#pgYt').classList.toggle('playing', !$('#ytBox').hidden))
  .observe($('#ytBox'), { attributes: true, attributeFilter: ['hidden'] });
// (22/12) Lo mismo en TV: el canal a la izquierda, lo más grande posible, y los demás canales a la derecha (CSS). body.tv-on = se está viendo un canal en TV o un video en YouTube
function tvWide() {
  const on = !$('#tvBox').hidden;
  $('#pgTv').classList.toggle('playing', on);
  document.body.classList.toggle('tv-on', (on && $('#pgTv').classList.contains('on')) || (!$('#ytBox').hidden && $('#pgYt').classList.contains('on')));
}
{ const o = new MutationObserver(tvWide); o.observe($('#tvBox'), { attributes: true, attributeFilter: ['hidden'] }); o.observe($('#pgTv'), { attributes: true, attributeFilter: ['class'] }); o.observe($('#ytBox'), { attributes: true, attributeFilter: ['hidden'] }); o.observe($('#pgYt'), { attributes: true, attributeFilter: ['class'] }); }
// (18/12) Fila: arrastrar un video desde sus rayitas ≡ para cambiar su turno
let YDR = null;
$('#ytList').addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-ydrag]'); if (!h || Y.tab !== 'fila') return;
  e.preventDefault(); e.stopPropagation();
  const rows = [...$('#ytList').querySelectorAll('.ch.yt')], row = h.closest('.ch.yt'), from = rows.indexOf(row);
  const mids = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
  YDR = { id: h.dataset.ydrag, rows, row, from, to: from, y0: e.clientY, mids, step: rows.length > 1 ? mids[1] - mids[0] : row.offsetHeight };
  row.classList.add('drag');
  try { h.setPointerCapture(e.pointerId); } catch { }
});
$('#ytList').addEventListener('pointermove', e => {
  if (!YDR) return;
  const D = YDR, dy = e.clientY - D.y0, c = D.mids[D.from] + dy;
  D.row.style.transform = `translateY(${dy}px)`;
  D.to = D.mids.filter((m, i) => i !== D.from && m < c).length;
  D.rows.forEach((r, i) => {
    if (i === D.from) return;
    const s = D.from < D.to && i > D.from && i <= D.to ? -D.step : D.from > D.to && i >= D.to && i < D.from ? D.step : 0;
    r.style.transform = s ? `translateY(${s}px)` : '';
  });
});
function ytDragEnd() {
  if (!YDR) return;
  const D = YDR; YDR = null;
  D.rows.forEach(r => { r.style.transform = ''; r.classList.remove('drag'); });
  if (D.to !== D.from) {
    const i = Y.fila.indexOf(D.id);
    if (i >= 0) { Y.fila.splice(i, 1); Y.fila.splice(D.to, 0, D.id); filaSave(); toast(`Turno n.º ${D.to + 1}: <b>${esc(ytNice((ytById(D.id) || {}).title))}</b>`, '', 1800); }
  }
  renderYt(); ytUpShow();
}
$('#ytList').addEventListener('pointerup', ytDragEnd);
$('#ytList').addEventListener('pointercancel', ytDragEnd);
$('#ytList').addEventListener('click', e => {
  if (e.target.closest('[data-ydrag]')) { e.stopPropagation(); return; }     // las rayitas ≡ solo sirven para arrastrar
  const q = e.target.closest('[data-yq],[data-yup],[data-ydn],[data-yx],[data-yclear]');
  if (q) {
    e.stopPropagation();
    const d = q.dataset;
    if (d.yq) filaAdd(ytById(d.yq));
    else if (d.yup) { const i = Y.fila.indexOf(d.yup); if (i > 0) { Y.fila.splice(i, 1); Y.fila.splice(i - 1, 0, d.yup); } }
    else if (d.ydn) { const i = Y.fila.indexOf(d.ydn); if (i >= 0 && i < Y.fila.length - 1) { Y.fila.splice(i, 1); Y.fila.splice(i + 1, 0, d.ydn); } }
    else if (d.yx) Y.fila = Y.fila.filter(x => x !== d.yx);
    else if (d.yclear && confirm('¿Vaciar tu Fila?')) Y.fila = [];
    if (!d.yq) { filaSave(); renderYt(); ytUpShow(); }
    return;
  }
  const b = e.target.closest('[data-yt]'); if (!b) return;
  const v = YTD.videos.find(x => x.id === b.dataset.yt); if (!v) return;
  Y.queue = ytShown().map(x => x.id);
  ytPlay(v);
});
function ytApi() {
  if (Y.api) return Y.api;
  return Y.api = new Promise((ok, no) => {
    if (window.YT && window.YT.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { Y.api = null; no(new Error('yt')); };
    document.head.appendChild(s);
  });
}
async function ytPlay(v, at) {
  if (P.state === 'live' || P.state === 'wait') toggle();     // pausa la radio
  if (T.cur) tvStop();
  muOff();
  Y.cur = v;
  if (Y.fila.includes(v.id)) { Y.fila = Y.fila.filter(x => x !== v.id); filaSave(); }   // ya está sonando: sale de la Fila
  if (Y.tab === 'fila' || !Y.queue.includes(v.id)) Y.queue = (Y.tab === 'fila' ? ytShownNoFila() : ytShown()).map(x => x.id);
  ytUpShow();
  $('#ytBox').hidden = false; $('#ytName').textContent = ytNice(v.title) + (v.artist ? ' · ' + ytArt(v.artist) : '');
  renderYt(); window.scrollTo(0, 0);
  try { await ytWarm(); } catch { toast('⚠ No se pudo abrir YouTube. ¿Hay internet?', 'bad'); return; }
  if (Y.cur !== v) return;
  Y.player.loadVideoById(at > 5 ? { videoId: v.id, startSeconds: Math.floor(at) } : v.id);
}
// el reproductor se prepara apenas se entra a la pestaña YouTube (sin video), así al tocar uno arranca más rápido
function ytWarm() {
  if (Y.ready) return Y.ready;
  return Y.ready = ytApi().then(api => new Promise(ok => {
    Y.player = new api.Player('ytPlayer', {
      width: '100%', height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => ok(Y.player),
        onStateChange: e => { if (e.data === 0) ytStep(1); },       // terminó: sigue el siguiente
        onError: e => {
          if (!Y.cur) return;
          const why = e.data === 101 || e.data === 150 ? 'no deja verse fuera de YouTube' : 'no está disponible';
          toast(`<b>${esc(Y.cur.title)}</b> ${why}.<br><small>Toca "Abrir en YouTube" o "Siguiente".</small>`, 'bad', 6000);
        }
      }
    });
  })).catch(e => { Y.ready = null; throw e; });
}
// cuando la Fila se acaba, sigue con "Recientes" (al tocar un video desde la pestaña Fila)
function ytShownNoFila() { const t = Y.tab; Y.tab = 'rec'; const L = ytShown(); Y.tab = t; return L; }
function ytStep(d) {
  if (d > 0 && Y.fila.length) {          // primero lo que elegiste en tu Fila
    const v = Y.fila.map(ytById).find(Boolean);
    if (v) { ytPlay(v); return; }
  }
  if (!Y.cur || !Y.queue.length) return;
  const i = Y.queue.indexOf(Y.cur.id), id = Y.queue[(i + d + Y.queue.length) % Y.queue.length];
  const v = YTD.videos.find(x => x.id === id); if (v) ytPlay(v);
}
function ytStop() {
  Y.cur = null;
  try { if (Y.player && Y.player.stopVideo) Y.player.stopVideo(); } catch { }
  $('#ytBox').hidden = true; renderYt(); ytUpShow();
}
$('#ytPrev').onclick = () => ytStep(-1);
$('#ytNext').onclick = () => ytStep(1);
$('#ytQ').onclick = () => {        // agregar a la Fila el video que está sonando (para repetirlo después)
  if (!Y.cur) return;
  if (Y.fila.includes(Y.cur.id)) { toast('Ya está en tu Fila.', '', 2000); return; }
  Y.fila.push(Y.cur.id); filaSave(); renderYt(); ytUpShow();
  toast(`➕ En tu Fila (n.º ${Y.fila.length}): <b>${esc(Y.cur.title)}</b>`, '', 2400);
};
$('#ytStop').onclick = ytStop;
$('#ytOpen').onclick = () => {
  if (!Y.cur) return;
  try { if (Y.player && Y.player.pauseVideo) Y.player.pauseVideo(); } catch { }
  window.open('https://www.youtube.com/watch?v=' + Y.cur.id, '_blank');    // en Android abre la app de YouTube
};

// ---------- Buscador (M.5): radios de Radio Browser y canales de iptv-org y Famelack; se guardan solo en el celular ----------
const isSavedR = s => RADIOS.some(r => r.id === s.id || (s.uuid && r.uuid === s.uuid) || r.orig === (s.orig || s.url) || r.url === s.url);
const isSavedT = s => CHANNELS.some(c => c.id === s.id || c.url === s.url);
function saveRadio(s, on) {
  if (on) {
    if (isSavedR(s)) return;
    MYR.push({ id: s.id, uuid: s.uuid, name: s.name, url: s.orig || s.url, fav: s.fav, cc: s.cc, tags: s.tags, kbps: s.kbps, hls: s.hls });
    pcSend('radio', { uuid: s.uuid || '', name: s.name, url: s.orig || s.url, fav: s.fav || '', cc: s.cc || '', tags: s.tags || '', kbps: s.kbps || 0, hls: !!s.hls });
    toast(GH.key ? '☆ Guardada en el celular y mandada a la PC.' : '☆ Guardada en tu lista del celular.<br><small>Para que llegue a la PC, pon la clave en 🔄 Pasar.</small>', '', 3500);
  } else {
    MYR = MYR.filter(x => x.id !== s.id);
    FAV.delete(s.id); LS.set('fav', [...FAV]);
    toast('Quitada de tu lista del celular.', '', 2200);
  }
  LS.set('myR', MYR);
  loadData(true).then(() => { renderList(); renderSync(); paint(); renderFind(); });
}
function saveTv(c, on) {
  if (on) {
    if (isSavedT(c)) return;
    MYT.push({ id: c.id, name: c.name, url: c.url, logo: c.logo, q: c.q, cat: c.cat });
    pcSend('tv', { name: c.name, url: c.url, logo: c.logo || '', q: c.q || 0, cat: c.cat || '' });
    toast(GH.key ? `☆ Canal guardado en ${EQ} y mandado a la PC.` : `☆ Canal guardado en ${EQ}.<br><small>${VLC_OK ? 'Para que llegue a la PC, pon la clave en 🔄 Pasar.' : 'Para verlo en todos tus equipos, agrégalo desde el celular.'}</small>`, '', 3500);
  } else {
    MYT = MYT.filter(x => x.id !== c.id);
    if (T.cur && T.cur.id === c.id) tvStop();
    toast(`Canal quitado de ${EQ}.`, '', 2200);
  }
  LS.set('myT', MYT);
  loadTv(true).then(() => { renderTv(); renderSync(); renderFind(); if (T.cur) $('#tvSave').hidden = isSavedT(T.cur); });
}
$('#bSave').onclick = () => P.cur && saveRadio(P.cur, true);
$('#bDel').onclick = () => { if (P.cur && confirm(`¿Quitar "${P.cur.short}" de tu lista del celular?`)) saveRadio(P.cur, false); };
$('#tvSave').onclick = () => T.cur && saveTv(T.cur, true);

// ---------- 📤 Mandar a la PC (M.11) ----------
// Cada cosa nueva se guarda como un archivito en la rama "pedidos" de tu página en GitHub (esa rama no se publica).
// La PC la revisa cada 3 minutos y lo agrega a tus listas. La clave se pega una sola vez y queda solo en este celular.
const GH = { key: LS.get('ghKey', ''), out: LS.get('outbox', []), st: LS.get('pcSt', {}), busy: false, err: '' };
const ghRepo = () => { const h = location.hostname.toLowerCase(); return /^[\w-]+\.github\.io$/.test(h) ? { o: h.split('.')[0], r: h } : LS.get('ghRepo', null); };
const pcKey = (kind, it) => kind[0] + ':' + (kind === 'radio' ? it.uuid || it.url : kind === 'tv' ? it.url : it.id + '|' + (it.cats || []).join(','));
const pcStat = (kind, it) => GH.st[pcKey(kind, it)] || '';
async function gh(method, path, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch('https://api.github.com' + path, { method, signal: ctl.signal, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + GH.key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch { }
    return { s: r.status, j };
  } catch { return { s: 0, j: null }; } finally { clearTimeout(t); }
}
const ghErr = s => s === 0 ? 'Sin internet: se manda solo después.' : s === 401 ? 'La clave ya no sirve (venció o se borró). Crea una nueva.'
  : s === 403 || s === 404 ? 'La clave no tiene permiso. Revisa que elegiste tu página y "Contents: Read and write".' : `GitHub respondió con un error (${s}). Se intenta de nuevo después.`;
async function ghBranch(R) {          // crea la rama "pedidos" la primera vez
  const base = `/repos/${R.o}/${R.r}`;
  let x = await gh('GET', base + '/git/ref/heads/pedidos');
  if (x.s === 200) return 200;
  if (x.s !== 404) return x.s;
  const repo = await gh('GET', base); if (repo.s !== 200) return repo.s;
  const head = await gh('GET', `${base}/git/ref/heads/${repo.j.default_branch || 'main'}`); if (head.s !== 200) return head.s;
  x = await gh('POST', base + '/git/refs', { ref: 'refs/heads/pedidos', sha: head.j.object.sha });
  return x.s === 201 || x.s === 422 ? 200 : x.s;      // 422 = ya existía
}
const b64 = s => { const b = new TextEncoder().encode(s); let t = ''; for (const c of b) t += String.fromCharCode(c); return btoa(t); };
function pcSend(kind, item) {
  const k = pcKey(kind, item);
  if (GH.st[k] === 'ok') return;
  if (!GH.out.some(x => x.k === k)) GH.out.push({ k, kind, item, at: Date.now() });
  GH.st[k] = 'wait'; LS.set('outbox', GH.out); LS.set('pcSt', GH.st);
  pcFlush();
}
async function pcFlush() {
  const R = ghRepo();
  if (GH.busy || !GH.key || !R || !GH.out.length) { renderPc(); return; }
  GH.busy = true; GH.err = ''; renderPc();
  let made = false;
  while (GH.out.length) {
    const x = GH.out[0], name = `${x.at}-${Math.random().toString(36).slice(2, 8)}.json`;
    const body = { message: `Desde el celular: ${x.kind} ${String(x.item.name || x.item.title || '').slice(0, 60)}`, branch: 'pedidos',
      content: b64(JSON.stringify({ v: 1, kind: x.kind, at: x.at, item: x.item })) };
    let r = await gh('PUT', `/repos/${R.o}/${R.r}/contents/pedidos/${name}`, body);
    if ((r.s === 404 || r.s === 422) && !made) { made = true; const b = await ghBranch(R); if (b === 200) continue; r = { s: b }; }
    if (r.s !== 201 && r.s !== 200) { GH.err = ghErr(r.s); break; }
    GH.out.shift(); GH.st[x.k] = 'ok';
    LS.set('outbox', GH.out); LS.set('pcSt', GH.st); LS.set('pcLast', Date.now());
  }
  GH.busy = false;
  renderPc(); renderFind(); renderYt();
}
addEventListener('online', pcFlush);
function renderPc() {
  const c = $('#pcCard'); if (!c) return;
  const R = ghRepo(), n = GH.out.length;
  if (!R) { c.innerHTML = '<small>Esto funciona en la app instalada desde tu página (…github.io).</small>'; return; }
  if (!GH.key) {
    c.innerHTML = `<b>Clave para mandar</b><br><small>Se guarda solo en este celular.</small>
      <input type="password" id="pcKeyIn" class="fin" placeholder="Pega aquí la clave (github_pat_…)" autocomplete="off" style="margin-top:8px">
      <div class="pcrow"><button class="pill" id="pcHow">🔑 ¿Cómo la creo?</button><button class="pill go" id="pcSave">Guardar clave</button></div>
      ${n ? `<br><small>📦 ${n} esperando para mandarse.</small>` : ''}`;
    $('#pcHow').onclick = () => { $('#howRepo').textContent = R.r; $('#howDlg').hidden = false; };
    $('#pcSave').onclick = pcSaveKey;
    return;
  }
  const last = LS.get('pcLast', 0);
  c.innerHTML = (GH.busy ? '<span class="warn">⏳ Mandando a la PC…</span>' : GH.err ? `<span class="warn">⚠ ${esc(GH.err)}</span>` : '<span class="ok">✓ Clave lista</span>')
    + `<br><small>${n ? `📦 ${n} esperando para mandarse.` : 'Todo lo que guardaste ya se mandó.'}${last ? '<br>Último envío: ' + esc(fmtAt(last)) : ''}</small>`
    + `<div class="pcrow">${n ? '<button class="pill go" id="pcRetry">📤 Mandar ahora</button>' : ''}<button class="pill" id="pcForget">Quitar clave</button></div>`;
  if (n) $('#pcRetry').onclick = pcFlush;
  $('#pcForget').onclick = () => { if (confirm('¿Quitar la clave de este celular? Lo nuevo ya no llegará solo a la PC.')) { GH.key = ''; LS.set('ghKey', ''); GH.err = ''; renderPc(); } };
}
async function pcSaveKey() {
  const v = $('#pcKeyIn').value.trim(), R = ghRepo();
  if (!/^(github_pat_[A-Za-z0-9_]{40,120}|ghp_[A-Za-z0-9]{30,60})$/.test(v)) { toast('Eso no parece una clave de GitHub. Debe empezar con <b>github_pat_</b>.', 'bad', 4500); return; }
  const b = $('#pcSave'); b.disabled = true; b.textContent = 'Probando…';
  const old = GH.key; GH.key = v;
  const s = await ghBranch(R);
  b.disabled = false; b.textContent = 'Guardar clave';
  if (s !== 200) { GH.key = old; toast('⚠ ' + esc(ghErr(s)), 'bad', 6000); return; }
  LS.set('ghKey', v); toast('✅ Clave guardada. Lo que agregues llegará solo a la PC.', '', 3500);
  renderPc(); pcFlush();
}
$('#howOk').onclick = () => { $('#howDlg').hidden = true; };
$('#howDlg').addEventListener('click', e => { if (e.target.id === 'howDlg') $('#howDlg').hidden = true; });

// ➕ Agregar video de YouTube (pegando el enlace, o con "Compartir → DJ Lewis" desde la app de YouTube)
const ytIdOf = s => { const m = String(s || '').match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/) || String(s || '').trim().match(/^([\w-]{11})$/); return m ? m[1] : ''; };
const YA = { id: '', title: '', artist: '', cat: '', seq: 0 };
async function ytInfo(id) {
  const u = encodeURIComponent('https://www.youtube.com/watch?v=' + id);
  for (const src of ['https://www.youtube.com/oembed?format=json&url=' + u, 'https://noembed.com/embed?url=' + u]) {
    try { const r = await fetch(src); if (r.ok) { const j = await r.json(); if (j && j.title) return { title: j.title, artist: j.author_name || '' }; } } catch { }
  }
  return null;
}
function yaOpen(text) {
  YA.id = ''; YA.title = ''; YA.artist = ''; YA.cat = Y.tab !== 'rec' && Y.tab !== 'top' ? Y.tab : '';
  $('#yaUrl').value = text || ''; $('#yaInfo').innerHTML = '';
  yaCats(); $('#yaDlg').hidden = false;
  if (text) yaCheck(); else setTimeout(() => $('#yaUrl').focus(), 50);
}
function yaCats() {
  $('#yaCats').innerHTML = [['', 'Ninguna'], ...YTD.cats.map(c => [c.id, c.name])].map(([k, t]) => `<button type="button" data-ya="${esc(k)}" class="${YA.cat === k ? 'on' : ''}">${esc(t)}</button>`).join('');
}
async function yaCheck() {
  const id = ytIdOf($('#yaUrl').value), seq = ++YA.seq;
  YA.id = id; YA.title = '';
  if (!id) { $('#yaInfo').innerHTML = $('#yaUrl').value.trim() ? '<span class="mutl">⚠ No reconozco ese enlace de YouTube.</span>' : ''; return; }
  $('#yaInfo').innerHTML = `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span class="mutl">Buscando el nombre…</span>`;
  const inf = await ytInfo(id); if (seq !== YA.seq) return;
  YA.title = inf ? inf.title : ''; YA.artist = inf ? inf.artist : '';
  $('#yaInfo').innerHTML = `<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt=""><span><b>${esc(YA.title || 'Video de YouTube')}</b><br><span class="mutl">${esc(YA.artist)}</span></span>`;
}
$('#ytAdd').onclick = () => yaOpen('');
$('#yaUrl').addEventListener('input', () => { clearTimeout(YA.t); YA.t = setTimeout(yaCheck, 300); });
$('#yaCats').addEventListener('click', e => { const b = e.target.closest('[data-ya]'); if (b) { YA.cat = b.dataset.ya; yaCats(); } });
$('#yaNo').onclick = () => { $('#yaDlg').hidden = true; };
$('#yaGo').onclick = async () => {
  if (!YA.id) { toast('Pega primero un enlace de YouTube.', 'bad'); return; }
  if (!YA.title) { const inf = await ytInfo(YA.id); if (inf) { YA.title = inf.title; YA.artist = inf.artist; } }
  const v = { id: YA.id, title: YA.title || 'Video de YouTube', artist: YA.artist, cats: YA.cat ? [YA.cat] : [] };
  const had = YTD.videos.find(x => x.id === v.id);
  if (had && !had.mine && (!YA.cat || (had.cats || []).includes(YA.cat))) { $('#yaDlg').hidden = true; toast('Ese video ya está en tu lista.', '', 2500); return; }
  MYV = MYV.filter(x => x.id !== v.id); MYV.unshift({ ...v, at: Date.now() }); LS.set('myV', MYV);
  pcSend('yt', v);
  $('#yaDlg').hidden = true;
  await loadYt(true); renderYt(); setCount();
  toast(GH.key ? '➕ Video agregado y mandado a la PC.' : '➕ Video agregado en el celular.<br><small>Para que llegue a la PC, pon la clave en 🔄 Pasar.</small>', '', 3500);
};

// ➕ Agregar canal (22/12): por nombre (va a 🔍 Buscar) o pegando un enlace. Se prueba y se ve antes de guardarlo.
const TA = { url: '', alt: '', seq: 0, hls: null, t: 0 };
const urlId = u => { let h = 0; for (const ch of u) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 'mt_' + h.toString(36); };
function taClean() {                        // apaga la prueba anterior
  TA.seq++; clearTimeout(TA.t); TA.url = ''; TA.alt = '';
  if (TA.hls) { TA.hls.destroy(); TA.hls = null; }
  $('#taView').innerHTML = ''; $('#taView').hidden = true; $('#taMsg').hidden = true; $('#taSaveBox').hidden = true;
  $('#taYes').textContent = '☆ Guardar canal'; $('#taBad').hidden = true; $('#taDlg .ta').classList.remove('tested');
}
function taOpen(url) {
  taClean(); $('#taUrl').value = url || ''; $('#taName').value = ''; $('#taDlg').hidden = false;
  if (url) taTest(); else setTimeout(() => $('#taUrl').focus(), 50);
}
function taClose() { taClean(); $('#taDlg').hidden = true; }
const taMsg = (cls, html) => { const m = $('#taMsg'); m.className = 'tamsg ' + cls; m.innerHTML = html; m.hidden = false; $('#taDlg .ta').classList.add('tested'); };
function taOffer(url, name) {               // ya se puede guardar
  TA.url = url; $('#taSaveBox').hidden = false;
  if (name && !$('#taName').value) $('#taName').value = name.slice(0, 60);
  $('#taSaveBox').scrollIntoView({ block: 'nearest' });
}
function taFrame(src, box) {
  const f = document.createElement('iframe');
  f.title = 'Prueba del canal'; f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin'; if (box) f.sandbox = FR_BOX;
  f.src = src; $('#taView').innerHTML = ''; $('#taView').append(f); $('#taView').hidden = false;
}
function taAsk(url, alt, name, extra) {     // la app no puede saber si un marco se ve: se le pregunta a la persona
  const L = linkOf(url); taFrame(L.emb, L.box);
  taMsg('ask', `<b>¿Ves el canal en la prueba?</b><br>Espera unos segundos. Si aparece ▶, tócalo. Si queda en negro, toca <b>No se ve</b>.${extra ? '<br>' + extra : ''}`);
  taOffer(url, name); TA.alt = alt; $('#taYes').textContent = '✓ Sí, guardar'; $('#taBad').hidden = false;
}
// ¿qué hay en ese enlace? 'hls' = lista de video · 'web' = página · '' = no responde o no deja mirar
async function taPeek(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store', credentials: 'omit' });
    if (!r.ok) return '';
    const rd = r.body.getReader(), x = await rd.read(); rd.cancel().catch(() => { });
    const s = new TextDecoder().decode((x.value || new Uint8Array()).slice(0, 400));
    return s.includes('#EXTM3U') ? 'hls' : 'web';
  } catch { return ''; } finally { clearTimeout(t); }
}
function taVideo(url, seq) {                // reproduce la lista de video; responde true si llega a verse
  return new Promise(ok => {
    const v = document.createElement('video'); v.controls = true; v.playsInline = true; v.autoplay = true;
    $('#taView').innerHTML = ''; $('#taView').append(v); $('#taView').hidden = false;
    const end = x => { clearTimeout(TA.t); ok(x && seq === TA.seq); };
    TA.t = setTimeout(() => end(v.readyState >= 2), 20000);
    v.addEventListener('loadeddata', () => end(true)); v.addEventListener('error', () => { if (v.getAttribute('src')) end(false); });
    const go = () => v.play().catch(() => { });
    if (!(window.MediaSource || window.ManagedMediaSource)) { v.src = url; go(); return; }
    loadHls().then(H => {
      if (seq !== TA.seq) return ok(false);
      if (!H || !H.isSupported()) { v.src = url; go(); return; }
      TA.hls = new H({ maxBufferLength: 10 });
      TA.hls.on(H.Events.ERROR, (e, d) => { if (d && d.fatal) end(false); });
      TA.hls.loadSource(url); TA.hls.attachMedia(v); go();
    });
  });
}
async function taTest() {
  let u = $('#taUrl').value.trim(); taClean(); const seq = TA.seq;
  if (/^UC[\w-]{22}$/.test(u)) u = 'https://www.youtube.com/channel/' + u;
  if (!/^https?:\/\//i.test(u) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u)) u = 'https://' + u;
  let U = null; try { U = new URL(u); } catch { }
  if (!U || !/^https?:$/.test(U.protocol) || /\s/.test(u)) { taMsg('bad', '<b>Eso no parece un enlace.</b><br>Debe empezar con https:// o http://'); return; }
  if (u.length > 580) { taMsg('bad', '<b>Ese enlace es demasiado largo.</b>'); return; }
  quiet();                                  // que no suene otra cosa durante la prueba
  if (/(^|\.)(youtube\.com|youtu\.be)$/i.test(U.hostname)) {
    const ch = u.match(/\/channel\/(UC[\w-]{22})/), id = ytIdOf(u);
    if (ch) { const base = 'https://www.youtube.com/channel/' + ch[1]; taAsk(base, base + '#dj=lista', '', ''); return; }
    if (id) {
      const inf = await ytInfo(id); if (seq !== TA.seq) return;
      taAsk('https://www.youtube.com/watch?v=' + id, '', inf ? inf.artist : '', '<small>⚠ Este enlace es de una sola transmisión: dejará de servir cuando termine. Para que dure, pega el <b>ID del canal</b>.</small>'); return;
    }
    taMsg('ask', '<b>De YouTube necesito el ID del canal.</b><br>En la PC, abre el canal en YouTube, toca <b>…más</b> junto a su descripción, luego <b>Compartir canal → Copiar ID del canal</b>, y pégalo aquí (empieza con UC).'); return;
  }
  u = u.replace(/#.*$/, '');
  const m3u = /\.m3u8?(\?|$)/i.test(u), saved = CHANNELS.find(c => c.url === u || c.url.replace(/#dj=\w+$/, '') === u);
  if (saved) { taMsg('ask', `Ese enlace ya está en tu lista: <b>${esc(tvShort(saved.name))}</b>.`); return; }
  taMsg('wait', 'Probando el enlace…');
  const sec = u.replace(/^http:/i, 'https:'), what = await taPeek(sec); if (seq !== TA.seq) return;     // si es http, primero intenta su versión segura
  if (what === 'hls') {
    const ok = await taVideo(sec, seq); if (seq !== TA.seq) return;
    if (ok) { taMsg('ok', '<b>✓ Se ve aquí</b>, dentro de DJ Lewis.'); taOffer(sec); return; }
    $('#taView').innerHTML = ''; $('#taView').hidden = true;
    if (/^https:/i.test(u)) { taMsg('bad', '<b>No funciona.</b><br>El enlace responde, pero el video no carga.'); return; }
  }
  if (/^http:/i.test(u)) {
    if (m3u || /:\d+\//.test(u)) taMsg('vlc', '<b>Solo con VLC.</b><br>Empieza con http y el navegador lo bloquea. Se puede guardar para el celular y el programa de tu PC. <small>No pude comprobar si está transmitiendo.</small>');
    else { taMsg('vlc', '<b>Es una página sin https.</b><br>No se puede ver aquí dentro: se guarda como <b>Web oficial ↗</b> y se abre en otra pestaña.'); u += '#dj=web'; }
    taOffer(u); return;
  }
  if (m3u) { taMsg('bad', '<b>No funciona.</b><br>No responde, o el canal no permite verlo desde otras páginas.'); return; }
  taAsk(u + '#dj=emb', u + '#dj=web', '', '');
}
$('#taGo').onclick = taTest;
$('#taUrl').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); taTest(); } });
$('#taNo').onclick = taClose;
$('#taFind').onclick = () => { taClose(); goFind('tv'); };
$('#taBad').onclick = () => {               // "No se ve": prueba la otra forma, si la hay
  const alt = TA.alt, name = $('#taName').value;
  if (/#dj=lista$/.test(alt)) { taClean(); taAsk(alt, '', name, '<small>Probando con su lista "En vivo".</small>'); return; }
  taClean();
  if (alt) { taMsg('vlc', '<b>Esa página no se deja ver aquí dentro.</b><br>Se puede guardar como <b>Web oficial ↗</b>: se abre en otra pestaña.'); taOffer(alt, name); }
  else taMsg('bad', '<b>No se puede agregar.</b><br>Puede que el canal no esté transmitiendo ahora. Prueba más tarde.');
};
$('#taYes').onclick = () => {
  const name = $('#taName').value.trim(), url = TA.url; if (!url) return;
  if (!name) { $('#taName').focus(); toast('Escribe el nombre del canal.', 'bad', 2500); return; }
  const c = { id: urlId(url), name, url, logo: '', q: 0, cat: 'Agregado' };
  taClose();
  if (isSavedT(c)) { toast('Ese canal ya está en tu lista.', '', 2500); return; }
  saveTv(c, true); document.querySelector('.tabs [data-p=pgTv]').click();
};
const F = { kind: 'radio', scope: LS.get('fScope', 'PE'), cat: '', res: [], seq: 0, q: '' };
const RD_GEN = ['Cumbia', 'Salsa', 'Rock', 'Baladas', 'Huayno', 'Romántica', 'Noticias', 'Reggaetón'];
const TV_CATS = [['', 'Todos'], ['News', 'Noticias'], ['Music', 'Música'], ['Kids', 'Infantil'], ['Sports', 'Deportes'], ['Entertainment', 'Entretenimiento'], ['Religious', 'Religión'], ['General', 'General']];
const TV_CAT_ES = { General: 'General', News: 'Noticias', Music: 'Música', Culture: 'Cultura', Family: 'Familia', Kids: 'Infantil', Animation: 'Infantil', Religious: 'Religión',
  Entertainment: 'Entretenimiento', Sports: 'Deportes', Legislative: 'Congreso', Education: 'Educación', Documentary: 'Documentales', Movies: 'Películas', Series: 'Series',
  Lifestyle: 'Estilo de vida', Cooking: 'Cocina', Comedy: 'Comedia', Outdoor: 'Aire libre', Undefined: 'Otros' };
const TV_HIDE = /\b(disney|espn|dsports|directv|hbo|discovery|cartoon|cinecanal|a&e|axn|comedy central|fox|warner|tnt|universal|sony|star channel|star\+|nick|nickelodeon|national geographic|nat ?geo|history|paramount|amc|film ?& ?arts|tcm|studio universal|golden|telemundo|win sports|movistar|liga ?1|lifetime|mtv|vh1|cnn|tlc|animal planet|investigation discovery|food network|hgtv|bbc|cinemax|tooncast|boomerang|baby ?tv|dreamworks|sundance|tbs|trutv|e! |el gourmet|europa europa|sportv|tyc|gol tv|claro sports|isat|space|xxx|adult|playboy|venus|hustler)\b/i;

function renderChips() {
  const ch = $('#fChips');
  if (F.kind === 'radio') ch.innerHTML = `<button type="button" data-sc="PE" class="${F.scope === 'PE' ? 'on' : ''}">🇵🇪 Perú</button><button type="button" data-sc="" class="${F.scope ? '' : 'on'}">🌎 Todo el mundo</button>`
    + RD_GEN.map(g => `<button type="button" data-g="${esc(g)}">${esc(g)}</button>`).join('');
  else ch.innerHTML = TV_CATS.map(([k, t]) => `<button type="button" data-cat="${k}" class="${F.cat === k ? 'on' : ''}">${t}</button>`).join('');
  $('#fq').placeholder = F.kind === 'radio' ? 'Nombre o género (cumbia, salsa…)' : 'Nombre del canal';
}
$('#fChips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sc !== undefined) { F.scope = b.dataset.sc; LS.set('fScope', F.scope); renderChips(); find(); }
  else if (b.dataset.g) { $('#fq').value = b.dataset.g; find(); }
  else if (b.dataset.cat !== undefined) { F.cat = b.dataset.cat; renderChips(); find(); }
});
$('#fKind').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.dataset.k === F.kind) return;
  F.kind = b.dataset.k;
  $('#fKind').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  $('#fq').value = ''; renderChips(); find();
});
// ➕ Agregar radio / canal: lleva directo a 🔍 Buscar con lo que corresponde ya elegido
function goFind(kind) {
  if (F.kind !== kind) {
    F.kind = kind; $('#fq').value = '';
    $('#fKind').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.k === kind));
    if (F.started) { renderChips(); find(); }
  }
  document.querySelector('.tabs [data-p=pgSearch]').click();
  toast(kind === 'radio' ? 'Busca la radio y toca ☆ para guardarla.' : 'Busca el canal y toca ☆ para guardarlo.', '', 3000);
}
$('#rAdd').onclick = () => goFind('radio');
$('#tAdd').onclick = () => taOpen('');
$('#fForm').addEventListener('submit', e => { e.preventDefault(); $('#fq').blur(); find(); });
let fT = 0;
$('#fq').addEventListener('input', () => { if (F.kind === 'tv') { clearTimeout(fT); fT = setTimeout(find, 250); } });   // la TV filtra al escribir

async function rbGet(path) {
  for (const h of RB) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(h + path, { signal: ctl.signal }); clearTimeout(t);
      if (r.ok) return await r.json();
    } catch { }
  }
  throw new Error('rb');
}
async function findRadios(q) {
  const base = 'hidebroken=true&order=clickcount&reverse=true&limit=60' + (F.scope ? '&countrycode=' + F.scope : '');
  const enc = encodeURIComponent;
  const reqs = [rbGet(`/json/stations/search?${base}${q ? '&name=' + enc(q) : ''}`)];
  if (q) reqs.push(rbGet(`/json/stations/search?${base}&tag=${enc(norm(q))}`).catch(() => []));
  const all = (await Promise.all(reqs)).flat(), seen = new Set(), out = [];
  for (const s of all.sort((a, b) => (b.clickcount || 0) - (a.clickcount || 0))) {
    const url = s.url_resolved || s.url || '';
    if (!s.stationuuid || seen.has(s.stationuuid) || !/^https:/i.test(url)) continue;   // las "http" no suenan en la app publicada
    seen.add(s.stationuuid);
    out.push({ id: 'm_' + s.stationuuid, uuid: s.stationuuid, name: (s.name || '').trim(), url, fav: s.favicon || '', cc: s.countrycode || '',
      state: s.state || '', country: s.country || '', tags: s.tags || '', kbps: s.bitrate || 0, hls: !!s.hls || /\.m3u8(\?|$)/i.test(url) });
    if (out.length >= 50) break;
  }
  return out;
}
// (22/12) Lista pública Famelack (github.com/famelack/famelack-data, licencia MIT): canales con enlace seguro, que se ven sin VLC
async function famList() {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch('https://raw.githubusercontent.com/famelack/famelack-data/main/tv/countries/pe.json', { cache: 'no-cache', signal: ctl.signal });
    const j = r.ok ? await r.json() : null;
    return Array.isArray(j) ? j : null;
  } catch { return null; } finally { clearTimeout(t); }
}
const tvId = url => { let h = 0; for (const ch of url) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 'mt_' + h.toString(36); };
const tvKey = n => norm(tvShort(n)).replace(/[^a-z0-9+]/g, '');
// une las dos listas: no repite enlaces, y si un canal solo estaba con "http" (VLC) se queda el enlace seguro
function tvJoin(list, fam) {
  const urls = new Set(list.map(c => c.url)), by = new Map(), plus = [], safe = new Set();
  for (const c of list) { const k = tvKey(c.name); if (!by.has(k)) by.set(k, c); }
  for (const f of fam) {
    const name = String(f && f.name || '').trim(), S = (f && f.sources && f.sources.streams) || [];
    const url = Array.isArray(S) ? S.find(u => /^https:\/\//i.test(u)) : '';
    if (!name || !url || TV_HIDE.test(name)) continue;
    const k = tvKey(name), b = by.get(k); safe.add(k);
    if (S.some(u => urls.has(u))) continue;
    urls.add(url);
    plus.push({ id: tvId(url), name: b && /^https:/i.test(b.url) ? name + ' (opción 2)' : name, url, logo: b ? b.logo : '', q: 0, grp: b ? b.grp : 'Undefined', cat: b ? b.cat : 'Otros', off: false });
  }
  return [...list.filter(c => /^https:/i.test(c.url) || !safe.has(tvKey(c.name))), ...plus];
}
async function iptvList() {
  const c = LS.get('iptv2', null);
  if (c && Date.now() - c.at < 12 * 3600e3 && c.list && c.list.length) return c.list;
  const [r, fam] = await Promise.all([fetch('https://iptv-org.github.io/iptv/countries/pe.m3u', { cache: 'no-cache' }).catch(() => null), famList()]);
  if (!(r && r.ok) && !fam) throw new Error('iptv');
  const lines = (r && r.ok ? await r.text() : '').split(/\r?\n/), list = [], seen = new Set();
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i]; if (!L.startsWith('#EXTINF')) continue;
    let url = ''; for (let k = i + 1; k < Math.min(i + 4, lines.length); k++) { const u = lines[k].trim(); if (u && !u.startsWith('#')) { url = u; break; } }
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    const at = {}; L.replace(/([\w-]+)="([^"]*)"/g, (m, k, v) => { at[k] = v; });
    const full = L.slice(L.search(/,(?=[^"]*$)/) + 1).trim();
    const name = full.replace(/\s*\(\d{3,4}[pi]\)/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
    const grp = (at['group-title'] || '').split(';')[0].trim();
    if (!name || TV_HIDE.test(name) || /xxx/i.test(at['group-title'] || '')) continue;
    const qm = full.match(/\((\d{3,4})[pi]\)/);
    seen.add(url);
    list.push({ id: tvId(url), name, url, logo: /^https:/i.test(at['tvg-logo'] || '') ? at['tvg-logo'] : '', q: qm ? +qm[1] : 0,
      grp: at['group-title'] || '', cat: TV_CAT_ES[grp] || grp || 'Otros', off: /not 24\/7/i.test(full) });
  }
  const out = tvJoin(list, fam || []);
  if (r && r.ok && fam) { LS.set('iptv2', { at: Date.now(), list: out }); try { localStorage.removeItem('djm.iptv'); } catch { } }   // solo se guarda si respondieron las dos
  return out;
}
async function find() {
  const q = $('#fq').value.trim();
  if (F.kind === 'tv' && /^https?:\/\/\S+$/i.test(q)) { $('#fq').value = ''; taOpen(q); return; }     // pegaron un enlace en el buscador de canales
  const seq = ++F.seq;
  F.q = q;
  $('#fInfo').textContent = 'Buscando…'; $('#fList').innerHTML = '';
  try {
    let res;
    if (F.kind === 'radio') res = await findRadios(q);
    else {
      const nq = norm(q);
      res = (await iptvList()).filter(c => (!nq || norm(c.name).includes(nq)) && (!F.cat || c.grp.split(';').includes(F.cat)));
      res.sort((a, b) => (inApp(b) - inApp(a)) || a.name.localeCompare(b.name));   // los que se ven aquí, primero
      res = res.slice(0, 300);
    }
    if (seq !== F.seq) return;
    F.res = res;
  } catch {
    if (seq !== F.seq) return;
    F.res = [];
    $('#fInfo').textContent = '⚠ No se pudo buscar. ¿Hay internet?';
    return;
  }
  renderFind();
}
const pcTag = (kind, it) => { const s = pcStat(kind, it); return s === 'ok' ? '<span class="pcst ok">✓ Enviada a la PC</span> · ' : s === 'wait' ? '<span class="pcst wait">⏳ Por mandar a la PC</span> · ' : ''; };
function renderFind() {
  if (!F.res) return;
  const n = F.res.length, radio = F.kind === 'radio';
  $('#fInfo').textContent = !n ? (radio ? 'No se encontraron radios. Prueba otra palabra o "🌎 Todo el mundo".' : 'No se encontraron canales.')
    : radio ? (F.q ? `${n} radio${n > 1 ? 's' : ''} encontrada${n > 1 ? 's' : ''}` : `Las radios más escuchadas${F.scope === 'PE' ? ' de Perú' : ''}`)
    : `${n} canal${n > 1 ? 'es' : ''} de Perú`;
  $('#fList').innerHTML = F.res.map((r, i) => {
    if (radio) {
      const playing = P.cur && (P.cur.uuid === r.uuid) && (P.state === 'live' || P.state === 'wait'), sv = isSavedR(r);
      const sub = [r.state || r.country, r.kbps ? r.kbps + ' kbps' : '', rdFreq(r)].filter(Boolean).join(' · ');
      return `<div class="res">${artHtml({ ...r, short: rdShort(r.name) })}<span class="ct"><b>${esc(r.name)}</b><small>${pcTag('radio', { uuid: r.uuid, url: r.url })}${esc(sub)}</small></span>
        <button class="rb${playing ? ' pl' : ''}" data-fi="${i}" data-fa="play" aria-label="Escuchar">${playing ? '⏸' : '▶'}</button>
        <button class="rb${sv ? ' sv' : ''}" data-fi="${i}" data-fa="save" aria-label="${sv ? 'Guardada' : 'Guardar'}">${sv ? '✓' : '☆'}</button></div>`;
    }
    const sv = isSavedT(r);
    const sub = [r.cat, r.q ? (r.q >= 720 ? 'HD' : 'SD') : '', r.off ? 'no siempre al aire' : ''].filter(Boolean).join(' · ');
    const art = `<span class="art" style="--h:${hue(r.name)}">${esc(initials(r.name))}${r.logo ? `<img src="${esc(r.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
    return `<div class="res tv">${art}<span class="ct"><b>${esc(r.name)}</b><small>${pcTag('tv', r)}${esc(sub)}</small></span>${tvTag(r)}
      <button class="rb" data-fi="${i}" data-fa="play" aria-label="Ver">▶</button>
      <button class="rb${sv ? ' sv' : ''}" data-fi="${i}" data-fa="save" aria-label="${sv ? 'Guardado' : 'Guardar'}">${sv ? '✓' : '☆'}</button></div>`;
  }).join('');
}
$('#fList').addEventListener('click', e => {
  const b = e.target.closest('[data-fa]'); if (!b) return;
  const r = F.res[+b.dataset.fi]; if (!r) return;
  if (F.kind === 'radio') {
    const mineOrPc = RADIOS.find(x => x.id === r.id || (r.uuid && x.uuid === r.uuid));
    if (b.dataset.fa === 'play') {
      if (P.cur && P.cur.uuid === r.uuid && (P.state === 'live' || P.state === 'wait')) toggle();
      else play(mineOrPc || prepR(r));
      renderFind();
    } else {
      if (!isSavedR(r)) saveRadio(r, true);
      else if (mineOrPc && mineOrPc.mine) { if (confirm(`¿Quitar "${r.name}" de tu lista del celular?`)) saveRadio(mineOrPc, false); }
      else toast('Esta radio ya está en tu lista de la PC.', '', 2500);
    }
  } else {
    const have = CHANNELS.find(x => x.url === r.url);
    if (b.dataset.fa === 'play') {
      const c = have || r;
      if (inApp(c)) { document.querySelector('.tabs [data-p=pgTv]').click(); tvPlay(c); } else openTv(c);
    } else {
      if (!have) saveTv(r, true);
      else if (have.mine) { if (confirm(`¿Quitar "${r.name}" de tu lista del celular?`)) saveTv(have, false); }
      else toast('Este canal ya está en tu lista de la PC.', '', 2500);
    }
  }
});
au.addEventListener('playing', () => { if (F.kind === 'radio' && F.res.length) renderFind(); });
au.addEventListener('pause', () => { if (F.kind === 'radio' && F.res.length) renderFind(); });

// ---------- 🎵 Mi música (M.10): canciones guardadas en el celular ----------
// El navegador no deja leer carpetas solo: la persona elige la carpeta (o las canciones) y se reproducen desde el celular, sin subir nada.
const mu = $('#mu');
// (22/12) En PC y TV el reproductor va a la izquierda y las canciones a la derecha. En el celular se abre en grande, como siempre
const MU_WIDE = matchMedia('(min-width: 900px) and (min-height: 500px)');
const MU_IC = {
  dir: '<path d="M3 6h6l2 2h10v11H3z"/>', song: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  all: '<path d="M4 7h16M4 12h16M4 17h10"/>', fila: '<path d="M4 6h11M4 11h11M4 16h6M15 14v6l5-3z"/>', top: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
  rec: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', rnd: '<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  prev: '<path d="M19 5v14L8 12zM5 5v14"/>', next: '<path d="M5 5v14l11-7zM19 5v14"/>', play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M9 5v14M15 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>'
};
const muIc = k => `<svg class="ln li" viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor">${MU_IC[k]}</g></svg>`;
const muSet = (el, k) => { if (el.dataset.ic !== k) { el.dataset.ic = k; el.innerHTML = muIc(k); } };
const MU_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|wma|amr)$/i;
const M = { songs: [], cur: null, active: false, tab: 'all', rnd: LS.get('muRnd', false), url: '', q: '', queue: [], hist: [], errs: 0, seekTo: 0, saveT: 0, fila: [], lim: 200, loadT: 0 };
const MU_PAGE = 200;     // con muchas canciones se muestran de a 200 (la pantalla aparece rápido)
const MST = LS.get('muSt', {});            // nombre del archivo → [veces, última vez]
const fmtT = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function muParse(f) {
  const base = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\d{1,3}\s*[-.)]\s*/, '').replace(/\s+/g, ' ').trim() || f.name;
  const parts = (f.webkitRelativePath || '').split('/'), folder = parts.length > 1 ? parts[parts.length - 2] : '';
  const m = base.split(/\s+[-–]\s+/);
  return m.length > 1 ? { title: m.slice(1).join(' - '), artist: m[0], folder } : { title: base, artist: '', folder };
}
function muLoading(on) {
  clearTimeout(M.loadT);
  $('#muLoad').hidden = !on;
  if (on) M.loadT = setTimeout(() => muLoading(false), 90000);     // por si el celular no avisa que cancelaste
}
$('#muLoadNo').onclick = () => muLoading(false);
function muAdd(files, replace) {
  muLoading(false);
  const L = [...files].filter(f => MU_EXT.test(f.name) || /^audio\//.test(f.type));
  if (!L.length) { toast('No encontré canciones en lo que elegiste.', 'bad'); return; }
  if (replace) { M.songs = M.songs.filter(s => M.cur && s === M.cur); M.fila = []; }     // la que suena sigue sonando
  const seen = new Set(M.songs.map(s => s.key));
  let n = 0;
  for (const f of L) {
    const key = f.name + '|' + f.size; if (seen.has(key)) continue;
    seen.add(key); M.songs.push({ key, name: f.name, file: f, ...muParse(f) }); n++;
  }
  M.songs.sort((a, b) => (a.artist + a.title).localeCompare(b.artist + b.title, 'es'));
  if (M.tab.startsWith('f:') && !M.songs.some(s => 'f:' + s.folder === M.tab) || M.tab === 'fila') M.tab = 'all';
  M.lim = MU_PAGE;
  toast(`🎵 ${n === 1 ? '1 canción lista' : n + ' canciones listas'}.`, '', 2500);
  muResumeOffer(); renderMu(); setCount();
}
$('#muDir').onclick = () => { muLoading(true); $('#muInDir').click(); };
$('#muFiles').onclick = () => { muLoading(true); $('#muInFiles').click(); };
for (const [id, rep] of [['#muInDir', true], ['#muInFiles', false]]) {
  $(id).addEventListener('change', e => { if (e.target.files.length) setTimeout(() => { muAdd(e.target.files, rep); e.target.value = ''; }, 30); else muLoading(false); });
  $(id).addEventListener('cancel', () => muLoading(false));
}

const muSt = (s, i) => (MST[s.name] || [0, 0])[i] || 0;      // 0 = veces, 1 = última vez
function muShown() {
  const q = norm(M.q);
  let L = M.songs.filter(s => !q || norm(s.title + ' ' + s.artist + ' ' + s.folder).includes(q));
  if (M.tab === 'fila') L = M.fila.map(k => M.songs.find(s => s.key === k)).filter(s => s && (!q || L.includes(s)));
  else if (M.tab === 'top') L = L.filter(s => muSt(s, 0)).sort((a, b) => muSt(b, 0) - muSt(a, 0) || muSt(b, 1) - muSt(a, 1));
  else if (M.tab === 'rec') L = L.filter(s => muSt(s, 1)).sort((a, b) => muSt(b, 1) - muSt(a, 1));
  else if (M.tab.startsWith('f:')) L = L.filter(s => 'f:' + s.folder === M.tab);
  return L;
}
const muIni = s => { const w = String(s.artist || s.title || '?').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase(); };
function muFromName() {
  if (M.tab === 'fila') return 'Fila'; if (M.tab === 'top') return 'Más escuchadas'; if (M.tab === 'rec') return 'Recientes';
  if (M.tab.startsWith('f:')) return M.tab.slice(2); return 'Todas';
}
function muFull(on) { M.full = !!on && !!M.cur && !MU_WIDE.matches; document.body.classList.toggle('mufull-on', M.full); muPaint(); }
function renderMu() {
  const has = M.songs.length > 0;
  $('#muSbox').hidden = !has; $('#muEmpty').hidden = has;
  const folders = [...new Set(M.songs.map(s => s.folder).filter(Boolean))];
  M.fila = M.fila.filter(k => M.songs.some(s => s.key === k));
  const nf = M.fila.length, fl = M.tab === 'fila';
  const arts = new Set(M.songs.map(s => s.artist).filter(Boolean)).size;
  $('#muCount').textContent = has ? `${M.songs.length} ${M.songs.length === 1 ? 'canción' : 'canciones'}${arts ? ` · ${arts} ${arts === 1 ? 'artista' : 'artistas'}` : ''}` : '';
  const QK = [['all', 'Todas'], ['fila', `Fila (${nf})`], ['top', 'Más escuchadas'], ['rec', 'Recientes'], ['rnd', 'Aleatorio']];
  $('#muChips').hidden = !has;
  $('#muChips').innerHTML = QK.map(([k, tx]) => `<button type="button" data-mc="${k}" class="mpill${M.tab === k ? ' on' : ''}">${muIc(k)}${esc(tx)}</button>`).join('');
  const all = muShown(), L = all.slice(0, M.lim), playing = M.active && !mu.paused;
  $('#muLh').innerHTML = !has ? '' : `<span>${esc(muFromName().toUpperCase())} · ${all.length}</span>`
    + (fl && nf ? '<button type="button" class="muclr" id="muFilaClr">🗑 Vaciar</button>' : '')
    + (folders.length > 1 ? `<select id="muFolder" aria-label="Elegir carpeta"><option value="">📁 Carpetas</option>${folders.map(x => `<option value="${esc(x)}"${M.tab === 'f:' + x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>` : '');
  $('#muList').innerHTML = L.map((s, i) => {
    const on = M.cur === s, fi = M.fila.indexOf(s.key);
    const right = fl
      ? `${i ? `<span class="fa sm" role="button" aria-label="Subir" data-fup="${esc(s.key)}">▲</span>` : ''}<span class="fa sm" role="button" aria-label="Quitar de la Fila" data-fx="${esc(s.key)}">✕</span>`
      : `<span class="fa${fi >= 0 ? ' in' : ''}" role="button" aria-label="${fi >= 0 ? 'Ya está en la Fila' : 'Agregar a la Fila'}" data-mf="${esc(s.key)}">${fi >= 0 ? fi + 1 + 'º' : muIc('plus')}</span>`;
    const sub = [s.artist, muSt(s, 0) ? `${muSt(s, 0)} ${muSt(s, 0) > 1 ? 'veces' : 'vez'}` : ''].filter(Boolean).join(' · ') || s.folder || 'En tu celular';
    return `<button class="ch mu${on ? ' on' : ''}" data-mk="${esc(s.key)}"><span class="num${fl ? '' : ' nw'}">${!fl && on ? (playing ? '<span class="eq"><i></i><i></i><i></i></span>' : muIc('pause')) : i + 1}</span><span class="art muini" style="--h:${hue(s.artist || s.title)}">${on && playing ? '<span class="eq"><i></i><i></i><i></i></span>' : on ? '⏸' : esc(muIni(s))}</span>
      <span class="ct"><b>${esc(s.title)}</b><small>${esc(sub)}</small></span>${right}</button>`;
  }).join('') + (all.length > L.length ? `<button class="pill wide mumore" id="muMore">Ver más (${all.length - L.length} canciones)</button>` : '')
    || (has ? `<div class="empty">${M.q ? 'Ninguna canción con ese nombre.' : fl ? 'La Fila está vacía. Toca ＋ en una canción para agregarla.' : M.tab === 'top' || M.tab === 'rec' ? 'Todavía no escuchaste canciones aquí.' : 'No hay canciones.'}</div>` : '');
  muUpNext();
}
// ---- Fila (como en la PC): las canciones con ＋ suenan primero, en ese orden; después sigue la lista normal
function muFila(s) {
  const i = M.fila.indexOf(s.key);
  if (i >= 0) { toast(`<b>${esc(s.title)}</b> ya está en la Fila (${i + 1}º).<br><small>Para quitarla, ve a 📋 Fila y toca ✕.</small>`, '', 3000); return; }
  if (!M.cur || !M.active) { M.queue = muShown(); muPlay(s); toast(`▶ Sonando: <b>${esc(s.title)}</b>. Lo que agregues con ＋ sigue después.`, '', 3000); return; }
  M.fila.push(s.key);
  toast(`📋 <b>${esc(s.title)}</b> agregada a la Fila (${M.fila.length}º).`, '', 2200);
  renderMu();
}
function muNextSong() {        // la que sigue: primero la Fila; si no, la lista (o "aleatorio")
  const f = M.fila.map(k => M.songs.find(s => s.key === k)).find(s => s && s !== M.cur);
  if (f) return { s: f, fila: true };
  if (M.rnd) return { rnd: true };
  const Q = (M.queue.length ? M.queue : M.songs).filter(s => M.songs.includes(s));
  if (!Q.length) return null;
  return { s: Q[(Q.indexOf(M.cur) + 1) % Q.length] };
}
function muUpNext() {
  const n = M.cur ? muNextSong() : null, el = $('#muUpNext');
  el.innerHTML = !n ? '' : n.rnd ? '<small>SIGUE</small>Una al azar 🔀' : `<small>SIGUE${n.fila ? ' (DE LA FILA)' : ''}</small>${esc(n.s.title)}${n.s.artist ? ' · ' + esc(n.s.artist) : ''}`;
}
function muTab(k) {
  if (k === 'rnd') {                       // 🔀 Todo aleatorio: suena una al azar y sigue al azar
    if (!M.songs.length) return;
    M.rnd = true; LS.set('muRnd', true); M.tab = 'all'; M.q = ''; $('#muQ').value = ''; M.queue = M.songs.slice(); M.hist = [];
    muPlay(M.songs[Math.floor(Math.random() * M.songs.length)]);
    toast('🔀 Todo aleatorio.', '', 1800); return;
  }
  M.tab = M.tab === k && k !== 'all' ? 'all' : k; M.lim = MU_PAGE; renderMu();
}
for (const id of ['#muChips', '#muLh']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-mc]'); if (b) muTab(b.dataset.mc); });
$('#muLh').addEventListener('click', e => { if (e.target.id === 'muFilaClr' && confirm('¿Vaciar la Fila?')) { M.fila = []; renderMu(); } });
$('#muLh').addEventListener('change', e => { if (e.target.id === 'muFolder') { M.tab = e.target.value ? 'f:' + e.target.value : 'all'; M.lim = MU_PAGE; renderMu(); } });
$('#muQ').addEventListener('input', e => { M.q = e.target.value.trim(); M.lim = MU_PAGE; renderMu(); });
$('#muList').addEventListener('click', e => {
  if (e.target.id === 'muMore') { M.lim += MU_PAGE; renderMu(); return; }
  const sk = e.target.closest('[data-mf],[data-fx],[data-fup]');
  if (sk) {
    e.stopPropagation();
    const k = sk.dataset.mf || sk.dataset.fx || sk.dataset.fup, s = M.songs.find(x => x.key === k); if (!s) return;
    if (sk.dataset.mf) muFila(s);
    else if (sk.dataset.fx) { M.fila = M.fila.filter(x => x !== k); renderMu(); }
    else { const i = M.fila.indexOf(k); if (i > 0) { [M.fila[i - 1], M.fila[i]] = [M.fila[i], M.fila[i - 1]]; renderMu(); } }
    return;
  }
  const b = e.target.closest('[data-mk]'); if (!b) return;
  const s = M.songs.find(x => x.key === b.dataset.mk); if (!s) return;
  if (M.cur === s && M.active) { muToggle(); return; }
  if (M.tab === 'fila') { muPlay(s); return; }     // desde la Fila: suena ya, pero sigue en la Fila hasta que termine
  M.queue = muShown(); M.hist = []; muPlay(s);
});

// las otras fuentes (radio, TV, YouTube) llaman a esto para que no suenen dos cosas a la vez
function muOff() {
  try { bootSndOff(); } catch { }      // (YouTube también pasa por aquí) calla el sonido de bienvenida
  if (!M.active) return;
  M.active = false; mu.pause(); document.body.classList.remove('mu-on'); muPaint();
}
function muPlay(s, at) {
  if (!s) return;
  if (P.state === 'live' || P.state === 'wait') toggle();      // pausa la radio
  if (T.cur) tvStop();
  if (Y.cur) ytStop();
  M.active = true; document.body.classList.add('mu-on');
  if (M.cur !== s) {
    if (M.url) URL.revokeObjectURL(M.url);
    M.cur = s; M.url = URL.createObjectURL(s.file); mu.src = M.url;
    M.seekTo = at || 0;
    const st = MST[s.name] || [0, 0]; st[0]++; st[1] = Date.now(); MST[s.name] = st; LS.set('muSt', MST);
    M.hist.push(s.key); if (M.hist.length > 200) M.hist.shift();
  }
  if (!M.queue.includes(s)) M.queue = muShown().includes(s) ? muShown() : M.songs.slice();
  LS.set('muLast', { name: s.name, t: at || mu.currentTime || 0 });
  $('#muResume').hidden = true;
  mu.play().catch(e => { if (e && e.name === 'NotAllowedError') muPaint(); });
  muMeta(); muPaint(); renderMu();
}
function muToggle() {
  if (!M.cur) return;
  if (M.active && !mu.paused) mu.pause(); else muPlay(M.cur);
}
function muStep(d) {
  const Q = (M.queue.length ? M.queue : M.songs).filter(s => M.songs.includes(s)); if (!Q.length) return;
  if (d < 0 && mu.currentTime > 4) { mu.currentTime = 0; return; }         // "anterior" a los 4 s: vuelve al inicio
  if (d > 0) {                                                               // primero la Fila
    // la que sonaba sale de la Fila solo ahora (terminó o la pasaste con ⏭); si la escuchaste un ratito y elegiste otra, se queda
    if (M.cur) M.fila = M.fila.filter(k => k !== M.cur.key);
    const s = M.fila.map(k => M.songs.find(x => x.key === k)).find(Boolean);
    if (s) { muPlay(s); return; }
  }
  let next;
  if (M.rnd && Q.length > 1) {
    const recent = new Set(M.hist.slice(-Math.min(Q.length - 1, 30)));
    const pool = Q.filter(s => s !== M.cur && !recent.has(s.key));
    const P2 = pool.length ? pool : Q.filter(s => s !== M.cur);
    next = P2[Math.floor(Math.random() * P2.length)];
  } else {
    const i = Q.indexOf(M.cur); next = Q[(i + d + Q.length) % Q.length];
  }
  muPlay(next);
}
function muStop() {
  M.full = false; document.body.classList.remove('mufull-on');
  M.active = false; mu.pause(); mu.currentTime = 0;
  document.body.classList.remove('mu-on'); muPaint(); renderMu();
}
mu.addEventListener('loadedmetadata', () => { if (M.seekTo) { try { mu.currentTime = M.seekTo; } catch { } M.seekTo = 0; } muPaint(); });
mu.addEventListener('playing', () => { M.errs = 0; muPaint(); renderMu(); });
mu.addEventListener('pause', () => { muPaint(); renderMu(); });
mu.addEventListener('ended', () => muStep(1));
mu.addEventListener('error', () => {
  if (!M.cur || !mu.getAttribute('src')) return;
  M.errs++;
  toast(`<b>${esc(M.cur.title)}</b> no se puede reproducir en el celular.${M.errs < 4 ? '<br><small>Paso a la siguiente.</small>' : ''}`, 'bad', 4000);
  if (M.errs < 4) setTimeout(() => muStep(1), 1200); else muStop();
});
mu.addEventListener('timeupdate', () => {
  if (!M.dragging) $('#muSeek').style.setProperty('--p', mu.duration ? (mu.currentTime / mu.duration * 100).toFixed(1) + '%' : '0%');
  $('#muMiniBar').style.width = mu.duration ? (mu.currentTime / mu.duration * 100).toFixed(1) + '%' : '0';
  if (!M.dragging) { $('#muSeek').value = mu.duration ? Math.round(mu.currentTime / mu.duration * 1000) : 0; $('#muCur').textContent = fmtT(mu.currentTime); }
  if (Date.now() - M.saveT > 5000 && M.cur) { M.saveT = Date.now(); LS.set('muLast', { name: M.cur.name, t: mu.currentTime }); }
});
$('#muSeek').addEventListener('input', e => { M.dragging = true; e.target.style.setProperty('--p', e.target.value / 10 + '%'); if (mu.duration) $('#muCur').textContent = fmtT(e.target.value / 1000 * mu.duration); });
$('#muSeek').addEventListener('change', e => { M.dragging = false; if (mu.duration) mu.currentTime = e.target.value / 1000 * mu.duration; });
function muPaint() {
  const s = M.cur, on = M.active && !mu.paused;
  if (!s && M.full) { M.full = false; document.body.classList.remove('mufull-on'); }
  const dock = !!(s && M.active && MU_WIDE.matches), here = $('#pgMu').classList.contains('on');
  $('#muBox').hidden = !(s && M.full) && !dock;
  $('#muMini').hidden = !(s && M.active) || M.full || (dock && here);
  $('#pgMu').classList.toggle('playing', dock); document.body.classList.toggle('mu-dock', dock && here);
  muSet($('#muClose'), MU_WIDE.matches ? 'x' : 'stop');
  $('#muVinyl').classList.toggle('on', on);
  $('#muFrom').textContent = 'Sonando desde · ' + muFromName();
  if (s) {
    $('#muName').textContent = s.title; $('#muMiniName').textContent = s.title;
    for (const id of ['#muArt', '#muMiniArt']) { $(id).textContent = muIni(s); $(id).style.setProperty('--h', hue(s.artist || s.title)); }
    $('#muSub').textContent = [s.artist, s.folder && s.folder !== s.artist ? '📁 ' + s.folder : ''].filter(Boolean).join(' · ') || 'En tu celular';
    $('#muMiniSt').textContent = on ? '🎵 Sonando' + (s.artist ? ' · ' + s.artist : '') : 'En pausa · toca ▶';
    $('#muDur').textContent = fmtT(mu.duration);
    muSet($('#muPlay'), on ? 'pause' : 'play'); $('#muMiniPlay').textContent = on ? '⏸' : '▶';
  }
  $('#muRnd').classList.toggle('on', M.rnd);
  muUpNext();
  if (M.active && 'mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}
function muMeta() {
  if (!('mediaSession' in navigator) || !M.cur) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: M.cur.title, artist: M.cur.artist || 'Mi música', album: 'DJ Lewis',
    artwork: [{ src: new URL('img/dj-lewis.png', location.href).href, sizes: '256x256', type: 'image/png' }] });
}
// "Seguir escuchando": al volver a elegir la carpeta, ofrece la canción donde te quedaste
function muResumeOffer() {
  const last = LS.get('muLast', null), b = $('#muResume');
  const s = last && !M.cur && M.songs.find(x => x.name === last.name);
  b.hidden = !s;
  if (s) { b.textContent = `▶ Seguir con "${s.title}"${last.t > 5 ? ' (' + fmtT(last.t) + ')' : ''}`; b.onclick = () => { M.queue = muShown(); muPlay(s, last.t > 5 ? last.t : 0); }; }
}
for (const [id, k] of [['#muRnd', 'rnd'], ['#muPrev', 'prev'], ['#muNext', 'next'], ['#muPlay', 'play'], ['#muClose', 'stop'], ['#muFullFila', 'fila']]) muSet($(id), k);
$('#muDir').innerHTML = muIc('dir') + 'Carpeta'; $('#muFiles').innerHTML = muIc('song') + 'Canciones';
try { MU_WIDE.addEventListener('change', () => muFull(false)); } catch { }     // al agrandar o achicar la ventana cambia de lugar
$('#muPlay').onclick = muToggle;
$('#muPrev').onclick = () => muStep(-1);
$('#muNext').onclick = () => muStep(1);
$('#muClose').onclick = muStop;
$('#muRnd').onclick = () => { M.rnd = !M.rnd; LS.set('muRnd', M.rnd); muPaint(); toast(M.rnd ? '🔀 Aleatorio: activado.' : '🔀 Aleatorio: desactivado (en orden).', '', 2000); };
$('#muMiniPlay').onclick = e => { e.stopPropagation(); muToggle(); };
$('#muMiniNext').onclick = e => { e.stopPropagation(); muStep(1); };
$('#muMini').addEventListener('click', () => { if (!$('#pgMu').classList.contains('on')) document.querySelector('.tabs [data-p=pgMu]').click(); muFull(true); });
$('#muFullClose').onclick = () => muFull(false);
$('#muFullFila').onclick = () => { muFull(false); M.tab = 'fila'; M.lim = MU_PAGE; renderMu(); window.scrollTo(0, 0); };
if ('mediaSession' in navigator) {        // controles de la notificación cuando suena Mi música
  const ms = navigator.mediaSession, H = (a, f) => { try { ms.setActionHandler(a, f); } catch { } };
  const wrap = a => { const old = MS_H[a]; H(a, d => { if (M.active) { ({ play: () => muPlay(M.cur), pause: () => mu.pause(), stop: muStop, previoustrack: () => muStep(-1), nexttrack: () => muStep(1) })[a](); } else if (old) old(d); }); };
  ['play', 'pause', 'stop', 'previoustrack', 'nexttrack'].forEach(wrap);
  H('seekto', d => { if (M.active && d && d.seekTime != null) mu.currentTime = d.seekTime; });
}

// ---------- logo animado: cuando suena algo (radio, TV, YouTube o Mi música), el aro gira más rápido y brilla ----------
setInterval(() => {
  let yt = false; try { yt = !!(Y.cur && Y.player && Y.player.getPlayerState && Y.player.getPlayerState() === 1); } catch { }
  document.body.classList.toggle('dj-on', P.state === 'live' || T.state === 'live' || T.state === 'emb' || yt || (M.active && !mu.paused));
}, 1000);

// ---------- 🖥 Control de la PC: abre la página de control de DJ Lewis de la PC (cel) en la red de la casa ----------
// La app (https) no puede hablar con la PC (http, red local) por dentro; por eso solo guarda el enlace del QR y lo abre aparte.
const RC_RE = /^https?:\/\/[\w.-]+(:\d+)?\/cel(\.html)?\?k=[\w-]{8,}$/i;
const rcFind = s => { const m = String(s || '').match(/https?:\/\/[^\s"'<>]+\/cel(\.html)?\?k=[\w-]+/i); return m && RC_RE.test(m[0]) ? m[0] : ''; };
const RC = { stream: null, t: 0 };
function rcPaint() {
  const u = LS.get('rcUrl', '');
  $('#rcNew').hidden = !!u; $('#rcHave').hidden = !u;
  if (u) { $('#rcOpen').href = u; $('#rcAddr').textContent = 'PC: ' + new URL(u).host.replace(/:8090$/, '') + ' · solo funciona en la misma red'; }
  setCount();
}
function rcSave(u, how) {
  LS.set('rcUrl', u); rcStop(); rcPaint();
  toast(`✓ PC guardada${how ? ' ' + how : ''}.<br><small>Toca 🎛 Abrir el control de la PC.</small>`, '', 3500);
}
function rcStop() {
  clearTimeout(RC.t);
  if (RC.stream) { RC.stream.getTracks().forEach(x => x.stop()); RC.stream = null; }
  $('#rcCam').hidden = true; $('#rcScan').textContent = '📷 Escanear el QR de la PC';
}
async function rcScan() {
  if (RC.stream) { rcStop(); return; }
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) { $('#rcHelp').hidden = false; toast('Este navegador no deja leer QR desde la app.<br><small>Usa 📋 Pegar el enlace (abajo te explico cómo).</small>', 'bad', 5000); return; }
  let det; try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch { $('#rcHelp').hidden = false; toast('No se pudo usar el lector de QR. Usa 📋 Pegar el enlace.', 'bad', 4000); return; }
  try { RC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch { $('#rcHelp').hidden = false; toast('Sin permiso para la cámara. Permítela o usa 📋 Pegar el enlace.', 'bad', 4500); return; }
  const v = $('#rcVid'); v.srcObject = RC.stream; $('#rcCam').hidden = false; $('#rcScan').textContent = '✕ Cancelar';
  try { await v.play(); } catch { }
  const look = async () => {
    if (!RC.stream) return;
    try { const r = await det.detect(v); for (const c of r) { const u = rcFind(c.rawValue); if (u) { rcSave(u); return; } if (c.rawValue) toast('Ese QR no es el de DJ Lewis de la PC.', 'bad', 2000); } } catch { }
    RC.t = setTimeout(look, 350);
  };
  look();
}
$('#rcScan').onclick = rcScan;
$('#rcPaste').onclick = async () => {
  let s = ''; try { s = await navigator.clipboard.readText(); } catch { }
  if (!rcFind(s)) s = prompt('Pega aquí el enlace del QR de la PC (empieza con http://192.168…):', '') || '';
  const u = rcFind(s);
  if (u) rcSave(u); else if (s) { $('#rcHelp').hidden = false; toast('Ese enlace no es el del control de la PC.', 'bad', 3000); }
};
$('#rcReset').onclick = () => { if (confirm('¿Olvidar esta PC y escanear otra vez?')) { LS.set('rcUrl', ''); rcPaint(); } };
rcPaint();

// ---------- botón Menú (en lugar de la barra de abajo) ----------
function menuOpen(on) {
  $('#menu').classList.toggle('open', on);
  $('#menuBg').hidden = !on;
  $('#menuBtn').setAttribute('aria-expanded', on ? 'true' : 'false');
}
$('#menuBtn').onclick = () => menuOpen(!$('#menu').classList.contains('open'));
$('#menuBg').onclick = () => menuOpen(false);
$('#menuClose').onclick = () => menuOpen(false);
// (20/12) ℹ Sistema: versión y enlace de la app (para la laptop o la TV)
$('#menuInfo').onclick = async () => {
  menuOpen(false);
  const url = location.origin + '/';
  $('#siUrl').textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  $('#siDlg').hidden = false;
  try { const t = await (await fetch('sw.js', { cache: 'no-store' })).text(); const m = t.match(/VER\s*=\s*'([^']+)'/); if (m) $('#siVer').textContent = m[1]; } catch { }
};
$('#siCopy').onclick = async () => {
  const url = location.origin + '/';
  try { await navigator.clipboard.writeText(url); toast('📋 Enlace copiado'); }
  catch { try { await navigator.share({ title: 'DJ Lewis', url }); } catch { } }
};
$('#siOk').onclick = () => { $('#siDlg').hidden = true; };

// ---------- botón ◁ atrás del celular ----------
// Primero cierra lo que esté abierto; si no hay nada, pregunta "¿Cerrar DJ Lewis?".
// Ojo: Chrome/Brave se saltan las marcas del historial puestas sin un toque, por eso la marca se pone al tocar la pantalla.
// (18/12) Si el navegador tiene "CloseWatcher" (Chrome/Brave nuevos), el ◁ se atrapa SIN poner marcas en el historial.
// Así el historial queda de 1 sola página y, al tocar Cerrar, el celular sí deja que la app se cierre del todo (window.close).
// Si no lo tiene, se usa la marca de antes (y quizá haga falta otro toque de ◁).
const BACK = { armed: false, cw: 'CloseWatcher' in window, w: null };
function backArm() {
  if (BACK.armed) return; BACK.armed = true;
  if (BACK.cw) {
    try { BACK.w = new CloseWatcher(); BACK.w.onclose = () => {
      BACK.w = null; if (!BACK.armed) return;
      BACK.armed = false; backPressed();
      if (!document.body.classList.contains('bye-on')) setTimeout(backArm, 0);   // listo para el siguiente ◁ (por ejemplo, cerrar el aviso)
    }; return; }
    catch { BACK.cw = false; }
  }
  history.pushState({ djg: 1 }, '');
}
function backOff() { BACK.armed = false; if (BACK.w) { const w = BACK.w; BACK.w = null; try { w.destroy(); } catch { } } }
document.addEventListener('click', e => { if (e.isTrusted && !e.target.closest('#byeGo') && !document.body.classList.contains('bye-on')) backArm(); }, true);   // solo toques de verdad
if (BACK.cw) backArm();                   // el primero se puede poner sin toque
window.addEventListener('popstate', () => {
  if (BACK.cw || !BACK.armed) return;
  BACK.armed = false;
  backPressed();
});
function backPressed() {
  const dlg = [...document.querySelectorAll('.dlg')].find(d => !d.hidden);
  if (dlg) { const b = dlg.querySelector('#byeNo,#vlcNo,#yaNo,#taNo,#howOk'); if (b) b.click(); else dlg.hidden = true; return; }
  if (M.full) { muFull(false); return; }               // (la marca vuelve con tu próximo toque)
  if (!$('#sheet').hidden) { closeSheet(); return; }
  if ($('#menu').classList.contains('open')) { menuOpen(false); return; }
  byeAsk();
}
function nowName() {
  if (M.active && !mu.paused && M.cur) return M.cur.title;
  if (P.cur && (P.state === 'live' || P.state === 'wait')) return P.cur.short;
  if (T.cur && T.state !== 'err') return tvShort(T.cur.name);
  if (Y.cur) return Y.cur.title;
  return '';
}
function byeAsk() {
  const n = nowName();
  $('#byeTxt').innerHTML = n ? `Está sonando <b>${esc(n)}</b>. Si cierras, se detiene.` : 'Puedes volver cuando quieras.';
  $('#byeDlg').hidden = false;
  BYE_SND.load();                                             // que la música de despedida ya esté lista
}
// (18/12) Despedida como la de la PC, pero de 5 segundos: el parlante, "¡Hasta pronto!" y la música; luego intenta cerrarse
const BYE_SND = new Audio('sfx/despedida.mp3'); BYE_SND.volume = 0.8; BYE_SND.preload = 'none';
function byeShow() {
  document.body.classList.add('bye-on');
  const w = $('#wl');
  w.classList.remove('out', 'dark'); w.classList.add('bye'); w.setAttribute('aria-label', 'Despedida de DJ Lewis');
  $('#wlHi').textContent = '¡Hasta pronto! 👋';
  $('#wlStats').innerHTML = '<span>Tu Fila y tus listas quedaron guardadas.</span>';
  w.hidden = false; wlPlace(); addEventListener('resize', wlPlace);
  BYE_SND.currentTime = 0; BYE_SND.play().catch(() => { });
  let n = 5;
  const tick = () => { $('#wlTip').innerHTML = `Se cierra en <b>${n}</b> segundo${n > 1 ? 's' : ''}…<span class="bye-bar"><i style="width:${(5 - n) * 20}%"></i></span>`; };
  tick();
  const t = setInterval(() => {
    n--; if (n > 0) { tick(); return; }
    clearInterval(t); BYE_SND.pause();
    try { window.close(); } catch { }
    // (por si un celular viejo no la deja cerrarse: queda oscura, sin más avisos)
    setTimeout(() => { w.classList.add('dark'); $('#wlStats').innerHTML = ''; $('#wlTip').textContent = ''; }, 500);
  }, 1000);
}
$('#byeNo').onclick = () => { $('#byeDlg').hidden = true; };
$('#byeGo').onclick = () => {
  $('#byeDlg').hidden = true;
  LS.set('now', null);                                        // cerraste a propósito: al volver, entra normal
  try { if (P.state === 'live' || P.state === 'wait') toggle(); if (T.cur) tvStop(); if (Y.cur) ytStop(); if (M.active) muStop(); } catch { }
  backOff();                                                  // ya no se atrapa el ◁: la app se va a cerrar
  byeShow();
};

// ---------- seguir donde estabas: recuerda qué sonaba (radio, TV o YouTube) ----------
const NOW0 = LS.get('now', null);      // lo que sonaba cuando se cerró (se lee al abrir, antes de que se pise)
let nowOn = false;                      // no se guarda nada hasta terminar la apertura
function nowSave() {
  if (!nowOn) return;
  let n = null;
  if (P.cur && P.state === 'live') n = { k: 'radio', id: P.cur.id };
  else if (T.cur && (T.state === 'live' || T.state === 'emb')) n = { k: 'tv', id: T.cur.id };
  else if (Y.cur) {
    let st = -1, tt = 0; try { st = Y.player.getPlayerState(); tt = Y.player.getCurrentTime(); } catch { }
    if (st === 1 || st === 3) n = { k: 'yt', id: Y.cur.id, t: Math.floor(tt) };
  }
  LS.set('now', n ? { ...n, at: Date.now() } : null);
}
setInterval(nowSave, 4000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') nowSave(); });
addEventListener('pagehide', nowSave);
function nowResume() {
  nowOn = true;
  const n = NOW0;
  if (!n || Date.now() - n.at > 12 * 3600e3) return false;
  if (n.k === 'radio') { const r = RADIOS.find(x => x.id === n.id); if (!r) return false; wlClose('pgRadio'); play(r); toast(`▶ Sigue <b>${esc(r.short)}</b>.`, '', 2500); return true; }
  if (n.k === 'tv') { const c = CHANNELS.find(x => x.id === n.id); if (!c || !inApp(c)) return false; wlClose('pgTv'); tvPlay(c); toast(`▶ Sigue <b>${esc(tvShort(c.name))}</b>.`, '', 2500); return true; }
  if (n.k === 'yt') { const v = YTD.videos.find(x => x.id === n.id); if (!v) return false; wlClose('pgYt'); Y.queue = ytShown().map(x => x.id); ytPlay(v, n.t); toast(`▶ Sigue <b>${esc(v.title)}</b>.`, '', 2500); return true; }
  return false;
}
// ---------- pestañas ----------
document.querySelectorAll('.tabs button[data-p]').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tabs button[data-p]').forEach(x => x.classList.toggle('on', x === b));
  menuOpen(false);
  document.body.classList.toggle('no-mini', b.dataset.p === 'pgYt');      // en YouTube no se muestra la barrita pegada abajo (en Mi música sí: abre el reproductor grande)
  if (M.full && b.dataset.p !== 'pgMu') muFull(false);
  if (b.dataset.p !== 'pgPc') rcStop();                // la cámara se apaga al salir de Control PC
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('on', p.id === b.dataset.p));
  muPaint();
  paint();                                              // la barrita de la radio depende de la sección
  if (b.dataset.p === 'pgSearch' && !F.started) { F.started = true; renderChips(); find(); }
  if (b.dataset.p === 'pgYt' && YTD.videos.length) ytWarm().catch(() => { });     // prepara el reproductor mientras eliges
  setCount();
  window.scrollTo(0, 0);
});

// (22/12) PC y TV: barra de neón. Una muesca con un punto de luz se desliza hasta la opción elegida En el celular, cada botón del menú lleva su propio neón (colores en CO)
(() => {
  const nav = $('#menu'), LN = {
    pgRadio: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M7 9l10-5M15 13h3M15 16h3"/><circle cx="8.5" cy="14.5" r="2.5"/>',
    pgTv: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 3l4 4 4-4M9 22h6"/>',
    pgYt: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
    pgMu: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    pgPc: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>',
    pgSearch: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    pgSync: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    info: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
  };
  const CO = { pgRadio: ['#ffb02e', '#ff4fa3'], pgTv: ['#35d0ff', '#5b7bff'], pgYt: ['#ff4b5c', '#ff9a3d'], pgMu: ['#ff4fd0', '#9a6bff'], pgPc: ['#2fe6b0', '#35d0ff'],
    pgSearch: ['#c6f24a', '#2fd47a'], pgSync: ['#a77bff', '#ff5fc4'], close: ['#5a6a9e', '#5a6a9e'], info: ['#7fd8ff', '#c9b6ff'] };
  const stops = '<stop offset="0" stop-color="#35d0ff"/><stop offset="1" stop-color="#e64bd0"/>';
  nav.insertAdjacentHTML('afterbegin', `<svg class="nvbg" aria-hidden="true"><defs><linearGradient id="nvG" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="720" y2="0">${stops}</linearGradient></defs><path class="p"/><circle class="d" cy="8" r="4"/><rect class="u" width="30" height="2.5" rx="1.2"/></svg>`);
  nav.querySelectorAll('button').forEach(b => {
    const k = b.dataset.p || (b.id === 'menuClose' ? 'close' : 'info');
    b.style.setProperty('--a', CO[k][0]); b.style.setProperty('--b', CO[k][1]);
    b.insertAdjacentHTML('afterbegin', `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="nv-${k}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="24"><stop offset="0" style="stop-color:var(--a)"/><stop offset="1" style="stop-color:var(--b)"/></linearGradient></defs><g stroke="url(#nv-${k})">${LN[k]}</g></svg>`);
  });
  const fab = () => {                          // el botón Menú del celular muestra dónde estás
    const b = nav.querySelector('button.on'), k = b && b.dataset.p; if (!k) return;
    const m = $('#menuBtn'); m.style.setProperty('--a', CO[k][0]); m.style.setProperty('--b', CO[k][1]);
    $('#menuIco').innerHTML = `<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><g stroke="url(#nv-${k})">${LN[k]}</g></svg>`;
  };
  fab();
  const q = s => nav.querySelector(s), T0 = 8;
  let x = 0, raf = 0, end = 0;
  const draw = v => {
    x = v;
    const W = nav.clientWidth, B = nav.clientHeight - 1, r = (B - T0) / 2;
    q('.p').setAttribute('d', `M${r + 1} ${T0}H${x - 28}C${x - 16} ${T0} ${x - 14} ${T0 + 9} ${x} ${T0 + 9}S${x + 16} ${T0} ${x + 28} ${T0}H${W - r - 1}A${r} ${r} 0 0 1 ${W - r - 1} ${B}H${r + 1}A${r} ${r} 0 0 1 ${r + 1} ${T0}Z`);
    q('.d').setAttribute('cx', x); q('.u').setAttribute('x', x - 15); q('.u').setAttribute('y', B - 5.5);
  };
  const go = slide => {
    const b = q('button.on'); if (!b || getComputedStyle(q('.nvbg')).display === 'none') return;
    q('#nvG').setAttribute('x2', nav.clientWidth);
    const a = x, z = b.offsetLeft + b.offsetWidth / 2;
    cancelAnimationFrame(raf); clearTimeout(end);
    if (!slide || !a || a === z || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(z); return; }
    const t0 = performance.now(), f = t => { const p = Math.min(1, Math.max(0, (t - t0) / 320)); draw(a + (z - a) * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    end = setTimeout(() => { cancelAnimationFrame(raf); draw(z); }, 450);      // por si la ventana está tapada y no hay animación
  };
  nav.querySelectorAll('button[data-p]').forEach(b => b.addEventListener('click', () => { fab(); go(true); }));
  addEventListener('resize', () => go(false));
  go(false);
})();

// ---------- avisos ----------
let toastT = 0;
function toast(html, cls = '', ms = 3500) {
  const t = $('#toast'); t.innerHTML = html; t.className = 'toast ' + cls; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
}

// ---------- portada de bienvenida (como la de la PC): sale cada vez que se abre la app ----------
const WL = { on: false };
function wlPlace() {        // el woofer "late": un círculo recortado de la misma foto, justo encima del parlante
  const w = $('#wl'), el = $('#wlWoofer'), IW = 1376, IH = 768, CX = 558, CY = 397, R = 104;
  const W = w.clientWidth, H = w.clientHeight, s = Math.max(W / IW, H / IH);
  const ox = (W - IW * s) * 0.4, oy = (H - IH * s) * 0.5, r = R * s;
  Object.assign(el.style, { left: (ox + CX * s - r) + 'px', top: (oy + CY * s - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px',
    backgroundSize: `${IW * s}px ${IH * s}px`, backgroundPosition: `${-(CX - R) * s}px ${-(CY - R) * s}px` });
}
function wlStats() {
  if (!WL.on) return;
  const n = (k, a) => k ? `<span><b>${k}</b> ${a}</span>` : '';
  $('#wlStats').innerHTML = n(SYNC.pcR || 0, 'radios') + n(SYNC.pcT || 0, 'canales') + n(YTD.videos.length, 'videos');
  const last = RADIOS.find(r => r.id === LS.get('last', ''));
  $('#wlLast').hidden = true;                                  // la portada ya no muestra la última radio (se ve en Radios)
  if (last) { $('#wlArt').outerHTML = artHtml(last, 'sm'); $('#wlLast .art').id = 'wlArt'; $('#wlLastName').textContent = last.short + (last.fq ? ' · ' + last.fq : ''); }
}
function wlShow() {
  WL.on = true;
  const h = new Date().getHours();
  $('#wlHi').textContent = (h < 12 ? '¡Buenos días!' : h < 19 ? '¡Buenas tardes!' : '¡Buenas noches!') + ' ¿Qué ponemos hoy?';
  $('#wl').hidden = false; wlPlace(); wlStats();
  addEventListener('resize', wlPlace);
}
function wlClose(tab) {
  if (!WL.on) return;
  WL.on = false;
  if (tab) document.querySelector(`.tabs [data-p=${tab}]`).click();
  $('#wl').classList.add('out');
  removeEventListener('resize', wlPlace);
  setTimeout(() => { $('#wl').hidden = true; }, 400);
}
$('#wl').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) wlClose(b.dataset.go); });
$('#wlPc').onclick = () => { const u = LS.get('rcUrl', ''); wlClose('pgPc'); if (u) window.open(u, '_blank', 'noopener'); };   // con PC guardada abre el control; si no, va a escanear el QR
$('#wlLast').onclick = () => { const r = RADIOS.find(x => x.id === LS.get('last', '')); wlClose('pgRadio'); if (r) play(r); };

// ---------- apertura "Toca para entrar" ----------
// Brave en el celular no deja sonar nada antes de un toque (comprobado por cable el 14/12).
// Por eso el DJ espera tu toque: entonces crece, suena la bienvenida de la PC (5 s) y entra la app.
const BOOT_SND = new Audio('sfx/bienvenida.mp3'); BOOT_SND.volume = 0.8; BOOT_SND.preload = 'auto';
const bootSndOff = () => { if (!BOOT_SND.paused) BOOT_SND.pause(); };
document.addEventListener('play', e => { if (e.target !== BOOT_SND) bootSndOff(); }, true);   // si empieza una radio, canal o canción, se calla
function bootGo() {
  const b = $('#boot'); if (!b || b.classList.contains('go')) return;
  b.classList.add('go');
  BOOT_SND.currentTime = 0; BOOT_SND.play().catch(() => { });
  setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 400); try { nowResume(); } catch { } }, 5000);
}
function bootSkip() { const b = $('#boot'); if (b) b.remove(); nowOn = true; }   // accesos directos y "Compartir": sin espera
$('#boot').addEventListener('click', bootGo);
// ---------- inicio ----------
(async () => {
  await Promise.all([loadData(true), loadTv(true), loadYt(true)]);    // primero lo guardado en el celular (abre al toque)…
  renderTv(); renderYt(); renderSync();
  const last = RADIOS.find(r => r.id === LS.get('last', ''));
  if (last) { P.cur = last; P.state = 'idle'; meta(); }
  renderList(); paint();
  const tab = new URLSearchParams(location.search).get('tab');          // accesos directos del ícono (mantener presionado)
  if (tab === 'tv') document.querySelector('.tabs [data-p=pgTv]').click();
  if (tab === 'yt') document.querySelector('.tabs [data-p=pgYt]').click();
  if (tab === 'mu') document.querySelector('.tabs [data-p=pgMu]').click();
  const qs = new URLSearchParams(location.search), shared = [qs.get('url'), qs.get('text'), qs.get('title')].filter(Boolean).join(' ');
  if (shared && rcFind(shared)) {                     // "Compartir → DJ Lewis" del enlace del QR de la PC
    history.replaceState(null, '', location.pathname);
    document.querySelector('.tabs [data-p=pgPc]').click();
    rcSave(rcFind(shared), 'desde el enlace compartido');
  } else if (shared && ytIdOf(shared)) {                       // "Compartir → DJ Lewis" desde la app de YouTube
    history.replaceState(null, '', location.pathname);
    document.querySelector('.tabs [data-p=pgYt]').click();
    yaOpen((shared.match(/https?:\/\/\S+/) || [shared])[0]);
  } else if (!tab) wlShow();                            // con acceso directo, entra sin portada
  if (tab || shared) bootSkip();                        // con acceso directo o al compartir, entra sin esperar el toque
  renderPc(); pcFlush();                                // lo que quedó esperando sin internet, se manda ahora
  SYNC.last = Date.now();
  await syncData(false);                                // …y luego lo último que mandó la PC
  SYNC.ready = true; renderList(); renderTv(); renderYt(); wlStats();
})();
// ---------- instalar en el celular (M.3) ----------
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const snoozed = () => LS.get('instNo', 0) > Date.now();
let instEvt = null;
function showInst(manual) {
  if (installed() || snoozed()) return;
  $('#instTxt').textContent = manual
    ? 'En Chrome toca el menú ⋮ (arriba a la derecha) y elige "Instalar app" o "Agregar a la pantalla principal".'
    : 'Con su ícono, abre al toque y sin la barra del navegador.';
  $('#instGo').hidden = manual;
  $('#inst').hidden = false;
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEvt = e; showInst(false); });
window.addEventListener('appinstalled', () => { $('#inst').hidden = true; instEvt = null; toast('✅ Listo. DJ Lewis ya está en tu pantalla de inicio.', '', 4000); });
setTimeout(() => { if (!instEvt && /Android/i.test(navigator.userAgent)) showInst(true); }, 5000);   // si Chrome no ofrece el botón, explica cómo hacerlo
$('#instGo').onclick = async () => {
  if (!instEvt) { showInst(true); return; }
  instEvt.prompt();
  const r = await instEvt.userChoice.catch(() => null);
  instEvt = null;
  if (r && r.outcome === 'accepted') $('#inst').hidden = true; else showInst(true);
};
$('#instNo').onclick = () => { LS.set('instNo', Date.now() + 14 * 864e5); $('#inst').hidden = true; };

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
