// Praxo, calculs : dates, traces, niveau, charge, séances, plan, bilans. Aucun accès à la page.
(function (G) {
'use strict';
const X = G.PX = G.PX || {};

// ---------------------------------------------------------------- dates et textes
const pad = n => String(n).padStart(2, '0');
X.iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
X.day = s => { const [a, b, c] = String(s).split('-'); return new Date(+a, b - 1, +c, 12); };
const AD = new Map(); X.add = (s, n) => { const k = s + n; let v = AD.get(k); if (v === undefined) { if (AD.size > 9000) AD.clear(); const d = X.day(s); d.setDate(d.getDate() + n); AD.set(k, v = X.iso(d)); } return v; };
X.diff = (a, b) => Math.round((X.day(a) - X.day(b)) / 864e5);
X.dow = s => (X.day(s).getDay() + 6) % 7 + 1; // 1 = lundi
const MO = new Map(); X.mon = s => { let m = MO.get(s); if (!m) { if (MO.size > 6000) MO.clear(); MO.set(s, m = X.add(s, 1 - X.dow(s))); } return m; };
// créer un format de date coûte cher : un seul par écriture, réutilisé
const DF = new Map(), NF = [], DM = { day: 'numeric', month: 'long' }; X.dfr = (s, o) => { const k = o ? JSON.stringify(o) : ''; let f = DF.get(k); if (!f) DF.set(k, f = new Intl.DateTimeFormat('fr-FR', o || DM)); return f.format(X.day(s)).replace(/(^|\s)1 (?=[a-zà-ÿ])/, '$11er '); };
X.nf = (n, d = 1) => (NF[d] ||= new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d })).format(+n || 0);
X.ms = s => { s = Math.round(s); return s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60) : Math.floor(s / 60) + ':' + pad(s % 60); };
X.hm = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : ''); };
X.pace = (sp, m, s) => !(m > 0 && s > 0) ? '–' : sp == 'velo' ? X.nf(m / s * 3.6) + ' km/h' : sp == 'natation' ? X.ms(s / m * 100) + ' /100 m' : X.ms(s / m * 1000) + ' /km';
X.rng = (lo, hi) => X.ms(lo) + ' à ' + X.ms(hi) + ' /km';
const sum = X.sum = (l, f) => l.reduce((t, x) => t + (+f(x) || 0), 0);
const clamp = X.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const med = l => { const a = [...l].sort((x, y) => x - y), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; };
X.SP = { course: 'Course', velo: 'Vélo', marche: 'Marche', natation: 'Natation' };

// ---------------------------------------------------------------- traces
// point : [lat, lon, altitude ou null, secondes actives, pouls ou 0, 1 si reprise après une pause]
const R0 = Math.PI / 180;
const hav = X.hav = (a, b) => { const x = (b[1] - a[1]) * R0 * Math.cos((a[0] + b[0]) / 2 * R0), y = (b[0] - a[0]) * R0; return Math.hypot(x, y) * 6371000; };
const dist = X.dist = p => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + (p[i][5] ? 0 : hav(p[i - 1], p[i]))); return d; };
X.climb = (p, seuil = 3) => { let up = 0, ref = null; for (const q of p) { const e = q[2]; if (e == null) continue; if (ref == null || e < ref) ref = e; else if (e - ref >= seuil) { up += e - ref; ref = e; } } return Math.round(up); };
X.thin = (p, n = 800) => {
  if (p.length <= n) return p;
  const k = p.length / n, o = []; let br = 0, last = -1;
  p.forEach((q, i) => { br |= q[5] ? 1 : 0; if (Math.floor(i / k) != last || i == p.length - 1) { last = Math.floor(i / k); const z = q.slice(0, 5); if (br) z[5] = 1; br = 0; o.push(z); } });
  return o;
};
X.pack = (p, n) => JSON.stringify(X.thin(p, n).map(q => [+q[0].toFixed(5), +q[1].toFixed(5), q[2] == null ? null : Math.round(q[2]), Math.round(q[3]), q[4] ? Math.round(q[4]) : 0, ...(q[5] ? [1] : [])]));
X.unpack = s => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } };
const best = (p, d, D) => { let i = 0, b = Infinity; for (let j = 1; j < p.length; j++) { while (d[j] - d[i + 1] >= D) i++; const L = d[j] - d[i]; if (L >= D) b = Math.min(b, (p[j][3] - p[i][3]) * D / L); } return b; };
// coût énergétique de la pente (Minetti et al., 2002), ramené au plat
const cost = g => { g = clamp(g, -.3, .3); return (155.4 * g ** 5 - 30.4 * g ** 4 - 43.3 * g ** 3 + 46.3 * g ** 2 + 19.5 * g + 3.6) / 3.6; };
const flat = (p, d) => { let eq = 0, i = 0; for (let j = 1; j < p.length; j++) { const L = d[j] - d[i]; if (L < 100 && j < p.length - 1) continue; if (L > 0) eq += L * cost(((p[j][2] ?? 0) - (p[i][2] ?? 0)) / L); i = j; } return eq; };
X.DIST = [[400, '400 m'], [1000, '1 km'], [3000, '3 km'], [5000, '5 km'], [10000, '10 km'], [21097, 'Semi'], [42195, 'Marathon']];

X.path = (p, w, h, m) => { // tracé cadré dans une boîte
  if (p.length < 2) return '';
  const k = Math.cos(p[0][0] * R0), A = p.map(q => q[1] * k), B = p.map(q => -q[0]), x0 = Math.min(...A), y0 = Math.min(...B), W = Math.max(...A) - x0, H = Math.max(...B) - y0, s = Math.min((w - 2 * m) / (W || 1e-6), (h - 2 * m) / (H || 1e-6));
  return p.map((q, i) => (i && !q[5] ? 'L' : 'M') + ((w - W * s) / 2 + (A[i] - x0) * s).toFixed(1) + ' ' + ((h - H * s) / 2 + (B[i] - y0) * s).toFixed(1)).join('');
};
// résumé gardé avec la séance, pour ne pas relire la trace à chaque écran
X.digest = (p, sport) => {
  if (p.length < 3) return null;
  const d = dist(p), T = d[d.length - 1], m = { v: 2, be: {}, hb: {}, sp: [], al: [] }, sg = X.sigOf?.(p, d); if (sg) m.sg = sg;
  if (sport == 'course') for (const [D] of X.DIST) if (T >= D) { const t = best(p, d, D); if (isFinite(t)) m.be[D] = Math.round(t); }
  let hs = 0, ht = 0, hx = 0;
  for (let i = 1; i < p.length; i++) { const h = p[i][4], dt = p[i][3] - p[i - 1][3]; if (h && dt > 0) { hs += h * dt; ht += dt; hx = Math.max(hx, h); const b = Math.floor(h / 5) * 5; m.hb[b] = Math.round((m.hb[b] || 0) + dt); } }
  if (ht) { m.hr = Math.round(hs / ht); m.hx = hx; }
  const alt = p.some(q => q[2] != null); m.eq = Math.round(alt ? flat(p, d) : T);
  const step = T > 20000 ? 5000 : 1000; let i = 0;
  for (let k = step; k <= T + step * .5; k += step) {
    let j = i; while (j < p.length - 1 && d[j] < k) j++;
    const L = d[j] - d[i]; if (L > step * .3) { let h = 0, n = 0; for (let u = i + 1; u <= j; u++) if (p[u][4]) { h += p[u][4]; n++; } m.sp.push([Math.round(L), Math.round(p[j][3] - p[i][3]), n ? Math.round(h / n) : 0, alt ? Math.round((p[j][2] ?? 0) - (p[i][2] ?? 0)) : 0]); }
    i = j;
  }
  if (alt) for (let k = 0; k <= 48; k++) { const x = T * k / 48; let j = d.findIndex(v => v >= x); if (j < 0) j = p.length - 1; m.al.push(Math.round(p[j][2] ?? 0)); }
  const h = d.findIndex(x => x >= T / 2); // seconde moitié comparée à la première
  if (T > 2000 && h > 0) {
    const t1 = p[h][3] - p[0][3], t2 = p[p.length - 1][3] - p[h][3]; m.neg = +(((t2 / (T - d[h])) / (t1 / d[h]) - 1) * 100).toFixed(1);
    const H = (a, b) => { let s = 0, n = 0; for (let u = a; u < b; u++) if (p[u][4]) { s += p[u][4]; n++; } return n ? s / n : 0; }, h1 = H(0, h), h2 = H(h, p.length);
    if (h1 && h2) m.dec = +((((d[h] / t1) / h1) / (((T - d[h]) / t2) / h2) - 1) * 100).toFixed(1);
  }
  if (T > 2000) { // régularité : écart habituel de l'allure ramenée au plat, par tranches de 250 m
    const l = []; let i = d.findIndex(v => v > 300); for (let j = i + 1; j < p.length; j++) { if (p[j][5]) { i = j; continue; } const L = d[j] - d[i]; if (L < 250) continue; const dt = p[j][3] - p[i][3]; if (dt > 0) l.push(dt / (L * (alt ? cost(((p[j][2] ?? 0) - (p[i][2] ?? 0)) / L) : 1)) * 1000); i = j; }
    if (l.length > 5) { const q = med(l); m.rg = Math.round(1.4826 * med(l.map(v => Math.abs(v - q)))); }
  }
  m.th = X.path(X.thin(p, 70), 84, 66, 8);
  return m;
};

