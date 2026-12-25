// Praxo, la voix : phrases enregistrées, assemblées à la demande, lues même sans réseau
// Voix de synthèse Kokoro (licence Apache 2.0), timbre issu du corpus SIWIS (CC BY 4.0)
(function (G) {
'use strict';
const X = G.PX;
const norm = X.vnorm = t => String(t).replace(/[\u00a0\u202f]/g, ' ').replace(/’/g, '\'').replace(/[«»]/g, '').toLowerCase()
  .replace(/(\d) (\d{3})(?!\d)/g, '$1$2').replace(/(\d+):(\d\d):(\d\d)/g, '$1 heures $2 minutes').replace(/(\d+):(\d\d)/g, '$1 minutes $2').replace(/(\d+) h (\d+)( min)?(?![a-zà-ÿ])/g, '$1 heures $2').replace(/(\d) h(?![a-zà-ÿ'])/g, '$1 heures')
  .replace(/ ?\/ ?km\b/g, ' au kilomètre').replace(/(\d) km\/h/g, '$1 kilomètres heure').replace(/(\d) km\b/g, '$1 kilomètres').replace(/(\d) min(?![a-zà-ÿ])/g, '$1 minutes').replace(/(\d) s(?![a-zà-ÿ'])/g, '$1 secondes').replace(/(\d) m(?![a-zà-ÿ'])/g, '$1 mètres')
  .replace(/(\d+) mètres?/g, (_, n) => +n >= 1000 ? `${String(Math.round(n / 100) / 10).replace('.', ',')} kilomètres` : `${+n > 120 ? Math.min(900, Math.round(n / 50) * 50) : n} mètres`)
  .replace(/(\d),(\d)/g, '$1 virgule $2').replace(/\b0+(\d)/g, '$1').replace(/minutes 0\b/g, 'minutes').replace(/ virgule 0\b/g, '').replace(/\b0 minutes?( (\d+))?/g, (_, a, n) => n ? n + ' secondes' : '').replace(/\b(1|0) (minute|heure|seconde|kilomètre|mètre)s\b/g, '$1 $2').replace(/ ?× ?/g, ' fois ').replace(/\s+/g, ' ').trim();
const key = s => s.replace(/[,"()]/g, ' ').replace(/\s+/g, ' ').trim();
// découpe un texte en morceaux connus ; null si un mot manque
X.vsplit = (t, has) => { const o = []; let miss = null; for (const s of norm(t).split(/[.!?:;…]+/)) { const k = key(s); if (!k) continue; if (o.length) o.push('_p'); if (has(k)) { o.push(k); continue; } const words = q => { const w = q.split(' '), l = []; for (let i = 0; i < w.length;) { let n = Math.min(12, w.length - i); while (n && !has(w.slice(i, i + n).join(' '))) n--; if (!n) return w[i]; l.push(w.slice(i, i + n).join(' ')); i += n; } return l; }; const l = []; let ko = ''; for (const c of s.split(',')) { const q = key(c); if (!q) continue; if (l.length) l.push('_c'); const z = has(q) ? [q] : words(q); if (typeof z == 'string') { ko = z; break; } l.push(...z); } if (ko) { const z = words(k); if (typeof z == 'string') { (miss ||= []).push(k + ' [' + ko + ']'); continue; } o.push(...z); } else o.push(...l); } return miss ? { miss } : { o }; };
const V = X.Voice = { idx: null, buf: [], until: 0, el: null, bad: 0,
  async load() { if (V.p) return V.p; return V.p = (async () => { const r = await fetch('voix.json'); if (!r.ok) throw 0; const j = await r.json(); await Promise.all(j.f.map(async (f, i) => { const b = await (await fetch(f)).arrayBuffer(); V.buf[i] = b; })); V.idx = j.k; return true; })().catch(() => { V.p = null; return false; }); },
  can(t) { return !!V.idx && !V.bad && !X.vsplit(t, k => k in V.idx).miss; },
  // à appeler pendant un appui : le navigateur accepte alors les annonces suivantes
  unlock() { try { V.el ||= new Audio(); V.el.preload = 'auto'; if (V.el.paused) { V.el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; V.el.play().catch(() => {}); } } catch {} },
  set(l) { const z = l.map(k => V.idx[k]), b = new Blob(z.map(([f, a, n]) => new Uint8Array(V.buf[f], a, n)), { type: 'audio/mpeg' }); if (V.url) URL.revokeObjectURL(V.url); V.el.src = V.url = URL.createObjectURL(b); return z.reduce((s, q) => s + q[2], 0) / 4; },
  say(t, o = {}) { if (!V.idx || V.bad) return false; const { o: l } = X.vsplit(t, k => k in V.idx); if (!l?.length) return false; try { V.el ||= new Audio(); const ms = V.set(l); V.el.playbackRate = V.el.defaultPlaybackRate = o.rate || 1; V.el.volume = 1; V.until = Date.now() + ms / (o.rate || 1); V.el.play().catch(e => { V.until = 0; if (e.name != 'AbortError') { if (e.name == 'NotSupportedError') V.bad = 1; o.fail?.(); } }); return true; } catch { return false; } },
  stop() { V.until = 0; try { V.el?.pause(); } catch {} }, get on() { return Date.now() < V.until; } };
// à défaut, la meilleure voix française du téléphone
X.phoneVoices = () => { const s = v => (/natural|neural|premium|enhanced|améliorée/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0) + (/fr[-_]FR/i.test(v.lang) ? 3 : 0) + (v.localService === false ? 2 : 0); return (G.speechSynthesis?.getVoices() || []).filter(v => /^fr/i.test(v.lang)).sort((a, b) => s(b) - s(a)); };
})(typeof globalThis != 'undefined' ? globalThis : this);
