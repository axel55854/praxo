// Praxo, exemples : quatorze semaines fictives, calculées à l'ouverture et jamais enregistrées
(function (G) {
'use strict';
const X = G.PX;
const loop = (km, k, la, lo, alt, amp) => { // boucle fermée de longueur donnée
  const n = Math.round(km * 28), q = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, r = 1 + .23 * Math.sin(2 * t + k) + .15 * Math.sin(3 * t + k * 2.1) + .06 * Math.sin(5 * t + k) + .025 * Math.sin(11 * t + k * 3); q.push([Math.sin(t + k) * r, Math.cos(t + k) * r * 1.45, alt + amp * (Math.sin(t * 2 + k) + .45 * Math.sin(t * 5 + k) + .2 * Math.sin(t * 9))]); }
  const at = s => q.map(z => [la + (z[0] - q[0][0]) * s, lo + (z[1] - q[0][1]) * s, z[2]]), d = X.dist(at(.01)); return at(.01 * km / (d[d.length - 1] / 1000));
};
X.demo = today => {
  const H = [48.405, 2.69], R = { a: loop(6.4, 1, ...H, 88, 7), b: loop(8.3, 2.4, ...H, 92, 14), c: loop(11.6, 4.1, ...H, 95, 22), d: loop(14.2, 5.3, ...H, 90, 18), v: loop(34, 3.2, ...H, 98, 30) };
  const P = { hmax: 187, hrest: 58 }, out = [], tracks = {}; let sd = 11; const rnd = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; };
  const add = (ago, key, name, code, base, o = {}) => {
    const lp = R[key], D = X.dist(lp), T = D[D.length - 1], bike = key == 'v', st = o.steps, p = [], log = []; let t = 0, h = 98, i = 0, s0 = 0, d0 = 0; const end = o.km ? o.km * 1000 : T, n = Math.round(end / 34);
    for (let j = 0; j <= n; j++) {
      const x = end * j / n, y = x % T; let u = D.findIndex(v => v >= y); if (u < 1) u = 1; const a = lp[u - 1], b = lp[u], f = (y - D[u - 1]) / (D[u] - D[u - 1] || 1), e = st?.[i], g = (b[2] - a[2]) / (D[u] - D[u - 1] || 1);
      let v = e ? e.lo ? (e.lo + e.hi) / 2 * (1 + .018 * Math.sin(j / 9 + ago)) : e.z == 'R' ? base * .73 : e.z == 'W' ? 640 : base * 1.1 : base * (1 + .022 * Math.sin(j / 21 + ago) + (o.fade || 0) * (j / n - .5)); v *= 1 + g * (bike ? 4.5 : 2.4);
      if (j) t += end / n / 1000 * v; const z = bike ? .62 : X.clamp((base * .8 / v) ** 1 * .9, .55, .97); h += (P.hrest + (P.hmax - P.hrest) * (z + .035 * j / n) - h) * .14;
      p.push([a[0] + (b[0] - a[0]) * f + (rnd() - .5) * 3e-5, a[1] + (b[1] - a[1]) * f + (rnd() - .5) * 4e-5, a[2] + (b[2] - a[2]) * f, t, Math.round(h)]);
      if (e && (e.s ? t - s0 >= e.s : x - d0 >= e.m)) { log.push({ n: e.n, z: e.z, ...(e.q ? { q: 1 } : {}), ...(e.lo ? { lo: e.lo, hi: e.hi } : {}), s: Math.round(t - s0), d: Math.round(x - d0), hr: Math.round(h) }); i++; s0 = t; d0 = x; if (i >= st.length) break; }
    }
    const id = 'demo' + out.length, sport = bike ? 'velo' : 'course', km = X.dist(p)[p.length - 1] / 1000; tracks[id] = X.pack(p); out.push({ id, kind: 'a', demo: 1, date: X.add(today, -ago), at: 1095, name, sport, km, s: Math.round(t), up: X.climb(p), rpe: o.rpe || 4, ...(code ? { sc: code } : {}), ...(log.length ? { log } : {}), m: X.digest(X.unpack(tracks[id]), sport) });
  };
  // chaque semaine : une séance rythmée, une sortie facile, une longue ; l'allure progresse doucement
  const names = ['Tour des grès', 'Les bords de Seine', 'La clairière', 'Le chemin des carrières'];
  for (let w = 13; w >= 0; w--) {
    const L = 33.2 + (13 - w) * .3, zn = X.zones(L), E = (zn.E[0] + zn.E[1]) / 2, k = w % 6, V = 20 + (13 - w) * .55, c = ['vma', 'seuil', 'fartlek', 'vma2', 'cotes', 'tempo'][k];
    const S = X.make(c, { V, km: V * .27, k: 0, g: 10 }, zn);
    if (w != 9) add(w * 7 + 7, 'b', S.name, c, E, { steps: S.steps, rpe: 7, km: 20 });
    if (w == 2 || w == 10) add(w * 7 + 5, 'c', w == 2 ? '10 km des remparts' : '10 km de la rentrée', 'course', X.time(10000, L * .985) / 10, { km: 10.05, rpe: 9, fade: -.03 }); else if (w % 4 != 2) add(w * 7 + 5, w % 3 ? 'c' : 'd', w % 3 ? 'Longue des platières' : 'Longue du dimanche', 'longue', E * 1.03, { rpe: 5, fade: w > 6 ? .08 : -.03 });
    add(w * 7 + 3, w % 2 ? 'a' : 'b', names[w % 4], 'facile', E * (w ? 1.01 : .895), { rpe: w ? 3 : 5 });
    if (w % 5 == 2) add(w * 7 + 1, 'v', 'Virée à vélo', '', 150, { rpe: 4 });
  }
  out.sort((a, b) => a.date < b.date ? 1 : -1);
  const g = X.unpack(tracks[out.find(a => a.sport == 'course' && a.sc == 'facile' && a.km > 7.5)?.id] || '[]').slice(60, 105).map(q => [q[0], q[1]]);
  const seg = { id: 'demoseg', kind: 's', demo: 1, name: 'La montée des grès', sport: 'course', p: JSON.stringify(g) };
  for (const a of out) if (a.sport == 'course') { const p = X.unpack(tracks[a.id]), t = X.match(p, X.dist(p), seg); if (t) a.sg = { demoseg: t }; }
  const dw = X.dow(today), wrap = n => (n - 1) % 7 + 1, sun = X.add(today, 7 * 11 + 7 - dw);
  const plan = { g: 10, date: sun, days: [dw, wrap(dw + 2), wrap(dw + 4)].sort(), longDay: wrap(dw + 2), hard: dw, t: 0, created: X.add(X.mon(today), -35), start: X.add(X.mon(today), -35), v0: 24, l0: 11.6, novice: 0 };
  return { acts: out, tracks, seg, plan, loop: R.b };
};
})(typeof globalThis != 'undefined' ? globalThis : this);