// ---------------------------------------------------------------- niveau
// Daniels et Gilbert, 1979 : consommation d'oxygène selon la vitesse, part tenable selon la durée
const vo2 = v => -4.6 + .182258 * v + .000104 * v * v;
const part = t => .8 + .1894393 * Math.exp(-.012778 * t) + .2989558 * Math.exp(-.1932605 * t);
X.idx = (m, s) => { const t = s / 60; return vo2(m / t) / part(t); };
X.vFor = o => (-.182258 + Math.sqrt(.182258 ** 2 + 4 * .000104 * (4.6 + o))) / .000208; // m/min
X.time = (m, L) => { let a = m / 500, b = m / 40; for (let i = 0; i < 60; i++) { const t = (a + b) / 2; if (vo2(m / t) - L * part(t) > 0) a = t; else b = t; } return (a + b) * 30; };
X.zones = L => { const p = x => 60000 / X.vFor(L * x), mr = X.time(42195, L) / 42.195; return { W: null, E: [p(.74), p(.62)], M: [mr * .98, mr * 1.03], T: [p(.9), p(.85)], I: [p(1), p(.95)], R: [p(1.1), p(1.03)] }; };
X.hrr = (h, P) => (h - P.hrest) / Math.max(20, P.hmax - P.hrest);
X.level = (acts, P, today) => {
  const from = X.add(today, -84), h = [], top = {}; let b = 0, src = null, who = null;
  const see = (v, s, id) => { if (!(v < 90)) return; if (id && v > (top[id] || 0)) top[id] = v; if (v > b) { b = v; src = s; who = id; } };
  if (P.chrono?.m && P.chrono.s && (!P.chrono.date || P.chrono.date >= X.add(today, -180))) see(X.idx(P.chrono.m, P.chrono.s), 'chrono');
  for (const a of acts) if (a.sport == 'course' && a.date >= from && a.date <= today) {
    const m = a.m;
    if (m?.be) for (const D in m.be) if (D >= 1500) see(X.idx(+D, m.be[D]), 'records', a.id);
    if (a.km >= 1.5 && a.s > 300) see(X.idx(m?.eq || a.km * 1000, a.s), 'records', a.id);
    if (m?.hr && a.s >= 1200 && !(X.HARD[a.sc]) && h.length < 8) { const x = X.hrr(m.hr, P); if (x > .5 && x < .92) h.push((vo2((m.eq || a.km * 1000) / a.s * 60) - 3.5) / x + 3.5); }
  }
  if (who) { const l = Object.values(top).sort((x, y) => y - x); if (l.length > 3 && l[0] > l[1] * 1.12) b = l[1] * 1.04; }
  if (h.length >= 3) { const v = med(h); if (!b) { b = v; src = 'coeur'; } else if (v > b) { b = Math.min(b * 1.1, b + (v - b) * .6); src = 'records et cœur'; } }
  return b ? { L: b, src } : null;
};

// ---------------------------------------------------------------- charge : 100 points = 1 h au seuil
X.HARD = { cotes: 1, fartlek: 1, vma: 1, vma2: 1, seuil: 1, tempo: 1, spe: 1, test: 1, course: 1, vite: 1 };
X.load = (a, P, L) => {
  const h = a.s / 3600, r = +a.rpe || 0; let f = 0;
  if (a.m?.hr) f = clamp(X.hrr(a.m.hr, P) / .88, .4, 1.15);
  else if (a.sport == 'course' && L) f = clamp((a.m?.eq || a.km * 1000) / a.s * 60 / X.vFor(L * .88), .5, 1.2);
  if (r) f = f ? f * .75 + (.55 + .065 * r) * .25 : .55 + .065 * r;
  return Math.round(100 * h * (f || .75) ** 2);
};
X.form = (acts, P, L, today, n = 180) => {
  const by = {}; for (const a of acts) by[a.date] = (by[a.date] || 0) + X.load(a, P, L);
  let c = 0, f = 0; const o = [];
  for (let i = n; i >= 0; i--) { const d = X.add(today, -i), e = by[d] || 0, b = c - f; c += (e - c) * (1 - Math.exp(-1 / 42)); f += (e - f) * (1 - Math.exp(-1 / 7)); o.push({ d, c, f, b, e }); }
  return o;
};
X.weekKm = (acts, mon, sp = 'course') => { const to = X.add(mon, 7); let k = 0; for (const a of acts) if (a.sport == sp && a.date >= mon && a.date < to) k += a.km; return k; };
X.recent = (acts, today) => { // volume habituel : moyenne des 4 dernières semaines pleines
  const m = X.mon(today), l = [1, 2, 3, 4].map(k => X.weekKm(acts, X.add(m, -7 * k))); return Math.max(sum(l, x => x) / 4, l[0] * .9);
};

// ---------------------------------------------------------------- séances
X.ALT = { W: .13, E: .33, M: .52, T: .68, I: .87, R: 1 }; // hauteur dans le relief
const IFZ = { W: .5, E: .79, M: .92, T: 1, I: 1.08, R: 1.15 };
const mid = (z, zn) => zn?.[z] ? (zn[z][0] + zn[z][1]) / 2 : z == 'W' ? 660 : 420;
const r5 = x => Math.round(x / 5) * 5, r05 = x => Math.round(x * 2) / 2;
const dur = X.dur = (e, zn) => e.s || e.m / 1000 * (e.lo ? (e.lo + e.hi) / 2 : mid(e.z, zn));
const seal = (s, zn) => { // totaux
  let t = 0, m = 0, c = 0;
  for (const e of s.steps) { const d = dur(e, zn); t += d; m += e.m || d / (e.lo ? (e.lo + e.hi) / 2 : mid(e.z, zn)) * 1000; c += d / 3600 * IFZ[e.z] ** 2 * 100; }
  s.min = Math.round(t / 60); s.km = m / 1000; s.pts = Math.round(c); return s;
};
const st = (n, z, o, zn, q) => { const e = { n, z, ...o }; if (zn?.[z] && !o.free) { e.lo = Math.round(zn[z][0]); e.hi = Math.round(zn[z][1]); } delete e.free; if (q) e.q = 1; return e; };
const reps = (n, work, rest) => { const o = []; for (let i = 1; i <= n; i++) { const w = work(i); w.i = i; w.of = n; o.push(w); if (i < n) o.push(rest(i)); } return o; };
const G_NAME = X.GOAL = { 5: '5 km', 10: '10 km', 21.1: 'semi-marathon', 42.2: 'marathon', 0: 'forme' };
const M_OF = X.GM = { 5: 5000, 10: 10000, 21.1: 21097, 42.2: 42195 };

