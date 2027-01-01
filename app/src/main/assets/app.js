/* IPTV Pleyer. ES5: eski televizorlar (webOS 3+, Tizen 3+) uchun ataylab. */
(function () {
'use strict';
var $ = function (i) { return document.getElementById(i); };
var N = window.Native, cap = window.Capacitor, tz = window.tizen, app = $('app');
var isTizen = !!tz || /Tizen/i.test(navigator.userAgent), isWebos = /Web0S|webOS/i.test(navigator.userAgent);
var isIos = !!(cap && cap.getPlatform && cap.getPlatform() === 'ios');
var isTv = isTizen || isWebos || !!(N && N.isTv());
var isPc = !!window.Desktop, kb = isTv || isPc; /* kb - ro'yxat klaviatura yoki pult bilan boshqariladi */
/* Android TV sahifani 960px deb ko'rsatadi; barcha televizorlarda bir xil 1920px maket ishlatiladi */
if (isTv) document.querySelector('meta[name=viewport]').content = 'width=1920';
var ROW = isTv ? 112 : 62, ALL = '\u0001a', OTHER = '\u0001o', ADULT = '\u0001x', RECENT = '\u0001r', OFTEN = '\u0001w', UZB = '\u0001u';

function get(k, d) { try { var s = localStorage.getItem(k); return s === null ? d : JSON.parse(s); } catch (e) { return d; } }
function put(k, x) { try { localStorage.setItem(k, JSON.stringify(x)); return true; } catch (e) { return false; } }

var cfg = get('cfg', { url: '', epg: '' });
var all = [], view = [], groups = [], group = ALL, epg = {}, token = 0;
var zone = 'list', gi = 0, ci = 0, star = 0, full = false;
var home = true, grid = get('grid', true), cols = 1, RH = ROW, adult = get('adult', {}), open18 = false, dim = false, drawer = false, dgs = false, sent = false, show18 = get('show18', true);

/* ---- Mavzu ---- */
/* nomi, ramka rangi, urg'u rangi, fon, burchak */
var THEMES = [['blue', '#0a1830', '#4fd6cf', '#0a1830', 8], ['red', '#1d0609', '#ff5a5f', '#1d0609', 8], ['black', '#000000', '#cfcfcf', '#000000', 8], ['green', '#05170d', '#4bd584', '#05170d', 8],
  ['crt', '#6b4529', '#9dffbd', '#0c120e', 14], ['space', '#dfe4ea', '#ffb347', '#070b16', 26], ['cinema', '#a5182a', '#ffcc4d', '#130808', 2], ['car', '#3a3f47', '#ff9d5c', '#0b0d10', 18], ['sub', '#b98435', '#7fe7e0', '#04161d', 34], ['neon', '#ff2fb0', '#3df0ff', '#0d0620', 8]];
var theme = get('theme', 'blue');
function dress() {
  document.documentElement.className = (isTv ? 'tv ' : isPc ? 'pc ' : '') + 't-' + theme;
  THEMES.forEach(function (t, i) { if (t[0] === theme) document.querySelector('meta[name=theme-color]').content = t[1]; var b = $('themes').children[i]; if (b) { b.className = 'th' + (t[0] === theme ? ' on' : ''); b.setAttribute('aria-pressed', t[0] === theme); } });
}

/* ---- Til ---- */
var li = 0;
(function () {
  var want = get('lang', '') || (navigator.language || 'uz').slice(0, 2).toLowerCase(); if (want === 'mo') want = 'ro';
  LANGS.forEach(function (l, i) { if (l[0] === want) li = i; });
})();
function T(k) { return TXT[k][li]; }
function gname(g) { return g === ALL ? T('all') : g === OTHER ? T('other') : g === UZB ? T('uzb') : g === RECENT ? T('recent') : g === OFTEN ? T('often') : g === ADULT ? '18+ ' + T('adult') : g; }
var VERSION = '2.5';
var ICON = { vol: 'M3 9h4l5-5v16l-5-5H3zM15 8a5 5 0 0 1 0 8zM15 4.500v2.100a6 6 0 0 1 0 10.800v2.100a8 8 0 0 0 0-15z', info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-1 3h2v2h-2zm0 4h2v6h-2z', cc: 'M2 4h20v16H2zm2 2v12h16V6zm2 5h7v2H6zm9 0h3v2h-3zM6 14h3v2H6zm5 0h7v2h-7z', globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2c1 0 2.300 1.900 2.800 5H9.200C9.700 5.900 11 4 12 4zM8.700 4.700A13 13 0 0 0 7.200 9H4.600a8 8 0 0 1 4.100-4.300zm6.600 0A8 8 0 0 1 19.400 9h-2.600a13 13 0 0 0-1.500-4.300zM4.100 11H7v2H4.100zM9 11h6v2H9zm8 0h2.900v2H17zM4.600 15h2.600a13 13 0 0 0 1.500 4.300A8 8 0 0 1 4.600 15zm4.600 0h5.600c-.5 3.100-1.800 5-2.800 5s-2.300-1.900-2.800-5zm7.600 0h2.600a8 8 0 0 1-4.100 4.300 13 13 0 0 0 1.500-4.300z', theme: 'M12 2a10 10 0 0 0 0 20c1.700 0 2.500-1.200 2-2.600-.6-1.700.5-3.400 2.500-3.400H19a3 3 0 0 0 3-3C22 6.500 17.500 2 12 2zM5 12a1.600 1.600 0 1 1 3.200 0A1.600 1.600 0 0 1 5 12zm3-5a1.600 1.600 0 1 1 3.200 0A1.600 1.600 0 0 1 8 7zm5.500 0a1.600 1.600 0 1 1 3.200 0 1.600 1.600 0 0 1-3.200 0z', gear: 'M10 2h4l.6 2.700 1.900.8 2.400-1.500 2.800 2.800-1.500 2.400.8 1.900 2.700.6v4l-2.700.6-.8 1.900 1.500 2.400-2.800 2.800-2.400-1.500-1.900.8L14 26h-4l-.6-2.700-1.900-.8-2.400 1.500-2.800-2.800 1.500-2.400-.8-1.900L0 16v-4l2.700-.6.8-1.900L2 7.100l2.800-2.800 2.400 1.500 1.900-.8zM12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', grid: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z', list: 'M3 4h4v4H3zM9 4h12v4H9zM3 10h4v4H3zM9 10h12v4H9zM3 16h4v4H3zM9 16h12v4H9z', rot: 'M2 7h20v10H2zm3 2v6h14V9z', back: 'M15 4l-8 8 8 8 2-2-6-6 6-6z', prev: 'M5 5h3v14H5zM20 5v14L9 12z', next: 'M16 5h3v14h-3zM4 5l11 7-11 7z', peek: 'M2 4h20v16H2zm2 2v12h16V6zm8 1h7v5h-7z',
  q: 'M4 14h4v6H4zM10 9h4v11h-4zM16 4h4v16h-4z', fs: 'M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z' };
function icon(b, k, label) { b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fill-rule="evenodd"><path d="' + ICON[k] + '"/></svg>'; b.title = label; b.setAttribute('aria-label', label); }
/* Kompyuter: ovoz, pauza, to'liq ekran */
function v0() { return get('vol', 1); }
function volume(x) {
  x = Math.max(0, Math.min(1, Math.round(x * 100) / 100)); put('vol', x); $('v').volume = x; $('v').muted = false; if ($('vr')) $('vr').value = Math.round(x * 100);
  toast(T('vol') + ': ' + Math.round(x * 100) + '%', 1200);
}
function mute() { $('v').muted = !$('v').muted; toast(T('vol') + ': ' + ($('v').muted ? T('off') : Math.round(v0() * 100) + '%'), 1200); }
function screenFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
function pcKey(e, k) {
  if (vis('set') || vis('pin') || vis('menu') || vis('thm') || vis('lng') || vis('abt') || e.ctrlKey || e.altKey) return false;
  if (k === 70 || k === 122) screenFull(); else if (k === 77) mute(); else if (k === 187 || k === 107) volume(v0() + .1); else if (k === 189 || k === 109) volume(v0() - .1);
  else if (k === 32 && playing && e.target.tagName !== 'BUTTON') { if (v.paused) v.play(); else v.pause(); wake(); } else return false;
  return true;
}
if (isPc) {
  $('v').volume = v0();
  $('stage').addEventListener('wheel', function (e) { if (playing) { e.preventDefault(); volume(v0() + (e.deltaY < 0 ? .05 : -.05)); } }, { passive: false });
  $('stage').addEventListener('dblclick', function (e) { if (full && !$('bar').contains(e.target) && !$('bk').contains(e.target)) screenFull(); });
}
function row(id, k, a, b) { var r = $(id), x = document.createElement('span'), y = document.createElement('em'); icon(r, k, a + ': ' + b); x.textContent = a; y.textContent = b + ' ›'; r.appendChild(x); r.appendChild(y); }
function words() {
  document.documentElement.lang = LANGS[li][0];
  $('q').placeholder = T('search'); $('q').setAttribute('aria-label', T('search')); icon($('bset'), 'gear', T('set')); $('bset').firstChild.setAttribute('viewBox', '-1 1 26 26'); var sp = document.createElement('span'); sp.textContent = T('set'); $('bset').appendChild(sp); icon($('bth'), 'theme', T('theme')); $('thc').textContent = $('lnc').textContent = $('abc').textContent = T('close');
  row('mabout', 'info', T('about'), VERSION); $('t_about').textContent = T('about'); $('abv').textContent = T('ver') + ' ' + VERSION; $('abm').textContent = T('made');
  row('mlang', 'globe', T('lang'), LANGS[li][1]); row('mtheme', 'theme', T('theme'), T('th_' + theme)); icon($('rot'), 'rot', T('rot')); icon($('bview'), grid ? 'list' : 'grid', T(grid ? 'vList' : 'vGrid')); $('bpin').textContent = T('chgPin');
   $('bk').textContent = '‹ ' + T('back');
  $('t_set').textContent = T('set'); $('t_lang').textContent = T('lang');
  $('hint').textContent = T(isPc ? 'hintPc' : 'hint'); $('bphone').textContent = T('phone'); $('bphone').hidden = !(N && N.share && isTv); $('t_phone').textContent = T('phone'); $('phx').textContent = T('close');
  $('t_url').textContent = T('url'); $('t_epg').textContent = T('epg');
  $('save').textContent = T('save'); $('bfile').textContent = T('file'); $('demo').textContent = T('demo'); $('close').textContent = T('close');
  var h = ''; [['back', 'back'], ['list', 'chans'], ['prev', 'prev'], ['next', 'next'], ['peek', 'peek'], ['cc', 'cc'], ['q', 'qual'], ['fs', 'fs']].concat(isPc ? [['vol', 'vol']] : []).forEach(function (b) {
    if (b[0] === 'q' && isIos) return;
    h += '<button data-a="' + b[0] + '"' + (b[0] === 'q' ? ' id="qual"' : '') + '><svg viewBox="0 0 24 24" fill-rule="evenodd"><path d="' + ICON[b[0]] + '"/></svg><span></span></button>'; });
  $('ctl').innerHTML = h; var B = $('ctl').children, k; for (k = 0; k < B.length; k++) B[k].lastChild.textContent = T({ q: 'qual', list: 'chans' }[B[k].getAttribute('data-a')] || B[k].getAttribute('data-a'));
  $('t_theme').textContent = T('theme'); $('themes').innerHTML = '';
  THEMES.forEach(function (t) {
    var b = document.createElement('button'), i = document.createElement('i'), u = document.createElement('u'); i.style.background = t[1]; u.style.background = t[3]; u.style.borderRadius = t[4] + 'px'; u.style.color = t[2];
    u.innerHTML = '<s></s><s></s><s></s>'; i.appendChild(u); b.appendChild(i); b.appendChild(document.createTextNode(T('th_' + t[0])));
    b.onclick = function () { theme = t[0]; put('theme', theme); dress(); row('mtheme', 'theme', T('theme'), T('th_' + theme)); later(); }; $('themes').appendChild(b); });
  dress(); $('b18').textContent = T('sec18') + ': ' + T(show18 ? 'on' : 'off');
  if (isPc) { var vr = document.createElement('input'); vr.type = 'range'; vr.id = 'vr'; vr.min = 0; vr.max = 100; vr.value = Math.round(v0() * 100); vr.setAttribute('aria-label', T('vol')); vr.oninput = function () { volume(vr.value / 100); }; $('ctl').appendChild(vr); }
  $('langs').innerHTML = ''; LANGS.forEach(function (l, i) {
    var b = document.createElement('button'); b.textContent = l[1]; b.lang = l[0]; b.className = 'ln' + (i === li ? ' on' : '');
    b.onclick = function () { li = i; put('lang', l[0]); words(); $('langs').children[i].focus(); }; $('langs').appendChild(b); });
  var G = $('groups').children; for (k = 0; k < G.length; k++) G[k].textContent = gname(groups[k]);
  if (all.length) filter(); else msg(cfg.url ? '' : T('noPl')); showInfo();
}

/* ---- Tarmoq ---- */
var waiting = {}, seq = 0;
window.nativeDone = function (id, ok) {
  var f = waiting[id]; delete waiting[id]; if (!f) return;
  var t = N.take(id); f(ok ? null : t, ok ? t : null);
};
function gunzip(buf, cb) {
  var b = new Uint8Array(buf);
  if (b[0] === 0x1f && b[1] === 0x8b) {
    if (!window.DecompressionStream) return cb('gzip');
    new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      .then(function (t) { cb(null, t); }, function (e) { cb(String(e)); });
  } else cb(null, new TextDecoder('utf-8').decode(b));
}
function load(url, cb) {
  if (N) { var id = 'r' + (++seq); waiting[id] = cb; N.fetch(url, id); return; }
  if (isIos) {
    cap.nativePromise('CapacitorHttp', 'request', { url: url, method: 'GET', headers: {}, params: {}, responseType: 'arraybuffer' })
      .then(function (r) {
        if (r.status >= 400) return cb('HTTP ' + r.status);
        var s = atob(r.data), b = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
        gunzip(b.buffer, cb);
      })['catch'](function (e) { cb(String(e && e.message || e)); });
    return;
  }
  var x = new XMLHttpRequest(); 
  try { x.open('GET', url); } catch (e) { return cb('URL'); }
  x.responseType = 'arraybuffer'; x.timeout = 60000;
  x.onload = function () { x.status >= 400 ? cb('HTTP ' + x.status) : gunzip(x.response, cb); };
  x.onerror = function () { cb(T('net')); };
  x.ontimeout = function () { cb(T('net')); };
  x.send();
}

/* ---- M3U ---- */
function attr(s, k) { var m = s.match(new RegExp('(?:^|\\s)' + k + '="([^"]*)"', 'i')); return m ? m[1] : ''; }
function parseM3u(t) {
  var L = t.replace(/^\uFEFF/, '').split(/\r?\n/), out = [], cur = null, grp = '', tvg = '';
  for (var i = 0; i < L.length; i++) {
    var s = L[i].trim(); if (!s) continue;
    if (/^#EXTM3U/i.test(s)) tvg = attr(s, 'url-tvg') || attr(s, 'x-tvg-url');
    else if (/^#EXTINF/i.test(s)) {
      var head = s.replace(/"[^"]*"/g, function (m) { return new Array(m.length + 1).join('_'); });
      var c = head.indexOf(',');
      cur = { n: c < 0 ? '' : s.slice(c + 1).trim(), id: attr(s, 'tvg-id'), l: attr(s, 'tvg-logo'), g: attr(s, 'group-title'), tn: attr(s, 'tvg-name') };
      if (!cur.n) cur.n = cur.tn;
    } else if (/^#EXTGRP:/i.test(s)) grp = s.slice(8).trim();
    else if (s.charAt(0) !== '#' && /^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
      cur = cur || { n: '', id: '', l: '', g: '' };
      cur.u = s; cur.n = cur.n || s; cur.g = (cur.g || grp || OTHER).split(';')[0]; cur.num = out.length + 1;
      out.push(cur); cur = null; grp = '';
    }
  }
  return { list: out, tvg: tvg.split(',')[0].trim() };
}

/* ---- XMLTV ---- */
function time(s) {
  var m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-])?(\d\d)?(\d\d)?/.exec(s || ''); if (!m) return 0;
  var t = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  return m[7] ? t - (m[7] === '-' ? -1 : 1) * ((+m[8]) * 60 + (+m[9] || 0)) * 60000 : t;
}
function unxml(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(d); }).replace(/&amp;/g, '&');
}
function norm(s) { return (s || '').toLowerCase().replace(/\b(u?f?hd|sd|4k|tv|тв)\b/g, '').replace(/[\s.,_()\[\]+|:\/-]+/g, ''); }
function key(c) { return c.id || norm(c.n); }
/* Avval tvg-id, topilmasa kanal nomi bo'yicha moslaydi */
function parseEpg(x) {
  var ids = {}, names = {}, want = {}, out = {}, t0 = Date.now(), p = 0, e, i, m, h, s;
  while ((p = x.indexOf('<channel', p)) >= 0) {
    e = x.indexOf('</channel>', p); if (e < 0) break; s = x.slice(p, e); p = e;
    var cid = unxml(attr(s.slice(0, s.indexOf('>')), 'id')), re = /<display-name[^>]*>([\s\S]*?)<\/display-name>/g; ids['$' + cid] = 1;
    while ((m = re.exec(s))) { h = '$' + norm(unxml(m[1])); if (!names[h]) names[h] = cid; }
  }
  all.forEach(function (c) {
    var id = c.id && (ids['$' + c.id] || !Object.keys(ids).length) ? c.id : names['$' + norm(c.tn)] || names['$' + norm(c.n)] || c.id; if (!id) return;
    var w = want['$' + id] = want['$' + id] || []; if (w.indexOf(key(c)) < 0) w.push(key(c));
  });
  p = 0;
  while ((p = x.indexOf('<programme', p)) >= 0) {
    e = x.indexOf('</programme>', p); if (e < 0) break; s = x.slice(p, e); h = s.slice(0, s.indexOf('>')); p = e;
    var ks = want['$' + unxml(attr(h, 'channel'))]; if (!ks) continue;
    var a = time(attr(h, 'start')), b = time(attr(h, 'stop')); if (b < t0 || a > t0 + 1728e5) continue;
    m = /<title[^>]*>([\s\S]*?)<\/title>/.exec(s);
    for (i = 0; i < ks.length; i++) (out[ks[i]] = out[ks[i]] || []).push([a, b, m ? unxml(m[1]).trim() : '']);
  }
  for (i in out) out[i].sort(function (q, w) { return q[0] - w[0]; });
  return out;
}
function takeEpg(x) { var o = parseEpg(x); if (!Object.keys(o).length) return false; epg = o; if (!put('guide', o)) try { localStorage.removeItem('guide'); } catch (e) {} draw(); showInfo(); return true; }
function hm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
/* [hozirgi, keyingilar...] */
function shows(c, n) { var L = epg[key(c)] || [], t = Date.now(); for (var i = 0; i < L.length; i++) if (L[i][1] > t) return L[i][0] <= t ? L.slice(i, i + n) : [null].concat(L.slice(i, i + n - 1)); return []; }
function nowText(c) { var p = shows(c, 1)[0]; return p ? p[2] : ''; }
function pct(p) { return p ? Math.round((Date.now() - p[0]) / (p[1] - p[0]) * 100) + '%' : '0'; }

/* ---- Tayyor kanallar: hozircha yo'q, hammasi foydalanuvchi pleylistidan ---- */
var FREE = [];
function join(list) { return FREE.concat(list).map(function (c, i) { c.num = i + 1; return c; }); }
function site(c) {
  if (N) { var L = view.filter(function (x) { return x.w; }); N.web(JSON.stringify(L.map(function (x) { return { n: x.n, u: x.u, a: x.a || [] }; })), L.indexOf(c), JSON.stringify({ prev: T('prev'), next: T('next'), back: T('back'), load: T('load'), retry: T('retry'), siteFail: T('siteFail'), page: T('page') })); }
  else window.open(c.o || c.u, '_blank');
}

/* ---- Ro'yxat ---- */
var tt = 0;
var lastBack = 0;
function toast(t, ms) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(function () { e.hidden = true; }, ms || 6000); }
function msg(t) { $('msg').textContent = t || ''; }
var epgErr = '';
function setText(t, epgUrl) {
  var r = parseM3u(t); if (!r.list.length) return false;
  if (playing) unplay(); open18 = false; sent = false; all = join(r.list); epg = get('guide', {}); epgErr = ''; group = ALL; gi = 0; build(); filter(); resume();
  var u = epgUrl || r.tvg, my = token;
  if (u) load(u, function (er, x) { if (my !== token) return; if (er || !takeEpg(x)) { epgErr = T('epgFail') + (er ? ': ' + er : ''); showInfo(); } });
  return true;
}
function start() {
  var my = ++token, saved = get('text', '');
  if (!cfg.url) { if (saved && setText(saved, cfg.epg)) return; sent = false; all = join([]); epg = get('guide', {}); build(); filter(); resume(); if (!all.length) msg(T('noPl')); if (cfg.epg) { var u0 = cfg.epg; load(u0, function (er, x) { if (my === token && !er) takeEpg(x); }); } return; }
  msg(T('loadPl'));
  load(cfg.url, function (er, t) {
    if (my !== token) return;
    if (!er && setText(t, cfg.epg)) { put('text', t); return; }
    if (saved && setText(saved, cfg.epg)) return;
    sent = false; all = join([]); build(); filter(); epgErr = er ? T('plFail') + ': ' + er : T('bad'); showInfo(); toast(epgErr);
  });
}
function build() {
  var seen = {}, box = $('groups'); groups = show18 ? [ALL, OFTEN, RECENT, ADULT] : [ALL, OFTEN, RECENT];
  all.forEach(function (c) { if (!is18(c) && !seen['$' + c.g]) { seen['$' + c.g] = 1; groups.push(c.g); } });
  box.innerHTML = '';
  groups.forEach(function (g, i) { var d = document.createElement('div'); d.className = 'g'; d.textContent = gname(g); d.onclick = function () { pick(i); }; box.appendChild(d); });
}
/* 18+: qo'lda qo'shilganlar va guruh nomi kattalarga tegishli kanallar; boshqa bo'lim va qidiruvda ko'rinmaydi */
function is18(c) { var a = adult[c.u]; return a === undefined ? /(^|[^a-z])(xxx|adults?|porn\w*|erotic\w*)([^a-z]|$)|18\s*\+|\+\s*18|взросл|эроти|kattalar/i.test(c.g) : !!a; }
function set18(c, on) {
  adult[c.u] = on ? 1 : 0; put('adult', adult); sent = false; var g = group; build(); gi = Math.max(0, groups.indexOf(g)); group = groups[gi];
  if (playing === c) unplay(); filter();
}
function unplay() { endScan(); if (main) { main.close(); main = null; } playing = null; $('stage').className = ''; full = drawer = dgs = false; home = true; cls(); showInfo(); sync(); }
function pick(i) {
  if (groups[i] === ADULT && !open18) { pin(function () { open18 = true; pick(groups.indexOf(ADULT)); }); return; }
  if (groups[i] !== ADULT) { open18 = false; if (playing && is18(playing)) unplay(); old = null; }
  gi = i; group = groups[i]; ci = 0; if (dgs) { dgs = false; zone = 'list'; cls(); sync(); filter(); if (!playing || view.indexOf(playing) < 0) ci = 0; centre(); return; } $('list').scrollTop = 0; filter(); }
