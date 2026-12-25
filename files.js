// Praxo, fichiers : GPX, TCX, FIT, archives ZIP ou GZ, export GPX et agenda. Lecture dans le navigateur, rien n'est envoyé.
(function (G) {
'use strict';
const X = G.PX = G.PX || {};
const SPORT = s => /run|course|trail|jog/i.test(s) ? 'course' : /bik|cycl|rid|v[ée]lo|vtt/i.test(s) ? 'velo' : /swim|nat|nage/i.test(s) ? 'natation' : /walk|hik|march|rando/i.test(s) ? 'marche' : '';
const guess = (km, s) => { const v = km / s * 3600; return v > 17 ? 'velo' : v < 6.3 ? 'marche' : 'course'; };

// r : [{q: [lat, lon, alt], t: ms, h}] ; les arrêts sont retirés du temps actif
const build = (raw, o) => {
  const r = raw.filter(z => isFinite(z.q[0]) && isFinite(z.q[1]) && (z.q[0] || z.q[1])); if (r.length < 2) throw Error('Pas de trace');
  if (!isFinite(r[0].t)) throw Error('Fichier sans horaire');
  let t = 0; const p = r.map((z, i) => { let br = 0; if (i) { const dt = Math.max(0, (z.t - r[i - 1].t) / 1000) || 0, v = X.hav(r[i - 1].q, z.q) / (dt || 1); if (dt > 15 && v < .5 || dt > 240) br = 1; else t += dt; } return [...z.q, t, z.h || 0, ...(br ? [1] : [])]; });
  const km = X.dist(p)[p.length - 1] / 1000; if (!(t > 0 && km > .05)) throw Error('Trace trop courte');
  const d = new Date(r[0].t); return { a: { kind: 'a', date: X.iso(d), at: d.getHours() * 60 + d.getMinutes(), name: '', sport: SPORT(o.sport || '') || guess(km, t), km, s: Math.round(t), up: X.climb(p), ...(o.name ? { name: String(o.name).slice(0, 60) } : {}) }, p };
};
const xml = txt => { const x = new DOMParser().parseFromString(txt.replace(/^[^<]+/, ''), 'text/xml'); if (x.getElementsByTagName('parsererror').length) throw Error('Fichier illisible'); return x; };
const all = (e, n) => [...e.getElementsByTagNameNS('*', n)], one = (e, n) => e.getElementsByTagNameNS('*', n)[0]?.textContent;
const num = v => v == null || v === '' ? null : +v;
X.gpx = txt => { const x = xml(txt), trk = all(x, 'trk')[0]; return build(all(x, 'trkpt').map(e => ({ q: [+e.getAttribute('lat'), +e.getAttribute('lon'), num(one(e, 'ele'))], t: Date.parse(one(e, 'time')), h: +one(e, 'hr') || 0 })), { name: trk && one(trk, 'name'), sport: trk && one(trk, 'type') }); };
X.tcx = txt => { const x = xml(txt), ac = all(x, 'Activity')[0]; return build(all(x, 'Trackpoint').filter(e => all(e, 'Position').length).map(e => ({ q: [+one(e, 'LatitudeDegrees'), +one(e, 'LongitudeDegrees'), num(one(e, 'AltitudeMeters'))], t: Date.parse(one(e, 'Time')), h: +(all(e, 'HeartRateBpm')[0]?.textContent.trim()) || 0 })), { sport: ac?.getAttribute('Sport') }); };

X.fit = buf => { // format binaire des montres
  const v = new DataView(buf), hs = v.getUint8(0); if (String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11)) != '.FIT') throw Error('Fichier FIT illisible');
  const end = Math.min(buf.byteLength, hs + v.getUint32(4, true)), defs = {}, raw = []; let o = hs, ts = 0, ses = {}, sport = '';
  const EP = 631065600, rd = (off, size, bt, le) => { const b = bt & 31; try { switch (b) { case 0: case 2: case 10: case 13: { const x = v.getUint8(off); return x == 255 ? null : x; } case 1: { const x = v.getInt8(off); return x == 127 ? null : x; } case 3: { const x = v.getInt16(off, le); return x == 32767 ? null : x; } case 4: case 11: { const x = v.getUint16(off, le); return x == 65535 ? null : x; } case 5: { const x = v.getInt32(off, le); return x == 2147483647 ? null : x; } case 6: case 12: { const x = v.getUint32(off, le); return x == 4294967295 ? null : x; } } } catch {} return null; };
  while (o < end) {
    const h = v.getUint8(o++); let lt, data = true;
    if (h & 128) { lt = h >> 5 & 3; const off = h & 31; ts += (off - (ts & 31) + 32) & 31; }
    else { lt = h & 15; if (h & 64) { data = false; const le = v.getUint8(o + 1) == 0, gm = v.getUint16(o + 2, le), n = v.getUint8(o + 4); o += 5; const f = []; for (let i = 0; i < n; i++, o += 3) f.push([v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2)]); let dev = 0; if (h & 32) { const k = v.getUint8(o++); for (let i = 0; i < k; i++, o += 3) dev += v.getUint8(o + 1); } defs[lt] = { le, gm, f, dev }; } }
    if (!data) continue; const D = defs[lt]; if (!D) throw Error('Fichier FIT incomplet'); const m = {};
    for (const [n, size, bt] of D.f) { if (D.gm == 20 || D.gm == 18) m[n] = rd(o, size, bt, D.le); else if (n == 253) m[n] = rd(o, size, bt, D.le); o += size; } o += D.dev;
    if (m[253]) ts = m[253];
    if (D.gm == 20 && m[0] != null && m[1] != null) { const al = m[78] ?? m[2]; raw.push({ q: [m[0] * 180 / 2147483648, m[1] * 180 / 2147483648, al == null ? null : al / 5 - 500], t: (ts + EP) * 1000, h: m[3] || 0 }); }
    if (D.gm == 18) { ses = m; sport = { 1: 'course', 2: 'velo', 5: 'natation', 11: 'marche', 17: 'marche' }[m[5]] || ''; }
  }
  if (raw.length > 1) { const r = build(raw, { sport }); return r; }
  if (ses[9] && ses[8]) { const d = new Date(((ses[2] || ts) + EP) * 1000); return { a: { kind: 'a', date: X.iso(d), at: d.getHours() * 60 + d.getMinutes(), name: '', sport: sport || guess(ses[9] / 1e5, ses[8] / 1000), km: ses[9] / 1e5, s: Math.round(ses[8] / 1000), up: ses[22] || 0 }, p: [] }; } // tapis ou piscine
  throw Error('Pas de trace');
};