X.make = (code, o, zn) => {
  const warm = (m = 12) => st('Échauffement', 'E', { s: m * 60 }, zn), cool = (m = 8) => st('Retour au calme', 'E', { s: m * 60 }, zn), jog = s => st('Trot', 'E', { s, free: 1 }, null), V = o.V || 20, k = o.k || 0;
  let s;
  switch (code) {
    case 'marche': {
      const [a, b, n] = [[1, 1.5, 8], [2, 1, 8], [3, 1, 6], [5, 1, 4], [8, 1.5, 3], [12, 2, 2], [18, 0, 1], [25, 0, 1]][Math.min(k, 7)];
      s = { name: n > 1 ? `${n} × ${a} min de course` : `${a} min sans t’arrêter`, steps: [st('Marche rapide', 'W', { s: 300 }), ...reps(n, () => st('Course douce', 'E', { s: a * 60, free: 1 }, null, 1), () => st('Marche', 'W', { s: b * 60 })), st('Marche', 'W', { s: 180 })], why: 'On alterne course et marche : c’est la façon la plus sûre de bâtir ton endurance.' }; break; }
    case 'recup': s = { name: '25 min très faciles', steps: [st('Course très facile', 'E', { s: 1500 }, zn)], why: 'Juste de quoi faire circuler le sang, sans ajouter de fatigue.' }; break;
    case 'facile': { const m = clamp(r5((o.km || 6) * mid('E', zn) / 60), 25, o.max || 75); s = { name: `${X.hm(m * 60)} faciles`, steps: [st('Course facile', 'E', { s: m * 60 }, zn)], why: 'Tu dois pouvoir parler sans t’essouffler. C’est ici que se construit l’endurance.' }; break; }
    case 'foulees': { const m = clamp(r5((o.km || 6) * mid('E', zn) / 60) - 9, 20, 55), n = 6; s = { name: `${X.hm(m * 60 + 540)} et ${n} lignes droites`, steps: [st('Course facile', 'E', { s: m * 60 }, zn), ...reps(n, () => st('Ligne droite', 'R', { s: 20, free: 1 }, null, 1), () => jog(70)), st('Trot', 'E', { s: 60, free: 1 }, null)], why: 'Vingt secondes vives, relâchées, sans sprinter : tu gagnes en foulée sans te fatiguer.' }; break; }
    case 'longue': {
      const km = Math.max(5, r05(o.km)), sp = o.ph == 'spe' && o.g > 20 && o.rp, name = `Sortie longue, ${X.nf(km)} km`;
      s = sp ? { name, steps: [st('Course facile', 'E', { m: Math.round(km * 650) }, zn), { n: 'Allure objectif', z: 'M', m: Math.round(km * 250), lo: o.rp[0], hi: o.rp[1], q: 1 }, st('Course facile', 'E', { m: Math.round(km * 100) }, zn)], why: 'Tu finis à l’allure de ton objectif sur des jambes déjà fatiguées : la meilleure répétition générale.' }
        : { name, steps: [st('Course facile', 'E', { m: km * 1000 }, zn)], why: 'Le rendez-vous de la semaine : lentement, longtemps, sans regarder le chrono.' }; break; }
    case 'cotes': { const n = clamp(Math.round(V * .22), 6, 12); s = { name: `${n} côtes de 45 s`, steps: [warm(), ...reps(n, () => st('Côte', 'R', { s: 45, free: 1 }, null, 1), () => st('Descente', 'W', { s: 90 })), cool()], why: 'La côte muscle les jambes et le cœur avec moins de chocs que le plat.' }; break; }
    case 'fartlek': { const n = clamp(Math.round(V * .3), 6, 12); s = { name: `${n} × 1 min vive`, steps: [warm(), ...reps(n, () => st('Vite', 'I', { s: 60 }, zn, 1), () => jog(60)), cool()], why: 'Des minutes rapides, des minutes tranquilles : on réveille la vitesse en jouant.' }; break; }
    case 'vma': { const n = clamp(Math.round(V * .085 / .4) + Math.min(2, k), 5, 12); s = { name: `${n} × 400 m`, steps: [warm(), ...reps(n, () => st('Rapide', 'R', { m: 400 }, zn, 1), () => jog(80)), cool()], why: 'Des répétitions courtes et vives pour relever ta vitesse maximale.' }; break; }
    case 'vma2': { const L = V < 34 ? 800 : 1000, n = clamp(Math.round(V * .09 / (L / 1000)) + Math.min(1, k), 3, 6); s = { name: `${n} × ${X.nf(L, 0)} m`, steps: [warm(), ...reps(n, () => st('Rapide', 'I', { m: L }, zn, 1), () => jog(L == 800 ? 120 : 150)), cool()], why: 'Assez long pour que le cœur travaille à plein, assez court pour rester propre.' }; break; }
    case 'seuil': { const t = clamp(Math.round(V * .1 * mid('T', zn) / 60) + 3 * Math.min(3, k), 15, 40), n = t > 26 ? 3 : t > 18 ? 3 : 2, b = Math.max(6, Math.round(t / n)); s = { name: `${n} × ${b} min au seuil`, steps: [warm(), ...reps(n, () => st('Seuil', 'T', { s: b * 60 }, zn, 1), () => jog(120)), cool()], why: 'L’allure que tu tiendrais une heure en course : elle repousse le moment où ça brûle.' }; break; }
    case 'tempo': { const t = clamp(r5(V * .09 * mid('T', zn) / 60), 15, 35), z = zn ? { lo: Math.round(zn.T[1]), hi: Math.round(zn.M[1]) } : {}; s = { name: `${t} min en continu`, steps: [warm(), { n: 'Tempo', z: 'M', s: t * 60, ...z, q: 1 }, cool()], why: 'Un effort soutenu mais maîtrisé : tu apprends à tenir l’allure sans pause.' }; break; }
    case 'spe': {
      const [n, L, r] = { 5: [5, 1000, 120], 10: [V < 30 ? 3 : 4, 2000, 120], 21.1: [3, V < 35 ? 2500 : 3000, 120], 42.2: [3, V < 45 ? 3000 : 4000, 150] }[o.g] || [4, 1000, 120], [lo, hi] = o.rp || zn?.T || [];
      s = { name: `${n} × ${X.nf(L / 1000)} km à l’allure du jour J`, steps: [warm(), ...reps(n, () => ({ n: 'Allure objectif', z: o.g < 21 ? 'T' : 'M', m: L, ...(lo ? { lo: Math.round(lo), hi: Math.round(hi) } : {}), q: 1 }), () => jog(r)), cool()], why: 'On installe dans tes jambes l’allure exacte de ton objectif.' }; break; }
    case 'test': s = { name: 'Test sur 3 km', steps: [warm(15), { n: 'Test', z: 'I', m: 3000, ...(zn ? { lo: Math.round(X.time(3000, o.L) / 3 * .95), hi: Math.round(X.time(3000, o.L) / 3 * 1.02) } : {}), q: 1 }, cool(10)], why: 'Trois kilomètres à fond mais réguliers : je recale ensuite toutes tes allures.' }; break;
    case 'veille': s = { name: '20 min et 4 lignes droites', steps: [st('Course facile', 'E', { s: 1020 }, zn), ...reps(4, () => st('Ligne droite', 'R', { s: 15, free: 1 }, null, 1), () => jog(60))], why: 'On garde les jambes vives sans entamer les réserves.' }; break;
    case 'course': s = { name: `Le jour J : ${G_NAME[o.g]}`, steps: [st('Échauffement', 'E', { s: 600 }, zn), ...X.RACE.map(([n, part, k]) => ({ n, z: o.g < 21 ? 'T' : 'M', m: Math.round(M_OF[o.g] * part), ...(o.rp ? { lo: Math.round(o.rp[0] * k), hi: Math.round(o.rp[1] * k) } : {}), q: 1 }))], why: 'Pars calmement, sois régulière, garde un peu pour la fin. Le travail est fait.' }; break;
    default: return X.make('facile', o, zn);
  }
  if (o.km && s.steps.length > 2 && X.HARD[code] && code != 'course') { // échauffement et retour au calme complètent le volume prévu
    seal(s, zn); const miss = clamp((o.km * .95 - s.km) * mid('E', zn) / 60, 0, 14); s.steps[0].s += Math.round(miss * .6) * 60; s.steps[s.steps.length - 1].s += Math.round(miss * .4) * 60;
  }
  s.code = code; s.key = X.HARD[code] || code == 'longue' ? 1 : 0; return seal(s, zn);
};
// ramène une séance dans le temps disponible ; plus de temps ne veut pas dire plus de fatigue
X.within = (s, min, zn) => {
  const o = JSON.parse(JSON.stringify(s)), T = Math.max(8, min) * 60, tot = () => sum(o.steps, e => dur(e, zn)), was = tot(), easy = (why, cut) => ({ ...X.easyFor(T, zn), why, cut });
  if (was <= T + 45) return { ...o, cut: 0 };
  const works = o.steps.filter(e => e.q), a = o.steps[0], z = o.steps[o.steps.length - 1];
  if (s.code == 'course') return { ...o, cut: 0, over: 1 };
  if (s.code == 'test') return easy('Le test demande plus de temps : garde-le pour un autre jour. Aujourd’hui, on fait tourner les jambes.', 2);
  if (!works.length || s.code == 'longue') { const e = easy(s.code == 'longue' ? 'La sortie longue attendra un jour plus libre : celle-ci entretient l’endurance.' : 'Plus court que prévu, toujours tranquille.', s.code == 'longue' ? 2 : 1); return e; }
  const trim = (e, lo) => { if (e.s && !e.q) { const c = Math.min(e.s - lo, Math.ceil((tot() - T) / 60) * 60); if (c > 0) e.s -= c; } };
  trim(a, s.code == 'marche' ? 180 : 480); trim(z, s.code == 'marche' ? 60 : 300);
  const least = works.length > 5 ? 4 : 2; let n = works.length;
  while (tot() > T + 30 && n > least) { let i = o.steps.length - 1; while (!o.steps[i].q) i--; o.steps.splice(i - 1, 2); n--; }
  if (tot() > T + 30 && works.length == 1) { const w = o.steps.find(e => e.q); if (w.s) w.s = Math.max(480, w.s - Math.ceil((tot() - T) / 60) * 60); }
  if (tot() > T + 60) return easy('Trop court pour bien faire la séance prévue : mieux vaut un footing propre qu’une séance bâclée.', 2);
  o.steps.filter(e => e.q && e.of).forEach((e, i) => { e.i = i + 1; e.of = n; });
  if (s.code == 'foulees') o.name = `${X.hm(Math.round(tot() / 60) * 60)} et ${n} lignes droites`; else if (works.length > 1) o.name = o.name.replace(/^\d+/, n); else if (/^\d+ min/.test(o.name)) o.name = o.name.replace(/^\d+/, Math.round(o.steps.find(e => e.q).s / 60));
  return { ...seal(o, zn), cut: 1 };
};
X.easyFor = (T, zn) => { const m = Math.max(8, Math.floor(T / 60)); return { ...seal({ name: `${X.hm(m * 60)} faciles`, steps: [st('Course facile', 'E', { s: m * 60 }, zn)], why: 'Tu dois pouvoir parler sans t’essouffler.' }, zn), code: 'facile', key: 0 }; };
// jour J : départ retenu, milieu régulier, fin plus vive ; la moyenne tombe juste sur l'objectif
X.RACE = [['Départ retenu', .1, 1.015], ['En rythme', .7, 1], ['Finir fort', .2, .9925]];
X.splits = (g, target) => {
  const M = M_OF[g], p = target / M, step = g > 20 ? 5000 : 1000, o = [], at = m => { let t = 0, a = 0; for (const [, part, k] of X.RACE) { const L = Math.min(Math.max(0, m - a), M * part); t += L * p * k; a += M * part; } return t; };
  for (let m = step; m < M + step; m += step) { const e = Math.min(m, M), b = m - step; if (e - b < 1) break; o.push({ m: e, p: (at(e) - at(b)) / (e - b) * 1000, t: at(e) }); } return o;
};
// bilan d'une semaine terminée
X.review = (ctx, pl, mon) => {
  const { acts, P } = ctx, w = X.week(acts, mon, pl), v = X.week(acts, X.add(mon, -7), pl), L = ctx.lvl?.L, pts = m => sum(acts.filter(a => a.date >= m && a.date < X.add(m, 7)), a => X.load(a, P, L)), ss = (w.plan?.ss || []).filter(s => !s.moved2), done = ss.filter(s => s.done).length, up = v.km ? (w.km / v.km - 1) * 100 : 0, runs = acts.filter(a => a.sport == 'course' && a.date >= mon && a.date < X.add(mon, 7)), fast = L ? runs.filter(a => !X.HARD[a.sc] && a.s > 900 && a.s / (a.m?.eq || a.km * 1000) * 1000 < X.zones(L).E[0] - 8).length : 0, o = [];
  if (!w.n) return { ...w, v, pts: pts(mon), done, of: ss.length, head: 'Semaine sans course', txt: ['Ça arrive. Repars par une sortie facile, sans chercher à rattraper ce qui a manqué.'] };
  if (ss.length) o.push(done >= ss.length ? 'Toutes les séances prévues sont faites.' : `${done} séance${done > 1 ? 's' : ''} sur ${ss.length} : le plan de la suite en tient compte.`);
  if (up > 25 && v.km > 8) o.push(`Ton volume a grimpé de ${X.nf(up, 0)} % d’un coup : stabilise-le cette semaine.`); else if (up < -25 && !w.plan?.rec) o.push('Semaine plus légère que la précédente : idéale pour repartir fraîche.');
  o.push(fast ? `${fast > 1 ? fast + ' sorties faciles ont été courues' : 'Une sortie facile a été courue'} trop vite. Ton objectif de la semaine : ralentir celles-là.` : 'Tes sorties faciles l’étaient vraiment : garde cette discipline.');
  return { ...w, v, pts: pts(mon), done, of: ss.length, head: ss.length && done >= ss.length ? 'Semaine complète' : up > 25 && v.km > 8 ? 'Semaine chargée' : 'Semaine utile', txt: o };
};
X.shorter = (s, f, zn) => { // version allégée
  const t = JSON.parse(JSON.stringify(s)), w = t.steps.filter(e => e.q);
  if (w.length > 2) { const n = Math.max(2, Math.round(w.length * f)), i = t.steps.indexOf(w[n]), j = t.steps.lastIndexOf(w[w.length - 1]); t.steps.splice(i - 1, j - i + 2); t.steps.filter(e => e.q).forEach((e, x) => { e.i = x + 1; e.of = n; }); t.name = t.name.replace(/^\d+/, n); }
  else { for (const e of t.steps) { if (e.s && (!e.q || w.length < 3)) e.s = Math.max(300, r5(e.s * f / 60) * 60); if (e.m) e.m = Math.round(e.m * f / 100) * 100; } const m = Math.round(sum(t.steps, e => dur(e, zn)) / 60); t.name = t.code == 'longue' ? `Sortie longue, ${X.nf(sum(t.steps, e => e.m || 0) / 1000)} km` : t.steps.length == 1 ? `${X.hm(m * 60)} ${/très/.test(t.name) ? 'très faciles' : 'faciles'}` : t.name + ', version courte'; }
  t.court = 1; return seal(t, zn);
};
X.say = e => (e.m ? e.m < 1000 ? e.m + ' m' : X.nf(e.m / 1000, 2) + ' km' : e.s % 60 ? e.s < 60 ? e.s + ' s' : X.ms(e.s) : e.s / 60 + ' min');
X.recap = s => { // lecture courte des étapes, répétitions regroupées
  const o = []; const w = s.steps.filter(e => e.q);
  for (let i = 0; i < s.steps.length; i++) { const e = s.steps[i]; if (e.of > 1) { if (e.i == 1) o.push({ n: `${e.of} × ${X.say(e)}`, d: e.lo ? X.rng(e.lo, e.hi) : e.z == 'R' ? 'effort vif, relâché' : 'à l’aise', z: e.z, r: s.steps[i + 1]?.q ? '' : `${s.steps[i + 1]?.n.toLowerCase()} ${X.say(s.steps[i + 1] || e)} entre chaque` }); continue; } const p = s.steps[i - 1]; if (p?.of > 1 && p.i < p.of) continue; o.push({ n: `${e.n}, ${X.say(e)}`, d: e.lo ? X.rng(e.lo, e.hi) : e.z == 'W' ? 'en marchant' : 'à l’aise', z: e.z, r: '' }); }
  return o;
};

