// Praxo, mémoire de l'appareil : écriture immédiate et légère, copie de secours, corbeille, sauvegardes automatiques
(function (G) {
'use strict';
const X = G.PX, LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch {} } };
// une seule base, clés préfixées : traces « a… », photos « photo-… », copie des fiches « i/… », annexes « x/… »
const idb = (() => { let p; const open = () => p ||= new Promise((ok, no) => { const r = indexedDB.open('praxo', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); p = null; }; ok(r.result); }; r.onerror = () => { p = null; no(r.error); }; });
  const run = async (m, f) => { try { const d = await open(); return await new Promise((ok, no) => { const t = d.transaction('t', m), r = f(t.objectStore('t')); if (m == 'readonly') { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } else { t.oncomplete = () => ok(true); t.onabort = t.onerror = () => no(t.error); } }); } catch { return m == 'readonly' ? undefined : false; } }, R = a => IDBKeyRange.bound(a, a + '\uffff');
  return { get: k => run('readonly', s => s.get(k)), set: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)), keys: a => run('readonly', s => a ? s.getAllKeys(R(a)) : s.getAllKeys()), all: a => run('readonly', s => s.getAll(R(a))), clear: () => run('readwrite', s => s.clear()), many: (put, rm = []) => run('readwrite', s => { for (const [k, v] of put) s.put(v, k); for (const k of rm) s.delete(k); }) }; })();
const S = X.Store = { LS, idb, big: !!LS.get('praxo-big'), fail: () => {} };
let J = LS.get('praxo-j') || {}, src = () => ({}), timer = 0, dirty = Object.keys(J).length > 0;
const merge = (o, j) => { for (const k in j) if (j[k]) o[k] = j[k]; else delete o[k]; return o; };
// au démarrage : la mémoire directe, complétée par les dernières écritures
S.load = () => { const o = LS.get('praxo'); return o && typeof o == 'object' ? merge(o, J) : null; };
// si elle a disparu ou débordé : la copie de secours
S.rescue = async () => { const k = await idb.keys('i/'), v = k?.length ? await idb.all('i/') : null; if (!v) return Object.keys(J).length ? merge({}, J) : null; const o = {}; k.forEach((q, i) => o[q.slice(2)] = v[i]); return merge(o, J); };
S.bind = f => { src = f; };
// écriture complète, regroupée ; en attendant, le petit journal garde chaque changement
S.flush = () => { clearTimeout(timer); timer = 0; if (!dirty) return true; if (!S.big && LS.set('praxo', src())) { LS.del('praxo-j'); J = {}; dirty = false; return true; }
  if (!S.big) { S.big = true; idb.many(Object.entries(src()).map(([k, v]) => ['i/' + k, v])).then(ok => { if (!ok) { S.big = false; S.fail('plein'); return; } LS.del('praxo'); LS.set('praxo-big', 1); LS.set('praxo-j', J); }); return true; }
  if (Object.keys(J).length > 60) { const n = J; idb.many(Object.entries(n).filter(q => q[1]).map(([k, v]) => ['i/' + k, v]), Object.entries(n).filter(q => !q[1]).map(([k]) => 'i/' + k)).then(ok => { if (ok) { for (const k in n) if (J[k] === n[k]) delete J[k]; LS.set('praxo-j', J); } }); } return true; };
const later = () => { clearTimeout(timer); timer = setTimeout(() => (window.requestIdleCallback || (f => f()))(S.flush, { timeout: 2500 }), 900); };
S.put = (id, v) => { dirty = true; J[id] = v || 0; const ok = LS.set('praxo-j', J); (v ? idb.set('i/' + id, v) : idb.del('i/' + id)).then(o => { if (!o && !ok) S.fail('perdu'); }); if (!ok) return S.flush(); later(); return true; };
S.all = o => { dirty = true; J = {}; const ok = S.flush(); return idb.many(Object.entries(o).map(([k, v]) => ['i/' + k, v])).then(r => r || ok); };
if (typeof document != 'undefined') { addEventListener('pagehide', () => S.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) S.flush(); });
  // deux fenêtres ouvertes : chacune reprend ce que l'autre vient d'écrire
  addEventListener('storage', e => { if (e.key == 'praxo-j' && e.newValue) try { S.heard?.(JSON.parse(e.newValue)); } catch {} if (e.key == 'praxo' && e.newValue) try { S.heard?.(merge(JSON.parse(e.newValue), J), 1); } catch {} }); }