/* ---- Oxirgi ko'rilgan 10 ta kanal: 5 soniyadan ko'p ko'rilgani yoziladi, 18+ yozilmaydi ---- */
var recent = get('recent', []), seenT = 0;
function byUrl(u) { for (var i = 0; i < all.length; i++) if (all[i].u === u) return all[i]; return null; }
function seen(u) {
  var c = byUrl(u); if (!c || is18(c)) return;
  recent = [u].concat(recent.filter(function (x) { return x !== u; })).slice(0, 10); put('recent', recent);
}
/* ---- Sevimli bekat: so'nggi 3 kunda jami 15 daqiqadan ko'p ko'rilganlar ----
   watch[havola][soat] = shu soatda ko'rilgan soniyalar; 72 soatdan eskisi o'chadi */
var watch = get('watch', {}), NEED = 15 * 60;
function addTime(u, hour, sec) {
  var c = byUrl(u); if (!c || is18(c) || !(sec > 0)) return;
  var w = watch[u] = watch[u] || {}; w[hour] = Math.min(3600, (w[hour] || 0) + sec);
}
function saveTime() {
  var old = Math.floor(Date.now() / 36e5) - 72, u, h, any;
  for (u in watch) { any = false; for (h in watch[u]) if (+h <= old) delete watch[u][h]; else any = true; if (!any) delete watch[u]; }
  put('watch', watch);
}
function watched(u) { var n = 0, h, old = Math.floor(Date.now() / 36e5) - 72; for (h in watch[u]) if (+h > old) n += watch[u][h]; return n; }
setInterval(function () {
  if (!playing || scan || v.paused || v.readyState < 3 || document.hidden) return;
  addTime(playing.u, Math.floor(Date.now() / 36e5), 10); saveTime();
}, 10000);
function filter() {
  var q = $('q').value.trim().toLowerCase();
  view = all.filter(function (c) { return is18(c) === (group === ADULT) && (group === ALL || group === ADULT || c.g === group) && (!q || c.n.toLowerCase().indexOf(q) >= 0 || nowText(c).toLowerCase().indexOf(q) >= 0); });
  if (group === OFTEN) view = Object.keys(watch).filter(function (u) { return watched(u) > NEED; }).sort(function (a, b) { return watched(b) - watched(a); })
    .map(byUrl).filter(function (c) { return c && !is18(c) && (!q || c.n.toLowerCase().indexOf(q) >= 0); });
  if (group === RECENT) view = recent.map(byUrl).filter(function (c) { return c && !is18(c) && (!q || c.n.toLowerCase().indexOf(q) >= 0); });
  if (playing && view.indexOf(playing) >= 0) ci = view.indexOf(playing);
  if (ci >= view.length) ci = Math.max(0, view.length - 1);
  msg(!all.length || view.length ? '' : group === RECENT && !q ? T('recNo') : group === OFTEN && !q ? T('oftNo') : group === ADULT && !q ? T('no18') : T('none'));
  draw();
}
var logos = {};
function logo(el, c) {
  var h = 0, i; for (i = 0; i < c.n.length; i++) h = (h * 31 + c.n.charCodeAt(i)) % 360;
  var ok = logos[c.l];
  if (ok === 1) { el.style.backgroundColor = '#eef4fa'; el.style.backgroundImage = 'url("' + c.l.replace(/["\\\n]/g, encodeURIComponent) + '")'; return; }
  el.style.backgroundColor = 'hsl(' + h + ',55%,36%)';
  var w = c.n.replace(/[^\wа-яёўқғҳәіңөүұһӣӯҷăâîșț ]/gi, '').trim().split(/\s+/); el.textContent = ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase();
  if (ok === undefined && /^https?:/i.test(c.l)) { logos[c.l] = 0; var im = new Image(); im.onload = function () { logos[c.l] = 1; later(); }; im.src = c.l; }
}
/* Faqat ko'rinadigan qatorlar chiziladi: 10 000+ kanal ham sekinlashtirmaydi */
function draw() {
  var L = $('list'), pad = $('pad'), W = L.clientWidth;
  var G2 = grid && !drawer; cols = G2 ? Math.max(2, Math.floor(W / (isTv ? 290 : 145))) : 1; RH = G2 ? (isTv ? 262 : 142) : ROW;
  pad.style.height = Math.ceil(view.length / cols) * RH + 'px';
  var a = Math.max(0, Math.floor(L.scrollTop / RH) - 2) * cols, b = Math.min(view.length, a + (Math.ceil(L.clientHeight / RH) + 5) * cols);
  pad.innerHTML = '';
  for (var i = a; i < b; i++) (function (c, i) {
    var r = document.createElement('div'), foc = kb && zone === 'list' && i === ci, p = shows(c, 1)[0];
    r.className = 'c' + (G2 ? ' k' : '') + (c === playing ? ' now' : '') + (foc && !star ? ' f' : ''); r.style.top = Math.floor(i / cols) * RH + 'px'; if (G2) { r.style.left = i % cols * 100 / cols + '%'; r.style.width = 100 / cols + '%'; }
    r.innerHTML = '<span class="l"></span><div class="t"><div class="n"><i></i><span></span></div><div class="e"></div></div><span class="s m"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M10 3h4v4h-4zM10 10h4v4h-4zM10 17h4v4h-4z"/></svg></span>';
    var k = r.children, n = k[1].firstChild; logo(k[0], c);
    n.firstChild.textContent = c.num; n.lastChild.textContent = c.n; k[1].children[1].textContent = (group === OFTEN ? T('mins').replace('#', Math.round(watched(c.u) / 60)) + (p ? ' • ' : '') : '') + (p ? p[2] : group === OFTEN ? '' : c.w ? T('site') : gname(c.g));
    if (p) { var g = document.createElement('div'); g.className = 'pg'; g.innerHTML = '<i></i>'; g.firstChild.style.width = pct(p); k[1].appendChild(g); }
    k[2].className = 's m' + (foc && star ? ' f' : '');
    k[2].onclick = function (e) { e.stopPropagation(); ci = i; menu(c); }; r.oncontextmenu = function (e) { e.preventDefault(); ci = i; menu(c); };
    r.onclick = function () { if (!c.w) land(); tap(i); };
    pad.appendChild(r);
  })(view[i], i);
  var G = $('groups').children;
  for (i = 0; i < G.length; i++) G[i].className = 'g' + (groups[i] === group ? ' on' : '') + (kb && zone === 'groups' && i === gi ? ' f' : '');
}
var raf = 0;
function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; draw(); }); }
$('list').onscroll = later; window.addEventListener('resize', later);
function tick() { $('clock').textContent = hm(Date.now()); showInfo(); if (!full || drawer) draw(); }
setInterval(tick, 20000);
$('q').oninput = function () { ci = 0; $('list').scrollTop = 0; filter(); };