// ---------------------------------------------------------------- plan
// par objectif : volume maximal (4 séances), sortie longue maximale, semaines d'affûtage
const CAP = { 5: [30, 12, 1], 10: [42, 16, 1], 21.1: [55, 20, 2], 42.2: [72, 32, 3], 0: [38, 16, 0] }, TAP = { 1: [.5], 2: [.7, .45], 3: [.8, .6, .4] };
X.PH = { base: 'Bâtir la base', dev: 'Développer la vitesse', spe: 'Préparer l’allure', affutage: 'Affûter', forme: 'Entretenir' };
X.MODES = [['forme', 'Garder la forme'], ['reprise', 'Reprendre en douceur'], ['endurance', 'Courir plus longtemps'], ['vitesse', 'Courir plus vite']]; X.MODE = Object.fromEntries(X.MODES);
X.span = (g, days) => ({ min: g ? 3 : 8, max: g == 42.2 ? 26 : 24 });
X.anchor = (o, acts, today) => { // point de départ mémorisé du plan
  const v = Math.max(X.recent(acts, today), +o.vol || 0), D = o.days.length, past = Math.max(0, ...[...Array(44)].map((_, k) => { const m = X.add(X.mon(today), -7 * (k + 4)); return [0, 1, 2, 3].reduce((s, j) => s + X.weekKm(acts, X.add(m, 7 * j)), 0) / 4; })), back = !+o.g && o.mode == 'reprise' && past >= 10; // déjà coureuse : la reprise part plus haut que celle d'une débutante
  return { g: +o.g || 0, ...(+o.g ? {} : { mode: o.mode || 'forme' }), ...(o.wmax ? { wmax: +o.wmax } : {}), ...(back ? { back: v < 5 ? 2 : 1 } : {}), date: o.g ? o.date : '', days: [...o.days].sort(), longDay: o.longDay || 0, t: o.t || 0, created: today, start: X.mon(today), v0: +clamp(back ? Math.max(v, past * .4) : v || 6, D * 2.5, 90).toFixed(1), l0: +Math.max(0, ...acts.filter(a => a.sport == 'course' && a.date >= X.add(today, -35)).map(a => a.km)).toFixed(1), novice: v < 7 && !back ? 1 : 0 };
};
const gap = (a, b) => { const x = Math.abs(a - b); return Math.min(x, 7 - x); };
X.longDay = A => A.days.includes(A.longDay) ? A.longDay : A.days.includes(7) ? 7 : A.days.includes(6) ? 6 : A.days[A.days.length - 1];