S.reset = async () => { clearTimeout(timer); J = {}; dirty = false; S.big = false; for (const k of ['praxo', 'praxo-j', 'praxo-big', 'praxo-sauve', 'praxo-direct', 'praxo-attente', 'sillon']) LS.del(k); const ok = await idb.clear(); try { for (const k of await caches.keys()) if (k == 'praxo-cartes' || k == 'praxo-partage') await caches.delete(k); } catch {} return ok; };

// ---------------------------------------------------------------- corbeille : trente jours pour changer d'avis
S.trash = { all: async () => (await idb.get('x/corbeille')) || {}, put: async (id, v) => { const t = await S.trash.all(); t[id] = { v, at: Date.now() }; return idb.set('x/corbeille', t); }, out: async id => { const t = await S.trash.all(), v = t[id]?.v; delete t[id]; await idb.set('x/corbeille', t); return v; },
  purge: async (live = {}, keep = 30) => { const t = await S.trash.all(), old = Object.keys(t).filter(k => Date.now() - t[k].at > keep * 864e5 || k in live), gone = old.filter(k => !(k in live)); if (!old.length) return []; for (const k of old) delete t[k]; await idb.many([['x/corbeille', t]], gone.flatMap(k => [k, 'photo-' + k])); return gone; } };

// ---------------------------------------------------------------- sauvegardes automatiques : une par jour d'utilisation, les quatre dernières, plus deux avant chaque gros changement
S.snaps = async () => (await idb.get('x/sauvegardes')) || [];
S.snap = async (items, why = '') => { const l = await S.snaps(), d = X.iso(new Date()), n = Object.values(items).filter(v => v?.kind == 'a').length; if (!Object.keys(items).length || !why && l.some(s => s.d == d && !s.why)) return false; l.push({ d, at: Date.now(), n, why, j: JSON.stringify(items) }); const a = l.filter(s => !s.why).slice(-4), b = l.filter(s => s.why).slice(-2); return idb.set('x/sauvegardes', [...a, ...b].sort((x, y) => x.at - y.at)); };

// ---------------------------------------------------------------- fichier de sauvegarde
const ID = /^[\w-]{1,60}$/, KINDS = { a: 'sorties', s: 'segments', r: 'parcours', g: 'défis', w: 'renforcements', c: 'chaussures', j: 'jours de ressenti', p: 'réglages' }, day = d => /^\d{4}-\d\d-\d\d$/.test(d);
S.parse = (text, items) => { const o = JSON.parse(text), it = o.items || o, out = {}, n = {}; let bad = 0, neu = 0, dup = 0, from = '', to = ''; if (!it || typeof it != 'object' || Array.isArray(it)) throw Error('format');
  for (const [k, v] of Object.entries(it)) { if (!ID.test(k) || !v || !KINDS[v.kind] || k in Object.prototype || v.kind == 'a' && !(day(v.date) && isFinite(v.km) && isFinite(v.s) && X.SP[v.sport]) || v.kind == 'j' && !day(k.slice(1))) { bad++; continue; } out[k] = v; n[v.kind] = (n[v.kind] || 0) + 1; if (v.kind == 'a') { if (!from || v.date < from) from = v.date; if (v.date > to) to = v.date; } if (k != 'prefs') items[k] ? dup++ : neu++; }
  if (!Object.keys(out).length) throw Error('vide'); const pick = (l, ok) => Object.fromEntries(Object.entries(l || {}).filter(([k, v]) => ID.test(k) && typeof v == 'string' && ok(v)));
  return { items: out, n, bad, neu, dup, from, to, tracks: pick(o.tracks, v => v[0] == '['), photos: pick(o.photos, v => /^data:image\/jpeg;base64,[\w+/=]+$/.test(v)), at: o.at || 0 }; };
S.saved = () => LS.get('praxo-sauve'); S.mark = () => LS.set('praxo-sauve', { d: X.iso(new Date()), at: Date.now() });
S.words = n => Object.entries(KINDS).filter(([k]) => n[k] && k != 'p').map(([k, l]) => `${n[k]} ${n[k] > 1 ? l : { a: 'sortie', s: 'segment', r: 'parcours', g: 'défi', w: 'renforcement', c: 'paire de chaussures', j: 'jour de ressenti' }[k]}`).join(', ');
})(typeof globalThis != 'undefined' ? globalThis : this);