/* ---- Yotiq holat: brauzer buni faqat to'liq ekranda ruxsat etadi ---- */
var landed = false, touch = navigator.maxTouchPoints > 0 && !kb && !N && !isIos;
$('rot').hidden = !touch;
function goLand() {
  var d = document.documentElement; if (!d.requestFullscreen) return;
  d.requestFullscreen().then(function () { return screen.orientation.lock('landscape'); })['catch'](function () {});
}
function land() { if (touch && !landed) { landed = true; if (!document.fullscreenElement) goLand(); } }
$('rot').onclick = function () { landed = true; if (document.fullscreenElement) document.exitFullscreen(); else goLand(); };

/* ---- Pleyer ---- */
var blocked = false, why = '';
document.addEventListener('securitypolicyviolation', function (e) { if (/connect|media|default/.test(e.effectiveDirective || e.violatedDirective || '')) blocked = true; });
var v = $('v'), main = null, playing = null, idle = 0, old = null, scan = null;
var DUAL = !isTizen && !isWebos; /* LG va Samsung odatda bir vaqtda bitta videoni ochadi */
var want = get('sub', ''), natFirst = isIos || (isTv && !want); /* qaysi usul ishlasa, keyingi kanal o'shandan boshlanadi */
/* Telefonning "orqaga" tugmasi: har bosishda bitta qadam yopiladi */
var hn = 0, st = 0;
function vis(i) { return !$(i).hidden; }
function depth() { return (home ? 0 : 1) + (full ? 1 : 0) + (scan || drawer ? 1 : 0) + (dgs ? 1 : 0) + (vis('set') || vis('thm') || vis('lng') || vis('abt') || vis('menu') || vis('pin') || vis('phone') ? 1 : 0) + (sub ? 1 : 0); }
var sub = false; /* Sozlamalar ichidan ochilgan bo'lim: yopilganda sozlamalarga qaytadi */
function sync() {
  if (N || isTv) return; clearTimeout(st);
  st = setTimeout(function () { var d = depth(); try { if (d < hn) { history.go(d - hn); hn = d; } while (hn < d) history.pushState({ d: ++hn }, ''); } catch (e) {} }, 0);
}
window.addEventListener('popstate', function (e) { hn = (e.state && e.state.d) || 0; for (var i = 0; i < 6 && depth() > hn; i++) back(); });
function cls() { app.className = (home ? 'home ' : '') + (full ? 'full ' : '') + (full && dim ? 'idle ' : '') + (drawer ? 'drawer ' : '') + (dgs ? 'dgs' : ''); if (drawer) { $('dg').textContent = '‹ ' + T(dgs ? 'chans' : 'groups'); $('dn').textContent = dgs ? T('groups') : gname(group); }; }
/* To'liq ekranda kanallar ro'yxati */
function openList() { if (!full) return; endScan(); drawer = true; star = 0; cls(); sync(); centre(); }
function openGroups() { dgs = true; zone = 'groups'; gi = Math.max(0, groups.indexOf(group)); cls(); sync(); draw(); showGroup(); }
function closeGroups() { dgs = false; zone = 'list'; gi = Math.max(0, groups.indexOf(group)); cls(); sync(); centre(); }
function showGroup() { var g = $('groups').children[gi], G = $('groups'); if (g) G.scrollTop = g.offsetTop - G.clientHeight / 2; }
$('dg').onclick = function () { if (dgs) closeGroups(); else openGroups(); this.blur(); };
function closeList() { drawer = dgs = false; zone = 'list'; star = 0; if (playing && view.indexOf(playing) >= 0) ci = view.indexOf(playing); wake(); sync(); }
function centre() { draw(); $('list').scrollTop = ci * RH - $('list').clientHeight / 2 + RH / 2; draw(); }
function goHome() { unplay(); if (group === RECENT || group === OFTEN) { ci = 0; filter(); } focusRow(); }
/* Bitta oqimni ochadi: tug'ma pleyer, hls.js va Xtream HLS variantini navbat bilan sinaydi */
function stream(vid, c, ok, bad) {
  var h = null, mt = null, timer = 0, closed = false, tries = [], self = { hls: null }, can = window.Hls && Hls.isSupported(), nat = false;
  var m = /^(https?:\/\/[^\/]+)\/(?:live\/)?([^\/]+)\/([^\/]+)\/(\d+)(?:\.ts)?$/.exec(c.u);
  function add(url) {
    /* Kompyuterda .ts oqimlarni mpegts.js ochadi */
    if (!/\.(m3u8?|mp4|mkv|webm|mp3|aac|mpd)(\?|$)/i.test(url) && window.mpegts && mpegts.isSupported()) { tries.push([url, 'ts'], [url, false], [url, true]); return; }
    var hl = /\.m3u8?(\?|$)/i.test(url), first = !can || natFirst || !hl;
    tries.push([url, first]); if (can || !first) tries.push([url, !first]);
  }
  add(c.u); if (m) add(m[1] + '/live/' + m[2] + '/' + m[3] + '/' + m[4] + '.m3u8');
  function clean() { clearTimeout(timer); if (h) { h.destroy(); h = self.hls = null; } if (mt) { mt.destroy(); mt = null; } vid.onerror = null; vid.removeAttribute('src'); vid.load(); }
  function good() { if (closed) return; clearTimeout(timer); if (/\.m3u8?(\?|$)/i.test(c.u)) natFirst = nat; ok(); }
  function attempt() {
    clean(); var t = tries.shift(); if (!t) { bad(); return; }
    var url = t[0], dead = false; nat = t[1];
    function fail() { if (dead || closed) return; dead = true; attempt(); }
    timer = setTimeout(fail, 12000);
    if (nat === 'ts') {
      nat = false; mt = mpegts.createPlayer({ type: 'mpegts', isLive: true, url: url }, { enableWorker: false, autoCleanupSourceBuffer: true });
      mt.on(mpegts.Events.ERROR, function (a, b) { if (vid === v) why = String(b); fail(); }); mt.attachMediaElement(vid); mt.load();
    } else if (!nat) {
      var rec = 0; h = self.hls = new Hls(vid === v ? { renderTextTracksNatively: false } : { startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 6 });
      if (vid === v) wireSubs(h);
      h.loadSource(url); h.attachMedia(vid);
      h.on(Hls.Events.ERROR, function (_, d) { if (!d.fatal) return; if (vid === v) why = d.details + (d.response && d.response.code ? ' ' + d.response.code : ''); if (d.type === 'mediaError' && rec++ < 2) h.recoverMediaError(); else fail(); });
    } else { vid.onerror = function () { if (vid === v && !why && vid.error) why = 'video ' + vid.error.code; fail(); }; vid.src = url; }
    var p = vid.play(); if (p && p['catch']) p['catch'](function () {});
  }
  vid.addEventListener('playing', good); vid.addEventListener('loadeddata', good);
  self.close = function () { if (closed) return; closed = true; vid.removeEventListener('playing', good); vid.removeEventListener('loadeddata', good); clean(); };
  attempt(); return self;
}
/* ---- Titr: kanal o'zi yuborgan titrlar (WebVTT, CEA-608) ---- */
var subs = [], cur = -1, cues = {}, subHls = null;
function subReset(h) { subs = []; cur = -1; cues = {}; subHls = h || null; $('cap').textContent = ''; }
function subLabel(t) { return t.name || (t.lang || '').toUpperCase() || T('cc') + ' ' + (subs.indexOf(t) + 1); }
function subId(t) { return t.lang || t.name; }
function subPick(i, save) {
  cur = i; $('cap').textContent = ''; var t = subs[i];
  if (save) { want = t ? subId(t) : ''; put('sub', want); }
  if (subHls) subHls.subtitleTrack = t && t.h !== undefined ? t.h : -1;
  else subs.forEach(function (x, k) { x.tt.mode = k === i ? 'hidden' : 'disabled'; });
}
function subAuto() { if (cur >= 0) return; for (var i = 0; want && i < subs.length; i++) if (subId(subs[i]) === want) { subPick(i); return; } if (subHls) subHls.subtitleTrack = -1; }
function wireSubs(h) {
  subReset(h); var E = Hls.Events;
  h.on(E.SUBTITLE_TRACKS_UPDATED, function (_, d) {
    if (h !== subHls) return; subs = d.subtitleTracks.map(function (t, i) { return { h: i, key: t.default ? 'default' : 'subtitles' + i, lang: t.lang || '', name: t.name || '' }; }).concat(subs.filter(function (t) { return t.cc; })); cur = -1; subAuto(); });
  h.on(E.NON_NATIVE_TEXT_TRACKS_FOUND, function (_, d) {
    if (h !== subHls) return; d.tracks.forEach(function (t) { if (t.kind === 'captions' && !subs.some(function (x) { return x.cc === t._id; })) { subs.push({ cc: t._id, key: t._id, lang: '', name: t.label || 'CC' }); subAuto(); } }); });
  h.on(E.CUES_PARSED, function (_, d) {
    /* hls.js bir marta yuklagan bo'lakni qayta bermaydi, shuning uchun tanlanmagan til ham saqlanadi */
    if (h === subHls) cues[d.track] = (cues[d.track] || []).filter(function (q) { return q.endTime > v.currentTime - 20; }).concat(d.cues); });
}
function nativeSubs() {
  if (subHls || !main || main.hls) return;
  var L = v.textTracks || [], i, n = [];
  for (i = 0; i < L.length; i++) if (L[i].kind === 'subtitles' || L[i].kind === 'captions') n.push({ tt: L[i], lang: L[i].language || '', name: L[i].label || '' });
  if (n.length !== subs.length) { subs = n; cur = -1; subAuto(); }
}
v.addEventListener('timeupdate', function () {
  nativeSubs(); var t = subs[cur], A = !t ? [] : t.tt ? t.tt.activeCues || [] : cues[t.key] || [], out = [], i, x;
  for (i = 0; i < A.length; i++) if (A[i].startTime <= v.currentTime && A[i].endTime > v.currentTime) { x = unxml((A[i].text || '').replace(/<[^>]*>/g, '')).trim(); if (x && out.indexOf(x) < 0) out.push(x); }
  x = out.join('\n'); if ($('cap').textContent !== x) $('cap').textContent = x;
});
function subMenu() {
  if (!subs.length) {
    var c = playing; /* tug'ma pleyer titrlarni bermasa, hls.js bilan bir marta qayta ochib ko'ramiz */
    if (!c.cc && main && !main.hls && !isIos && window.Hls && Hls.isSupported() && /\.m3u8?(\?|$)/i.test(c.u)) {
      c.cc = 1; natFirst = false; openMain(c, function () { if (c.cc > 1) return; c.cc = 2; setTimeout(function () { if (playing === c && full && !vis('menu') && !drawer) subMenu(); }, 1200); }); return;
    }
    choose(T('ccNo'), []); return;
  }
  choose(T('cc'), [[T('ccOff'), function () { subPick(-1, true); }, cur < 0]].concat(subs.map(function (t, i) { return [subLabel(t), function () { subPick(i, true); }, i === cur]; })));
}
function openMain(c, ok) {
  if (main) main.close(); subReset(); why = ''; $('err').textContent = T('load'); $('stage').className = 'play'; label('auto');
  main = stream(v, c, function () { $('err').textContent = v.paused ? T('tap') : ''; if (ok) ok(); },
    function () { $('err').textContent = blocked ? T('block') : T('fail') + (why ? ' (' + why + ')' : ''); wake(); if (scan && !DUAL) setTimeout(function () { if (scan) peek(); }, 0); });
}
function label(x) { if ($('qual')) $('qual').lastChild.textContent = T('qual') + ': ' + (x === 'auto' ? T('auto') : x); }
/* 1-bosish: yon oynada ko'rsatish. 2-bosish: to'liq ochish */
function tap(i) { if (view[i] && view[i].w) { ci = i; put('last', { u: view[i].u, g: group }); if (main && !DUAL) unplay(); else if (playing) v.pause(); draw(); site(view[i]); return; } if (drawer) { if (view[i] === playing) closeList(); else { show(i); if (kb) closeList(); } return; } if (!home && playing && view[i] === playing) { enter(); return; } if (home) { home = false; cls(); sync(); } show(i); focusRow(); }
function show(i) {
  var c = view[i]; if (!c || c.w) return; ci = i; endScan(); if (playing && playing !== c) old = playing;
  playing = c; if (!is18(c)) put('last', { u: c.u, g: group }); openMain(c, function () { clearTimeout(seenT); seenT = setTimeout(function () { if (playing === c) seen(c.u); }, 5000); }); showInfo(); draw(); if (full) wake();
}
function enter() {
  if (!playing) return;
  if (N) {
    if (!sent) { sent = true; N.setAll(JSON.stringify(all.filter(function (x) { return !is18(x) && !x.w; }).map(function (x) { return { n: x.n, u: x.u, g: gname(x.g), k: x.num }; }))); }
    var a = Math.max(0, ci - 250); if (main) { main.close(); main = null; }
    var L = view.slice(a, ci + 250).filter(function (x) { return !x.w; });
    N.play(JSON.stringify(L.map(function (x) { return { n: x.n, u: x.u, k: x.num, e: shows(x, 3).filter(Boolean) }; })), L.indexOf(playing), JSON.stringify({ q: T('qual'), swipe: T('swipe'), peek: T('peek'), chans: T('chans'), groups: T('groups'), none: T('none'), all: T('all'), cur: gname(group), fail: T('fail') })); return;
  }
  full = true; sync(); if (touch && !get('swiped', false)) { put('swiped', true); toast(T('swipe'), 3500); } showInfo(); wake(); if (v.paused) v.play();
}
function leave() { endScan(); full = drawer = dgs = false; clearTimeout(idle); cls(); sync(); focusRow(); }
function wake() { if (!full) return; dim = false; cls(); clearTimeout(idle); idle = setTimeout(function () { dim = true; cls(); }, 4500); }
function step(d) { endScan(); for (var k = 1, i; k <= view.length; k++) { i = ((ci + d * k) % view.length + view.length) % view.length; if (!view[i].w) { show(i); return; } } }
function recall() { var i = old ? view.indexOf(old) : -1; if (i >= 0) show(i); }
function showInfo() {
  var c = playing, P = c ? shows(c, 6) : [], p = P[0];
  if (!c) { $('err').textContent = T('pick'); $('in').textContent = $('ie').textContent = $('up').innerHTML = ''; $('tip').textContent = epgErr; $('ip').parentNode.hidden = true; return; }
  $('pn').textContent = $('in').textContent = c.num + '. ' + c.n;
  $('pe').textContent = $('ie').textContent = p ? hm(p[0]) + '–' + hm(p[1]) + '  ' + p[2] : gname(c.g);
  $('pp').style.width = $('ip').style.width = pct(p); $('pp').parentNode.hidden = $('ip').parentNode.hidden = !p;
  $('up').innerHTML = ''; P.slice(1).forEach(function (x) { var d = document.createElement('div'), t = document.createElement('time'); t.textContent = hm(x[0]); d.appendChild(t); d.appendChild(document.createTextNode(x[2])); $('up').appendChild(d); });
  $('tip').textContent = T('again') + (P.length ? '' : '. ' + (epgErr || T('noEpg')));
}