X.plan = ctx => {
  const { P, acts, today } = ctx, A = P.plan; if (!A || !A.days?.length) return null;
  const L = ctx.lvl?.L, zn = L ? X.zones(L) : null, g = A.g, runs = acts.filter(a => a.sport == 'course');
  let start = A.start, v0 = A.v0, cyc = 0;
  if (!g) while (X.diff(today, start) >= 56) { start = X.add(start, 56); v0 = Math.max(v0 * .9, X.recent(runs, start)); cyc++; }
  const n = g ? Math.round(X.diff(X.mon(A.date), start) / 7) + 1 : 8; if (n < 1) return null;
  const [cap, lmax, tp0] = CAP[g], tp = Math.min(tp0, Math.max(0, n - 1)), mode = g ? '' : A.mode || 'forme';
  const lay = ds => { const days = [...ds].sort((a, b) => a - b), D = days.length, lg = X.longDay({ ...A, days }), oth = days.filter(d => d != lg).sort((a, b) => (b == A.hard) - (a == A.hard) || gap(b, lg) - gap(a, lg)), q1 = D >= 3 ? oth[0] : 0, q2 = D >= 4 ? oth.filter(d => d != q1 && gap(d, q1) >= 2)[0] || 0 : 0; return { days, D, lg, oth, q1, q2, share: { 1: 1, 2: .56, 3: .42, 4: .35 }[D] || .31 }; };
  const now = lay(A.days), old = (A.hist || []).map(h => ({ to: h.to, l: lay(h.days) })), { D } = now, wi = clamp(Math.floor(X.diff(X.mon(today), start) / 7), 0, n - 1), rem = n - 1 - wi;
  const peak = Math.max(v0, Math.min(cap * ({ 1: .4, 2: .62, 3: .85, 4: 1, 5: 1.15 }[D] || 1.3), v0 * 2.3));
  const target = g ? A.t || (L ? X.time(M_OF[g], L * X.gain(rem)) : 0) : 0, band = t => [t / M_OF[g] * 1000 * .985, t / M_OF[g] * 1000 * 1.015], rp = target ? band(target) : null, nowT = g && L ? X.time(M_OF[g], L) : 0;
  const weeks = [], cnt = {}, cq = {}, offs = P.off || [], light = P.light || {}; let v = v0, f = 1, pf = 1, gone = 0, topK = 0, topL = A.l0 || 0;
  const rpAt = w => !target ? null : !nowT || nowT <= target ? rp : band(target + (nowT - target) * clamp(1 - (w - wi + 1) / (rem + 1), 0, 1));
  let W0 = 0; const mk = (c, o) => { cnt[c] = (cnt[c] || 0) + 1; return X.make(c, { ...o, k: cnt[c] - 1, L, g, rp: c == 'course' ? rp : rpAt(W0) }, zn); };
  for (let w = 0; w < n; w++) {
    W0 = w; const ws = X.add(start, 7 * w), left = n - 1 - w, tap = left < tp, eased = !!light[ws] && !tap, rec = !tap && w % 4 == 3 && left > tp || eased, N = n - tp, { days, D, lg, oth, q1, q2, share } = old.find(h => ws < h.to)?.l || now, away = sum([0, 1, 2, 3, 4, 5, 6], k => offs.some(o => o.a <= X.add(ws, k) && o.b >= X.add(ws, k)) ? 1 : 0);
    if (!away && gone >= 5) { pf = Math.min(pf, gone <= 8 ? .92 : gone <= 15 ? .82 : gone <= 29 ? .68 : .55); } const soft = !away && gone >= 9 || A.back && w < 4; // retour de pause : on repart plus bas, sans séance rapide
    const ph = tap ? 'affutage' : g ? w < Math.round(N * .34) ? 'base' : w < Math.round(N * .7) ? 'dev' : 'spe' : w < 3 ? 'base' : 'dev';
    if (w && !rec && !tap && pf >= 1) v = Math.min(peak, v * (mode == 'reprise' ? 1.08 : 1.07));
    const V = (tap ? v * TAP[tp][tp - 1 - left] : rec ? v * .75 : v) * f * pf, ss = [], race = g && left == 0, rd = race ? X.dow(A.date) : 0;
    const nov = A.novice && w < 8, put = (d, s) => { const date = X.add(ws, d - 1); if (date < A.created || race && d >= rd || A.edit && date < A.edit && date >= X.mon(A.edit) && !(A.hist?.[A.hist.length - 1]?.days || days).includes(d)) return; if (A.wmax && d <= 5 && d != lg && s.min > A.wmax && s.code != 'course') { const c = X.within(s, A.wmax, zn); s = { ...c, why: c.cut == 2 ? c.why : s.why }; } ss.push({ date, ...s }); };
    gone = away == 7 ? gone + 7 : away ? (offs.some(o => o.b >= X.add(ws, 6)) ? gone + away : away >= 5 ? away : 0) : 0;
    if (nov) (D > 3 ? [...new Set([q1, q2 || oth[1], lg])] : days).forEach(d => put(d, X.make('marche', { k: w }, zn))); // débutante : trois sorties au plus, le temps que les tendons s'habituent
    else if (A.back == 2 && w < 2) days.forEach(d => put(d, X.make('marche', { k: 3 + w }, zn)));
    else if (race) { days.filter(d => d < rd).slice(-2).forEach((d, i, l) => put(d, rd - d == 1 || i == l.length - 1 ? mk('veille', {}) : mk('facile', { km: 5, max: 40 }))); }
    else {
      const big = mode == 'endurance' ? { base: .44, dev: .48 } : g > 40 ? { base: .42, dev: .5, spe: .58 } : g > 20 ? { base: .39, dev: .43, spe: .47 } : {}, lk = clamp(Math.max(V * Math.max(share, big[ph] || 0), Math.min((A.l0 || 0) * (rec || tap ? .7 : .95), V * .55)), 5, topL ? Math.min(lmax, Math.max(topL * 1.15, topL + 1.5, 5)) : lmax), Q = [];
      const seqB = mode == 'reprise' ? ['foulees'] : mode == 'endurance' ? ['foulees', 'tempo'] : mode == 'vitesse' ? ['fartlek', 'cotes', 'vma'] : ['foulees', 'cotes', 'fartlek'], seqD = mode == 'reprise' ? ['foulees', 'fartlek'] : mode == 'endurance' ? ['tempo', 'foulees', 'seuil', 'foulees'] : mode == 'vitesse' ? ['vma', 'vma2', 'cotes', 'fartlek'] : ['vma', 'seuil', 'vma2', 'tempo'], seqS = g ? ['spe', 'seuil', 'spe', 'vma2'] : seqD, sq = ph == 'base' ? seqB : ph == 'dev' ? seqD : seqS;
      if (!rec && !tap) cq[ph] = (cq[ph] ?? -1) + 1;
      const c1 = soft ? A.back && w < 2 ? 'facile' : 'foulees' : rec ? (eased || ph == 'spe' || mode == 'reprise' || (!L && w < 3) ? 'foulees' : 'test') : tap ? 'spe' : sq[cq[ph] % sq.length];
      if (q1) Q.push([q1, mk(c1 == 'spe' && !rp ? 'seuil' : c1, { V, km: V * .28, ph })]);
      else if (D == 2 && w % 2 && ph != 'base') Q.push([oth[0], mk(c1 == 'spe' && !rp ? 'seuil' : c1, { V: V * 1.2, km: V * .4, ph })]);
      if (q2) Q.push([q2, mk(soft ? 'facile' : (ph == 'base' && mode != 'vitesse') || rec || tap || mode == 'reprise' || mode == 'endurance' ? 'foulees' : ({ vma: 'tempo', vma2: 'seuil', seuil: 'fartlek', tempo: 'vma', spe: 'foulees', cotes: 'seuil', fartlek: 'tempo' }[c1] || 'foulees'), { V: V * .8, km: V * .2, ph })]);
      const used = Q.map(q => q[0]), E = days.filter(d => d != lg && !used.includes(d)), rem = V - lk - sum(Q, q => q[1].km);
      Q.forEach(q => put(q[0], q[1])); put(lg, mk('longue', { km: lk, ph, V })); E.forEach(d => put(d, mk('facile', { km: clamp(rem / E.length, 4, Math.max(5, lk * .75)) })));
    }
    // garde-fou : jamais plus de 12 % au-dessus de la plus grosse semaine déjà prévue
    if (!race && !nov && topK && ss.length == D) {
      const lim = Math.max(topK * 1.12, topK + 1.5), over = () => sum(ss, s => s.km) - lim, swap = (s, t) => { const d = s.date; for (const q of Object.keys(s)) delete s[q]; delete t.court; Object.assign(s, t, { date: d }); };
      if (over() > .3) { const l = ss.find(s => s.code == 'longue'); if (l) { const km = Math.max(5, l.km - over(), l.km * .72); if (km < l.km - .4) swap(l, X.make('longue', { km, ph, V, g, rp: rpAt(w) }, zn)); } }
      for (const s of ss.filter(s => s.code == 'facile').sort((a, b) => b.km - a.km)) if (over() > .3 && s.km > 4) swap(s, X.make('facile', { km: Math.max(4, s.km - over()) }, zn));
      for (const s of ss.filter(s => X.HARD[s.code]).sort((a, b) => b.km - a.km)) if (over() > .8 && s.steps.filter(e => e.q).length > 1) swap(s, X.shorter(s, Math.max(.6, 1 - over() / s.km), zn));
    }
    if (!race && !rec && !tap && ss.length == D) { topK = Math.max(topK, sum(ss, s => s.km)); topL = Math.max(topL, ...ss.map(s => s.km)); }
    if (race) ss.push({ date: A.date, ...mk('course', {}) });
    ss.sort((a, b) => a.date < b.date ? -1 : 1);
    for (const s of ss) if (offs.some(o => o.a <= s.date && o.b >= s.date)) { s.off = 1; s.pause = 1; }
    const wk = { w, start: ws, ph, rec, eased, away, race: !!race, ss, km: sum(ss.filter(s => !s.pause), s => s.km) }; weeks.push(wk);
    const end = X.add(ws, 6);
    if (ws <= today) { // rapprochement avec ce qui a été couru
      const mine = runs.filter(a => a.date >= ws && a.date <= end && (a.km >= 1.5 || a.s > 720)).sort((a, b) => a.date < b.date ? -1 : 1), free = new Set(mine.map(a => a.id));
      for (const s of ss) { const a = mine.find(a => free.has(a.id) && a.date == s.date); if (a) { s.done = a.id; free.delete(a.id); } }
      for (const s of ss) if (!s.done) { const a = mine.filter(a => free.has(a.id) && Math.abs(X.diff(a.date, s.date)) <= 2 && (s.date <= today || a.sc == s.code)).sort((a, b) => Math.abs(X.diff(a.date, s.date)) - Math.abs(X.diff(b.date, s.date)))[0]; if (a) { s.done = a.id; free.delete(a.id); } }
      wk.did = sum(mine, a => a.km); wk.extra = [...free];
      if (end < today && !(w == 0 && A.created > ws) && wk.km && !away) { // la suite s'ajuste à ce qui est vraiment fait
        const r = wk.did / wk.km, ez = mine.filter(a => a.rpe && !X.HARD[a.sc]), hard = ez.length && sum(ez, a => a.rpe) / ez.length > 6;
        f = clamp(f * (r < .15 ? .85 : r < .6 ? .9 : r < .8 ? .96 : r > 1.25 ? 1.03 : r > .9 && f < 1 ? 1.03 : 1) * (hard ? .95 : 1), .55, 1.15); wk.f = f; wk.r = r;
      }
    }
    if (pf < 1 && !away && ws <= X.add(today, 400)) pf = Math.min(1, pf * 1.1);
  }
  const pl = { weeks, n, target, rp, zn, peak, start, g, mode, date: A.date, end: g ? A.date : X.add(start, 7 * n - 1), cyc };
  pl.cur = weeks.find(w => w.start <= today && X.add(w.start, 6) >= today) || null;
  pl.warn = g > 40 && Math.max(...weeks.map(w => Math.max(0, ...w.ss.filter(s => s.code == 'longue').map(s => s.km)))) < 25 ? 'Ton volume actuel est juste pour un marathon à cette date. Un semi-marathon, ou une date plus lointaine, serait plus prudent.' : g > 20 && v0 < 12 && n < 10 ? 'Le délai est court pour ton volume actuel : vise d’abord de finir à l’aise.' : '';
  X.adjust(pl, ctx); return pl;
};
X.gain = n => 1 + Math.min(.055, n * .004); // progression raisonnable de l'indice en n semaines