const pump = async (blob, how) => new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream(how))).arrayBuffer());
X.unzip = async file => { // lit seulement le sommaire puis les fichiers utiles
  const tail = await file.slice(Math.max(0, file.size - 66000)).arrayBuffer(), v = new DataView(tail); let e = tail.byteLength - 22; while (e >= 0 && v.getUint32(e, true) != 0x06054b50) e--; if (e < 0) throw Error('Archive illisible');
  const n = v.getUint16(e + 10, true), size = v.getUint32(e + 12, true), at = v.getUint32(e + 16, true), dir = await file.slice(at, at + size).arrayBuffer(), c = new DataView(dir), out = []; let o = 0;
  for (let i = 0; i < n && o < size; i++) { if (c.getUint32(o, true) != 0x02014b50) break; const how = c.getUint16(o + 10, true), cs = c.getUint32(o + 20, true), nl = c.getUint16(o + 28, true), xl = c.getUint16(o + 30, true), kl = c.getUint16(o + 32, true), lo = c.getUint32(o + 42, true), name = new TextDecoder().decode(new Uint8Array(dir, o + 46, nl)); o += 46 + nl + xl + kl;
    out.push({ name, get: async () => { const h = new DataView(await file.slice(lo, lo + 30).arrayBuffer()), s = lo + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = file.slice(s, s + cs); return how == 8 ? pump(b, 'deflate-raw') : new Uint8Array(await b.arrayBuffer()); } }); }
  return out;
};
const one1 = async (name, bytes) => { let n = name.toLowerCase(); if (n.endsWith('.gz')) { bytes = await pump(new Blob([bytes]), 'gzip'); n = n.slice(0, -3); } if (n.endsWith('.fit')) return X.fit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); const txt = new TextDecoder().decode(bytes); return n.endsWith('.tcx') || /<TrainingCenterDatabase/.test(txt.slice(0, 600)) ? X.tcx(txt) : X.gpx(txt); };
const csv = t => { const rows = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x == '"') { if (t[i + 1] == '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x == '"') q = true; else if (x == ',') { r.push(c); c = ''; } else if (x == '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += x; } if (c || r.length) { r.push(c); rows.push(r); } return rows; };
const OKF = /\.(gpx|tcx|fit)(\.gz)?$/i;
X.read = async (files, tell = () => {}) => { // fichiers choisis, archives comprises -> [{a, p}], erreurs comptées
  const todo = [], names = {}; let bad = 0;
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) { try { const l = await X.unzip(f), idx = l.find(e => /(^|\/)activities\.csv$/i.test(e.name)); if (idx) { const rows = csv(new TextDecoder().decode(await idx.get())); for (const r of rows.slice(1)) { const k = r.find(c => /^activities\/.+\.(gpx|tcx|fit)/i.test(c)); if (k) names[k] = { name: r[2], sport: r[3] }; } } for (const e of l) if (OKF.test(e.name) && !/__MACOSX/.test(e.name)) todo.push({ name: e.name, get: e.get }); else if (/\.zip$/i.test(e.name)) { const b = await e.get(), z = await X.unzip(new Blob([b])); for (const y of z) if (OKF.test(y.name)) todo.push({ name: y.name, get: y.get }); } } catch { bad++; } }
    else todo.push({ name: f.name, get: async () => new Uint8Array(await f.arrayBuffer()) });
  }
  const out = []; let i = 0;
  for (const t of todo) { tell(++i, todo.length); try { const r = await one1(t.name, await t.get()), k = names[Object.keys(names).find(k => t.name.endsWith(k)) || '']; if (k) { if (k.name) r.a.name = k.name.slice(0, 60); r.a.sport = SPORT(k.sport || '') || r.a.sport; } out.push(r); } catch { bad++; } if (i % 8 == 0) await new Promise(r => setTimeout(r)); }
  return { out, bad };
};