/* ---- Ko'rib chiqish: qo'shni kanallar 3 soniyadan ---- */
function endScan() { if (!scan) return; clearTimeout(scan.t); if (scan.s) scan.s.close(); scan = null; $('pip').hidden = true; sync(); }
function preview(d) { if (!playing || !view.some(function (c, i) { return i !== ci && !c.w; })) return; if (!scan) scan = { i: ci }; scan.d = d; scan.n = 0; peek(); sync(); }
function peek() {
  var me = scan; clearTimeout(me.t); if (me.s) { me.s.close(); me.s = null; }
  do me.i = (me.i + me.d + view.length) % view.length; while (me.i === ci || view[me.i].w);
  if (me.n++ >= 20) { cancelScan(); return; }
  var c = view[me.i], mark = me.i, shown = false;
  $('pip').hidden = false; $('pip').className = DUAL ? '' : 'solo';
  $('pt').textContent = c.num + '. ' + c.n; $('ph').textContent = nowText(c) || T(isTv ? 'goTv' : 'go');
  function next() { if (scan === me && me.i === mark) peek(); }
  function ok() { if (scan !== me || me.i !== mark || shown) return; shown = true; clearTimeout(me.t); me.t = setTimeout(next, 3000); }
  me.t = setTimeout(next, 8000);
  if (DUAL) { $('pv').muted = true; me.s = stream($('pv'), c, ok, function () { setTimeout(next, 300); }); } else openMain(c, ok);
}
function cancelScan() { endScan(); if (!DUAL && playing) openMain(playing); }
function takeScan() { var i = scan.i; endScan(); show(i); }
$('pip').onclick = function (e) { e.stopPropagation(); if (scan) takeScan(); };