X.adjust = (pl, ctx) => { // semaine en cours : séances manquées et choix de l'utilisatrice
  const { today, P } = ctx, W = pl.cur, ov = P.ov || {};
  for (const w of pl.weeks) for (const s of [...w.ss]) {
    const o = ov[s.date + ':' + s.code]; if (!o || s.done) continue;
    if (o.a == 'repos') s.off = 1;
    else if (o.a == 'court') Object.assign(s, X.shorter(s, .65, pl.zn));
    else if (o.a == 'code') { const c = X.make(o.c, { km: 6, V: 24, L: ctx.lvl?.L, g: pl.g, rp: pl.rp }, pl.zn); Object.assign(s, c, { from: s.code }); }
    else if (o.a == 'to' && o.d >= today) { s.moved = s.date; s.date = o.d; }
  }
  const pain = X.pain?.(ctx); pl.pain = pain; if (pain) { // les prochaines sorties deviennent une reprise progressive
    const from = pain.st == 'reprise' ? today : X.add(today, 1); let k = pain.st == 'reprise' ? pain.step : 1; for (const s of pl.weeks.flatMap(w => w.ss).filter(s => s.date >= from && !s.done && !s.off && s.code != 'course').sort((a, b) => a.date < b.date ? -1 : 1)) { if (k > 3) break; const b = X.backRun(k++, pl.zn), d = s.date; for (const q of Object.keys(s)) if (q != 'moved' && q != 'from') delete s[q]; Object.assign(s, b, { date: d }); } }
  if (W) {
    const late = W.ss.filter(s => s.date < today && !s.done && !s.off); late.forEach(s => s.miss = 1);
    const k = pain ? null : late.filter(s => s.key).pop(); // une séance clé manquée prend la place d'une séance facile
    if (k) { const e = W.ss.find(s => s.date >= today && !s.done && !s.key && !s.off && !W.ss.some(x => x != s && x.key && !x.miss && !x.off && Math.abs(X.diff(x.date, s.date)) <= 1)); if (e) { const d = e.date; Object.assign(e, JSON.parse(JSON.stringify(k)), { date: d, moved: k.date, miss: 0 }); k.moved2 = d; } }
  }
  for (const w of pl.weeks) { w.ss.sort((a, b) => a.date < b.date ? -1 : 1); w.km = sum(w.ss.filter(s => !s.off && !s.moved2), s => s.km); }
};