// ---------------------------------------------------------------- exports
const esc = X.esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
X.toGpx = (name, p, date, at) => { const t0 = date ? new Date(X.day(date).setHours(0, at ?? 480, 0, 0)).getTime() : null; let o = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Praxo" xmlns="http://www.topografix.com/GPX/1/1" xmlns:h="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>${esc(name)}</name><trkseg>`; p.forEach((q, i) => { if (q[5] && i) o += '</trkseg><trkseg>'; o += `<trkpt lat="${q[0]}" lon="${q[1]}">${q[2] != null ? `<ele>${q[2]}</ele>` : ''}${t0 && q[3] != null ? `<time>${new Date(t0 + q[3] * 1000).toISOString()}</time>` : ''}${q[4] ? `<extensions><h:TrackPointExtension><h:hr>${q[4]}</h:hr></h:TrackPointExtension></extensions>` : ''}</trkpt>`; }); return o + '</trkseg></trk></gpx>'; };
const two = n => String(n).padStart(2, '0');
X.stamp = (d, h, add = 0) => { const [a, b] = h.split(':').map(Number), x = X.day(d); x.setHours(a, b + add, 0, 0); return X.iso(x).replace(/-/g, '') + 'T' + two(x.getHours()) + two(x.getMinutes()) + '00'; };
X.brief = s => X.recap(s).map(r => `${r.n}${r.d ? ' (' + r.d + ')' : ''}${r.r ? ', ' + r.r : ''}`).join('\n');
X.ics = (list, h) => { // agenda : l'alarme du téléphone est relayée à la montre
  const t = s => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n'), fold = l => { const b = []; while (l.length > 70) { b.push(l.slice(0, 70)); l = ' ' + l.slice(70); } b.push(l); return b.join('\r\n'); };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Praxo//FR', 'CALSCALE:GREGORIAN'], z = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const s of list) L.push('BEGIN:VEVENT', `UID:praxo-${s.date}-${s.code}@praxo`, `DTSTAMP:${z}`, `DTSTART:${X.stamp(s.date, h)}`, `DTEND:${X.stamp(s.date, h, s.min)}`, fold('SUMMARY:' + t('Praxo : ' + s.name)), fold('DESCRIPTION:' + t(s.why + '\n' + X.brief(s))), 'BEGIN:VALARM', 'ACTION:DISPLAY', fold('DESCRIPTION:' + t(s.name)), 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT');
  return L.concat('END:VCALENDAR').join('\r\n') + '\r\n';
};
X.gcal = (s, h) => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Praxo : ' + s.name) + '&dates=' + X.stamp(s.date, h) + '/' + X.stamp(s.date, h, s.min) + '&details=' + encodeURIComponent(s.why + '\n' + X.brief(s));
})(typeof globalThis != 'undefined' ? globalThis : this);