$('stage').onclick = function (e) {
  var b = e.target; while (b && b !== this && !(b.getAttribute && b.getAttribute('data-a'))) b = b.parentNode;
  var a = b && b !== this ? b.getAttribute('data-a') : '';
  if (!full) { if (playing) { land(); enter(); } return; }
  if (drawer) { closeList(); return; }
  if (!a) { if (v.paused) v.play(); if (!dim) { dim = true; cls(); clearTimeout(idle); } else wake(); return; }
  wake();
  if (a === 'back') leave(); else if (a === 'list') openList(); else if (a === 'prev') step(-1); else if (a === 'next') step(1);
  else if (a === 'cc') subMenu();
  else if (a === 'peek') { if (scan) cancelScan(); else preview(1); }
  else if (a === 'vol') mute();
  else if (a === 'fs' && isPc) screenFull();
  else if (a === 'fs') { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) goLand(); else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }
  else if (a === 'q' && main && main.hls && main.hls.levels.length > 1) {
    var hls = main.hls, n = hls.autoLevelEnabled ? 0 : hls.currentLevel + 1; if (n >= hls.levels.length) n = -1;
    hls.currentLevel = n; label(n < 0 ? 'auto' : hls.levels[n].height ? hls.levels[n].height + 'p' : Math.round(hls.levels[n].bitrate / 1000) + 'k');
  }
};
$('stage').onmousemove = function (e) { if (e.movementX || e.movementY) wake(); };