// ce que le coach dit aujourd'hui
X.now = (ctx, pl) => {
  const { today, P, acts, form } = ctx, zn = pl?.zn, all = pl ? pl.weeks.flatMap(w => w.ss) : [], open = s => !s.done && !s.off && !s.miss, next = all.find(s => s.date > today && open(s)) || null;
  const f = form[form.length - 1], prev = form[form.length - 2] || f, ran = acts.find(a => a.sport == 'course' && a.date == today && (a.km >= 1.5 || a.s > 720)), feel = ctx.days?.[today]?.f || (P.feel?.date == today ? P.feel.v : '');
  if (ran) return { st: 'fait', a: ran, next, f };
  const s = all.find(x => x.date == today && open(x));
  if (feel == 'douleur' && !pl?.pain) return { st: 'repos', head: 'On ne force pas', why: 'Une douleur n’est pas une fatigue : aucune course aujourd’hui.', next, f, was: s };
  const pain = pl?.pain, ov = X.overload ? X.overload(ctx) : { lv: 0 };
  if (pain?.st == 'stop') return { st: 'repos', head: 'On ne force pas', why: pain.urg ? 'Pas de course avant un avis médical. Si c’est en cours, appelle le 15 ou le 112.' : 'Une douleur n’est pas une fatigue : aucune course aujourd’hui. ' + (pain.see ? 'Celle-ci mérite l’avis d’un médecin ou d’un kinésithérapeute.' : 'Marche, bouge doucement, et on refait le point demain.'), next, f, was: s, pain };
  if (pain?.st == 'attente') return { st: 'repos', head: 'Et ta douleur ?', why: `Tu avais mal ${X.ZN[pain.z]} ${pain.ago == 1 ? 'hier' : `il y a ${pain.ago} jours`}. Dis-moi si c’est passé : on reprendra par une sortie courte.`.replace(/  +/g, ' '), next, f, was: s, pain, ask: 1 };
  if (X.paused?.(P, today)) return { st: 'repos', head: 'Tu es en pause', why: `Le plan reprend après le ${X.dfr(X.paused(P, today).b)}, un cran plus bas pour repartir en douceur.`, next, f, off: 1 };
  if (!s) return { st: 'repos', head: 'Repos aujourd’hui', why: next ? `Ton corps assimile le travail. Prochaine séance : ${X.when(next.date, today)}.` : 'Rien de prévu.', next, f };
  if (s.back) return { st: 'go', s, why: s.why, next, f, pain };
  const hot = ov.hot, burnt = ov.burnt;
  if (s.code != 'course' && P.garde != today && (feel == 'fatigue' || hot || ov.lv >= 2 && s.key)) {
    if (burnt && feel == 'fatigue') return { st: 'repos', head: 'Repos conseillé', why: 'Tu te sens fatiguée et tes derniers jours ont été chargés. Un jour sans courir te fera plus progresser.', next, f, was: s, ov };
    const t = s.key && s.code != 'longue' ? X.make('facile', { km: 5, max: 40 }, zn) : X.shorter(s, .65, zn);
    return { st: 'go', s: { ...t, date: today }, was: s, why: feel == 'fatigue' ? `Tu te sens fatiguée : j’allège. ${s.key ? 'La séance prévue attendra un meilleur jour.' : ''}` : `${ov.why?.[0]?.[1] || 'Ta fatigue a grimpé vite ces derniers jours.'} J’allège la séance prévue (${s.name}).`, next, f, soft: 1, ov };
  }
  return { st: 'go', s, why: feel == 'bien' && s.key ? s.why + ' Tu te sens en forme : c’est le bon jour.' : s.moved ? `Séance reprise du ${X.dfr(s.moved, { weekday: 'long' })}. ${s.why}` : s.why, next, f };
};
X.when = (d, today) => { const n = X.diff(d, today); return n == 0 ? 'aujourd’hui' : n == 1 ? 'demain' : n > 1 && n < 7 ? X.dfr(d, { weekday: 'long' }) : X.dfr(d, { weekday: 'long', day: 'numeric', month: 'long' }); };