/* ---- Svayp: chapga yoki tepaga - keyingi, o'ngga yoki pastga - oldingi kanal ---- */
var sx = 0, sy = 0, sAt = 0;
$('stage').addEventListener('touchstart', function (e) {
  var t = e.touches[0]; sAt = 0;
  if (!playing || drawer || e.touches.length > 1 || $('bar').contains(e.target) || $('pip').contains(e.target)) return;
  sx = t.clientX; sy = t.clientY; sAt = Date.now();
  if (full && (sx < 24 || sx > window.innerWidth - 24 || sy < 24)) sAt = 0; /* chetdagi svayp telefonning o'z imo-ishorasi */
});
$('stage').addEventListener('touchend', function (e) {
  if (!sAt || Date.now() - sAt > 700) return; sAt = 0;
  var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy), d = 0;
  if (ax > 60 && ax > ay * 1.5) d = dx < 0 ? 1 : -1; else if (full && ay > 60 && ay > ax * 1.5) d = dy < 0 ? 1 : -1;
  if (!d) return; if (e.cancelable) e.preventDefault(); /* bosish deb hisoblanmasin */
  step(d); if (!full) focusRow();
});

/* ---- Oxirgi kanal ---- */
var resumed = false;
function locate() { var u = (N && N.last()) || get('last', {}).u; for (var i = 0; u && i < view.length; i++) if (view[i].u === u) { ci = i; focusRow(); return true; } return false; }
function resume() {
  if (resumed) return; resumed = true;
  var g = groups.indexOf(get('last', {}).g); if (g > 0 && groups[g] !== ADULT) pick(g);
  if (!locate() && g > 0) { pick(0); locate(); }
}
if (N) document.addEventListener('visibilitychange', function () {
  if (!document.hidden && N.seen) {
    try { JSON.parse(N.seen()).forEach(seen); } catch (e) {}
    try { var W = JSON.parse(N.watched()), u, h; for (u in W) for (h in W[u]) addTime(u, h, W[u][h]); saveTime(); } catch (e) {}
  }
  if (document.hidden) { if (main) { main.close(); main = null; } } else if (playing && !view[ci].w) { if (!locate() && group !== ADULT) { pick(0); locate(); } show(ci); }
});