// ---------------------------------------------------------------- bilan d'une séance
X.score = a => { // part des étapes rapides dans la cible
  const w = (a.log || []).filter(e => e.q && e.lo && e.d > 50); if (!w.length) return null;
  return Math.round(100 * sum(w, e => { const p = e.s / e.d * 1000, x = p < e.lo ? (e.lo - p) / e.lo : p > e.hi ? (p - e.hi) / e.hi : 0; return Math.max(0, 1 - Math.max(0, x - .005) * 12); }) / w.length);
};
X.debrief = (a, ctx, pl) => {
  const m = a.m || {}, L = ctx.lvl?.L, zn = L ? X.zones(L) : null, o = [], before = ctx.acts.filter(b => b.sport == a.sport && b.id != a.id && (b.date < a.date)), sc = X.score(a); let head = 'Sortie bouclée';
  const p = a.s / a.km, eq = m.eq ? a.s / m.eq * 1000 : p, hard = X.HARD[a.sc];
  if (a.sport == 'course') {
    let rec = null; if (m.be && before.length > 3) for (const [D, n] of X.DIST) if (D >= 1000 && m.be[D] && !before.some(b => b.m?.be?.[D] <= m.be[D])) { const old = Math.min(...before.map(b => b.m?.be?.[D] || Infinity)); if (isFinite(old) && (!L || X.idx(D, m.be[D]) > L * .92)) rec = { n, t: m.be[D], old }; }
    const w = (a.log || []).filter(e => e.q && e.lo && e.d > 50);
    if (sc != null) {
      const ps = w.map(e => e.s / e.d * 1000), fast = Math.min(...ps), slow = Math.max(...ps), up = w.filter(e => e.s / e.d * 1000 < e.lo - 4).length, down = w.filter(e => e.s / e.d * 1000 > e.hi + 4).length;
      head = sc >= 85 ? 'Séance maîtrisée' : sc >= 60 ? 'Bon travail, allure à stabiliser' : 'Séance difficile';
      o.push(w.length > 1 ? `Tes ${w.length} répétitions vont de ${X.ms(fast)} à ${X.ms(slow)} /km pour une cible de ${X.rng(w[0].lo, w[0].hi)}.` : `Tu as tenu ${X.ms(ps[0])} /km pour une cible de ${X.rng(w[0].lo, w[0].hi)}.`);
      if (up > w.length / 2) o.push('Tu cours plus vite que demandé : garde cette énergie pour finir aussi fort que tu commences.'); else if (down > w.length / 2) o.push('C’était un cran trop rapide pour aujourd’hui. Rien de grave : je surveille, et j’ajuste si ça se répète.'); else if (slow - fast < 12 && w.length > 2) o.push('Moins de douze secondes entre la plus rapide et la plus lente : c’est très régulier.');
    } else if (!hard && zn && a.s > 900 && eq < zn.E[0] - 8) { head = 'Un peu vite pour une sortie facile'; o.push(`${X.ms(eq)} /km ramené au plat, alors que ton endurance se travaille entre ${X.rng(zn.E[0], zn.E[1])}. Ralentir te rendra plus rapide.`); }
    else if (a.km >= 1.15 * Math.max(0, ...before.slice(0, 12).map(b => b.km)) && a.km > 7) { head = 'Ta plus longue sortie depuis un moment'; o.push(`${X.nf(a.km)} km : ton endurance vient de franchir un cap.`); }
    if (m.neg != null && !hard) { if (m.neg > 5) o.push(`Seconde moitié ${X.nf(m.neg, 0)} % plus lente : pars plus calmement, tu finiras mieux.`); else if (m.neg < -2) o.push(`Seconde moitié ${X.nf(-m.neg, 0)} % plus rapide : très bonne gestion.`); else if (a.km > 4) o.push('Allure régulière du début à la fin.'); }
    if (m.dec > 7 && a.s > 2400 && !hard) o.push(`À allure égale, ton pouls a dérivé de ${X.nf(m.dec, 0)} % : bois davantage et démarre plus lentement.`);
    if (rec) { head = `Nouveau record sur ${rec.n}`; o.unshift(`${X.ms(rec.t)}, soit ${X.ms(Math.max(1, rec.old - rec.t))} de mieux.`); }
  } else o.push(`${X.nf(a.km)} km à ${X.pace(a.sport, a.km * 1000, a.s)} : de l’endurance gagnée sans chocs pour les jambes.`);
  if (a.rpe >= 8 && !hard) o.push('Tu l’as trouvée dure : la prochaine sera douce.');
  if (!o.length) o.push(a.km < 1.5 ? 'Courte, mais faite : c’est la régularité qui paie.' : 'C’est fait, et c’est ce qui compte.');
  return { head, txt: o, sc };
};

// ---------------------------------------------------------------- objectifs proposés d'après les performances
X.records = acts => X.DIST.map(([m, n]) => { let b = null; for (const a of acts) { const t = a.sport == 'course' && a.m?.be?.[m]; if (t && (!b || t < b.t)) b = { t, a }; } return { m, n, ...(b || {}) }; });
X.offers = ctx => {
  const { acts, today, lvl } = ctx, o = [], runs = acts.filter(a => a.sport == 'course'), R = X.records(runs.filter(a => a.date >= X.add(today, -180))), mon = X.mon(today);
  const b = [3, 4, 2, 1].map(i => R[i]).find(r => r?.t);
  if (b) { const pr = lvl ? X.time(b.m, lvl.L) : b.t; o.push({ type: 'perf', m: b.m, n: b.n, base: b.t, target: Math.min(Math.round(b.t * .985), Math.max(Math.round(b.t * .95), Math.round(pr * .995))), from: today, due: X.add(today, 42) }); }
  const l = Math.max(0, ...runs.filter(a => a.date >= X.add(today, -35)).map(a => a.km)); o.push({ type: 'long', base: l, target: Math.max(5, r05(l * 1.12)), from: today, due: X.add(today, 28) });
  const D = ctx.P.plan?.days?.length || 3; o.push({ type: 'reg', base: D, target: 4 * D, from: mon, due: X.add(mon, 27) }); return o;
};
X.goalName = g => g.type == 'perf' ? `${g.n} en ${X.ms(g.target)}` : g.type == 'vol' ? `${X.nf(g.target)} km dans la semaine` : g.type == 'reg' ? `${g.target} séances en 4 semaines` : `Une course de ${X.nf(g.target)} km`;
X.goalBase = g => g.type == 'perf' ? `Ton record actuel : ${X.ms(g.base)}` : g.type == 'vol' ? `Ton repère : ${X.nf(g.base)} km par semaine` : g.type == 'reg' ? `Soit ${g.base} par semaine, sans en sauter` : g.base ? `Ta plus longue des cinq dernières semaines : ${X.nf(g.base)} km` : 'Pour commencer';
X.goalState = (g, acts) => {
  const l = acts.filter(a => a.sport == 'course' && a.date >= g.from && a.date <= g.due && !(a.demo && !g.demo));
  if (g.type == 'perf') { const b = Math.min(Infinity, ...l.map(a => a.m?.be?.[g.m] || Infinity)); return { ok: b <= g.target, k: isFinite(b) ? Math.min(1, g.target / b) : 0, t: isFinite(b) ? `Meilleur depuis le départ : ${X.ms(b)}` : 'Pas encore de tentative' }; }
  const v = g.type == 'reg' ? l.length : g.type == 'vol' ? sum(l, a => a.km) : Math.max(0, ...l.map(a => a.km)); return { ok: v >= g.target, k: Math.min(1, v / g.target), t: g.type == 'reg' ? `${v} sur ${g.target}` : `${X.nf(v)} km sur ${X.nf(g.target)}` };
};

// ---------------------------------------------------------------- segments
X.match = (p, d, s) => {
  const g = s.g || (s.g = X.unpack(s.p)); if (p.length < 3 || g.length < 2) return null;
  const gd = dist(g), L = gd[gd.length - 1], A = g[0], B = g[g.length - 1], M = g[g.length >> 1]; let b = null;
  for (let i = 0; i < p.length; i++) { if (hav(p[i], A) > 35) continue; let mid = false; for (let j = i + 1; j < p.length && d[j] - d[i] < L * 1.15 + 40; j++) { if (hav(p[j], M) < 60) mid = true; if (mid && d[j] - d[i] > L * .85 - 40 && hav(p[j], B) < 35) { const t = p[j][3] - p[i][3]; if (t > 0 && (!b || t < b)) b = t; } } }
  return b;
};

// ---------------------------------------------------------------- messages hors séance
X.messages = (ctx, pl) => {
  const { today, P } = ctx, o = [], h = P.rh || '08:00'; if (!pl) return o;
  for (const s of pl.weeks.flatMap(w => w.ss)) { const n = X.diff(s.date, today); if (n < 0 || n > 13 || s.done || s.off || s.miss) continue; o.push({ d: s.date, h, t: s.code == 'course' ? 'C’est aujourd’hui !' : s.name, b: `${X.hm(s.min * 60)}, ${X.nf(s.km)} km. ${s.why}`, s }); }
  return o.sort((a, b) => a.d < b.d ? -1 : 1);
};
X.week = (acts, mon, pl) => { const l = acts.filter(a => a.date >= mon && a.date < X.add(mon, 7)), r = l.filter(a => a.sport == 'course'), w = pl?.weeks.find(w => w.start == mon); return { n: r.length, km: sum(r, a => a.km), s: sum(l, a => a.s), up: sum(l, a => a.up), plan: w }; };
if (typeof module != 'undefined') module.exports = X;
})(typeof globalThis != 'undefined' ? globalThis : this);