/* ---- Sozlamalar ---- */
function openSet() { $('url').value = cfg.url; $('epg').value = cfg.epg; $('set').hidden = false; $('bpin').hidden = !get('pin', ''); sync(); $('mlang').focus(); }
function closeSet() { $('set').hidden = true; sync(); if (document.activeElement) document.activeElement.blur(); zone = 'list'; draw(); }
function fix(s) { s = s.trim(); return s && !/^[a-z]+:\/\//i.test(s) ? 'http://' + s : s; }
$('bset').onclick = openSet; $('close').onclick = closeSet;
$('save').onclick = function () {
  var u = fix($('url').value), g = fix($('epg').value), same = u === cfg.url && g === cfg.epg; if (u !== cfg.url && u) put('text', '');
  if (g !== cfg.epg) put('guide', {}); cfg = { url: u, epg: g }; put('cfg', cfg); closeSet(); if (!same || !all.length) start();
};
function local(t) {
  if (/<tv[\s>]/i.test(t.slice(0, 3000))) { closeSet(); epgErr = takeEpg(t) ? '' : T('epgFail'); showInfo(); return; }
  cfg = { url: '', epg: fix($('epg').value) }; put('cfg', cfg); token++; closeSet(); if (setText(t, cfg.epg)) put('text', t); else { toast(T('bad')); start(); }
}
$('demo').onclick = function () {
  local('#EXTM3U\n#EXTINF:-1 group-title="Test",Mux\nhttps://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8\n#EXTINF:-1 group-title="Test",Apple\nhttps://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8\n');
};
$('bfile').hidden = isTv; $('bfile').onclick = function () { $('file').click(); };
$('file').onchange = function () { var f = this.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { gunzip(r.result, function (e, t) { if (e) { closeSet(); msg(e); } else local(t); }); }; r.readAsArrayBuffer(f); this.value = ''; };

/* ---- Ko'rinish: plitka yoki ro'yxat ---- */
$('bview').onclick = function () { grid = !grid; put('grid', grid); star = 0; words(); focusRow(); };

/* ---- Mavzular bo'limi ---- */
function openSub(id, inSet) { sub = inSet; if (inSet) $('set').hidden = true; $(id).hidden = false; sync(); var o = $(id).querySelector('.on'); if (o) o.focus(); }
function closeSub() { var s = sub; sub = false; hide(vis('thm') ? 'thm' : vis('lng') ? 'lng' : 'abt'); if (s) openSet(); }
$('bth').onclick = function () { openSub('thm', false); };
$('mtheme').onclick = function () { openSub('thm', true); }; $('mlang').onclick = function () { openSub('lng', true); };
$('mabout').onclick = function () { openSub('abt', true); $('abc').focus(); };
$('thc').onclick = $('lnc').onclick = $('abc').onclick = closeSub;
$('thm').onclick = $('lng').onclick = $('abt').onclick = function (e) { if (e.target === this) closeSub(); };

/* ---- Telefondan kiritish (Android TV): televizor uy tarmog'ida vaqtincha sahifa ochadi ---- */
function closePhone() { N.unshare(); hide('phone'); openSet(); }
$('phx').onclick = closePhone;
$('bphone').onclick = function () {
  var u = N.share(JSON.stringify({ title: 'UZBEKIPTV', url: T('url'), epg: T('epg'), file: T('fileP'), send: T('send'), sent: T('sent'), lang: LANGS[li][0] }));
  if (!u) { toast(T('noNet')); return; }
  var q = qrcode(0, 'M'); q.addData(u); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
  $('pht').textContent = T('phoneHow'); $('phu').textContent = u; $('set').hidden = true; $('phone').hidden = false; sync(); $('phx').focus();
};
window.phoneData = function (id) {
  var d; try { d = JSON.parse(N.take(id)); } catch (e) { return; }
  N.unshare(); hide('phone'); $('url').value = d.url || cfg.url; $('epg').value = d.epg || cfg.epg;
  if (d.text) local(d.text); else $('save').onclick(); toast(T('sent'));
};

/* ---- Raqam bilan kanal tanlash ---- */
var num = '', numT = 0;
function numKey(d) {
  if (num.length < 5) num += d; clearTimeout(numT); numT = setTimeout(numGo, 1500);
  var c = byNum(+num); $('num').innerHTML = '<b></b><span></span>'; $('num').firstChild.textContent = num; $('num').lastChild.textContent = c ? c.n : ''; $('num').hidden = false;
}
function byNum(n) { for (var i = 0; i < all.length; i++) if (all[i].num === n) return is18(all[i]) && group !== ADULT ? null : all[i]; return null; }
function numGo() {
  var c = byNum(+num); num = ''; $('num').hidden = true; if (!c) { toast(T('none'), 2500); return; }
  if (view.indexOf(c) < 0) { $('q').value = ''; pick(0); }
  var i = view.indexOf(c); if (i < 0) return; zone = 'list'; star = 0;
  if (full) { if (drawer) closeList(); show(i); } else { ci = i; focusRow(); if (home || playing !== c) tap(i); }
}

/* ---- Kanal menyusi ---- */
function hide(i) { $(i).hidden = true; if (document.activeElement) document.activeElement.blur(); zone = dgs ? 'groups' : 'list'; sync(); draw(); }
function choose(title, items) {
  var B = $('mbox'), f = null; B.innerHTML = '<b></b>'; B.firstChild.textContent = title;
  items.concat([[T('close')]]).forEach(function (x) { var b = document.createElement('button'); b.textContent = x[0]; if (x[2]) { b.className = 'on'; f = b; } b.onclick = function () { hide('menu'); if (x[1]) x[1](); }; B.appendChild(b); });
  $('menu').hidden = false; sync(); (f || B.children[1]).focus();
}
function menu(c) {
  var L = [];
  if (group === OFTEN) L.push([T('recDel'), function () { delete watch[c.u]; saveTime(); filter(); }]);
  if (group === RECENT) L.push([T('recDel'), function () { recent = recent.filter(function (x) { return x !== c.u; }); put('recent', recent); filter(); }], [T('recClr'), function () { recent = []; put('recent', recent); filter(); }]);
  if (is18(c)) L.push([T('del18'), function () { set18(c, false); }]);
  else if (show18) L.push([T('add18'), function () { if (get('pin', '')) set18(c, true); else pin(function () { set18(c, true); }); }]);
  choose(c.n, L);
  $('mbox').lastChild.focus(); /* tasodifiy ikkinchi OK hech narsani o'zgartirmasin */
}
$('menu').onclick = function (e) { if (e.target === this) hide('menu'); };

/* ---- PIN: bolalardan himoya, shifrlash emas ---- */
var pinCb = null, pinStep = '', code = '', first = '', bad = 0, until = 0;
function hash(x) { var h = 2166136261, i, r; for (r = 0; r < 500; r++) for (i = 0; i < x.length; i++) h = Math.imul ? Math.imul(h ^ x.charCodeAt(i), 16777619) : ((h ^ x.charCodeAt(i)) * 403) | 0; return 'h' + (h >>> 0); }
function pin(cb, renew) { pinCb = cb; pinStep = get('pin', '') && !renew ? 'ask' : 'new'; code = first = ''; $('pin').hidden = false; dots(); sync(); $('keys').children[0].focus(); }
function dots(m) { $('pmsg').textContent = m || T(pinStep === 'ask' ? 'pinAsk' : pinStep === 'new' ? 'pinNew' : 'pinRep'); var D = $('dots').children; for (var i = 0; i < 4; i++) D[i].className = i < code.length ? 'on' : ''; }
function digit(d) {
  if (d === '<') { code = code.slice(0, -1); dots(); return; }
  if (Date.now() < until) { dots(T('pinWait')); return; }
  if (code.length < 4) code += d; dots(); if (code.length < 4) return;
  var x = code; code = '';
  if (pinStep === 'ask') { if (hash(x) !== get('pin', '')) { if (++bad >= 5) { bad = 0; until = Date.now() + 30000; } dots(until > Date.now() ? T('pinWait') : T('pinBad')); return; } bad = 0; }
  else if (pinStep === 'new') { first = x; pinStep = 'rep'; dots(); return; }
  else { if (x !== first) { pinStep = 'new'; dots(T('pinDiff')); return; } put('pin', hash(x)); }
  var f = pinCb; hide('pin'); if (f) f();
}
['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', '<'].forEach(function (d) {
  var b = document.createElement('button'); b.textContent = d === 'x' ? '✕' : d === '<' ? '←' : d; b.onclick = function () { if (d === 'x') hide('pin'); else digit(d); }; $('keys').appendChild(b); });
/* O'chirilganda bo'lim ko'rinmaydi, kanallari ham yashirin qoladi; yoqish uchun PIN kerak */
$('b18').onclick = function () {
  function flip() { show18 = !show18; put('show18', show18); open18 = false; if (group === ADULT) { if (playing) unplay(); group = ALL; } var g = group; build(); gi = Math.max(0, groups.indexOf(g)); group = groups[gi]; words(); filter(); }
  if (show18 || !get('pin', '')) flip(); else { closeSet(); pin(function () { flip(); openSet(); }); }
};
$('bpin').onclick = function () { closeSet(); pin(function () { pin(null, true); }); };

/* ---- Pult ---- */
function focusRow() {
  draw(); var L = $('list'), y = Math.floor(ci / cols) * RH;
  if (y < L.scrollTop) L.scrollTop = y; else if (y + RH > L.scrollTop + L.clientHeight) L.scrollTop = y + RH - L.clientHeight;
  draw();
}
function back() {
  if (vis('phone')) { closePhone(); return true; }
  if (vis('thm') || vis('lng') || vis('abt')) { closeSub(); return true; }
  if (vis('pin')) { hide('pin'); return true; }
  if (vis('menu')) { hide('menu'); return true; }
  if (!$('set').hidden) { closeSet(); return true; }
  if (scan) { cancelScan(); return true; }
  if (dgs) { closeGroups(); return true; }
  if (drawer) { closeList(); return true; }
  if (full) { leave(); return true; }
  if (zone === 'top') { document.activeElement.blur(); zone = 'list'; draw(); return true; }
  if (!home) { goHome(); return true; }
  /* Tasodifan chiqib ketmaslik uchun ikki marta */
  if (isTv && Date.now() - lastBack > 2500) { lastBack = Date.now(); toast(T('exit'), 2500); return true; }
  return false;
}
window.appBack = back;
function exit() { if (tz) tz.application.getCurrentApplication().exit(); else if (isWebos) window.close(); }
try { ['ChannelUp', 'ChannelDown', 'MediaPlayPause', 'ColorF2Yellow', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (k) { tz.tvinputdevice.registerKey(k); }); } catch (e) {}
/* OK bosib turilsa - kanal menyusi, qisqa bosilsa - ochish */
var held = false, downAt = -1;
document.addEventListener('keyup', function (e) {
  if (e.keyCode !== 13 && e.keyCode !== 23) return;
  if (held) { held = false; e.preventDefault(); return; }
  var i = downAt; downAt = -1; if (i >= 0 && i === ci && view[i]) { tap(i); focusRow(); }
});
document.addEventListener('keydown', function (e) {
  var k = e.keyCode, inp = e.target.tagName === 'INPUT', ok = k === 13 || k === 23, A = document.activeElement;
  if (k === 461 || k === 10009 || k === 27) { e.preventDefault(); if (!back() && k !== 27) exit(); return; }
  if (held && ok) { e.preventDefault(); return; }
  if (vis('phone')) { if (!ok) e.preventDefault(); return; }
  if (vis('pin')) {
    if ((k > 47 && k < 58) || (k > 95 && k < 106)) { e.preventDefault(); digit(String((k > 95 ? k - 96 : k - 48))); }
    else if (k === 8) { e.preventDefault(); digit('<'); }
    else { var K = $('keys').children, z = Array.prototype.indexOf.call(K, A) + ({ 37: -1, 38: -3, 39: 1, 40: 3 }[k] || 0); if (k > 36 && k < 41) { e.preventDefault(); if (K[z]) K[z].focus(); } }
    return;
  }
  if (vis('abt')) { if (k > 36 && k < 41) e.preventDefault(); return; }
  if (vis('thm') || vis('lng')) {
    var E = $(vis('thm') ? 'thm' : 'lng').querySelectorAll('button'), at = Array.prototype.indexOf.call(E, A), w = 0; while (w < E.length && E[w].offsetTop === E[0].offsetTop) w++;
    if (k > 36 && k < 41) { e.preventDefault(); at += { 37: -1, 38: -w, 39: 1, 40: w }[k]; if (E[at]) E[at].focus(); else if (k === 40) E[E.length - 1].focus(); }
    return;
  }
  if (vis('menu')) { move(e, k, false, $('mbox').querySelectorAll('button')); return; }
  if (!$('set').hidden) { move(e, k, inp, $('box').querySelectorAll('button:not([hidden]),input:not([hidden])')); return; }
  if (isPc && !inp && pcKey(e, k)) { e.preventDefault(); return; }
  if (kb && !inp && ((k > 47 && k < 58) || (k > 95 && k < 106))) { e.preventDefault(); numKey(String(k > 95 ? k - 96 : k - 48)); return; }
  if (dgs && kb) {
    if (k === 38 || k === 40) { gi = (gi + (k === 38 ? -1 : 1) + groups.length) % groups.length; draw(); showGroup(); }
    else if (ok) pick(gi); else if (k === 39) closeGroups(); else if (k === 37) closeList();
    e.preventDefault(); return;
  }
  if (drawer && kb) {
    if ((k === 38 || k === 40) && view.length) { ci = (ci + (k === 38 ? -1 : 1) + view.length) % view.length; focusRow(); }
    else if (ok && view[ci]) tap(ci); else if (k === 37) openGroups(); else if (k === 39) closeList(); else if (k === 427 || k === 33) step(1); else if (k === 428 || k === 34) step(-1);
    e.preventDefault(); return;
  }
  if (full) {
    if (k === 427 || k === 33) step(1); else if (k === 428 || k === 34) step(-1);
    else if (k === 38) preview(1); else if (k === 40) preview(-1);
    else if (ok && !isTv && e.target.tagName === 'BUTTON') return;
    else if (ok && scan) takeScan(); else if (k === 37 && !scan) recall(); else if ((k === 39 || k === 405) && !scan && kb) subMenu();
    else if (ok && kb && !v.paused) openList();
    else if (ok || k === 10252 || k === 415) { if (v.paused) v.play(); else wake(); } else { wake(); return; }
    e.preventDefault(); return;
  }
  if (A && $('top').contains(A)) {
    if (k === 40) { e.preventDefault(); A.blur(); zone = 'list'; draw(); return; }
    if (inp && k === 39 && A.selectionEnd < A.value.length) return;
    if (k === 39 || (k === 37 && !inp)) move(e, k, false, $('top').querySelectorAll('input,button:not([hidden])')); return;
  }
  if (isTv && k === 405 && view[ci]) { menu(view[ci]); return; }
  if (!kb || !(ok || (k >= 37 && k <= 40))) return;
  e.preventDefault();
  if (zone === 'groups') {
    var to = k === 38 ? gi - 1 : k === 40 ? gi + 1 : gi;
    if (to < 0) return top();
    if (to !== gi && to < groups.length) { if (groups[to] === ADULT) gi = to; else pick(to); } /* 18+ faqat OK bosilganda so'raydi */
    else if (k === 39 || ok) { zone = 'list'; if (groups[gi] !== group) { if (ok) pick(gi); else gi = groups.indexOf(group); } }
    draw(); var g = $('groups').children[gi], G = $('groups'); if (g && zone === 'groups') G.scrollTop = g.offsetTop - G.offsetTop - G.clientHeight / 2; return;
  }
  if (k === 38) { if (ci >= cols) ci -= cols; else return top(); } else if (k === 40) { if (ci + cols < view.length) ci += cols; else ci = Math.max(0, view.length - 1); }
  else if (k === 37) { if (star) star--; else if (ci % cols) ci--; else zone = 'groups'; }
  else if (k === 39) { if (ci % cols < cols - 1 && ci < view.length - 1) ci++; else if (!grid && view.length) star = 1; }
  else if (view[ci]) { if (star) menu(view[ci]);
    else if (e.repeat) { if (downAt === ci) { held = true; downAt = -1; menu(view[ci]); } return; } else { downAt = ci; return; } }
  focusRow();
});
function top() { zone = 'top'; draw(); $('bset').focus(); }
function move(e, k, inp, els) {
  var d = k === 40 || (k === 39 && !inp) ? 1 : k === 38 || (k === 37 && !inp) ? -1 : 0; if (!d) return;
  e.preventDefault(); var i = Array.prototype.indexOf.call(els, document.activeElement) + d; if (els[i]) els[i].focus();
}
cls(); words(); tick(); start();
})();
