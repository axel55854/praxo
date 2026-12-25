// Praxo, guidage sur un parcours : virages, routes à traverser, sortie de parcours. Aucun accès à la page.
(function (G) {
'use strict';
const X = G.PX, R = Math.PI / 180, M = 111320;
const flat = g => { const la = g[0][0], lo = g[0][1], k = Math.cos(la * R) * M; return { p: g.map(q => [(q[1] - lo) * k, (q[0] - la) * M]), to: q => [(q[1] - lo) * k, (q[0] - la) * M] }; };
const cum = p => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return d; };
const at = (p, d, m) => { m = Math.max(0, Math.min(d[d.length - 1], m)); let i = 1; while (i < d.length - 1 && d[i] < m) i++; const f = (m - d[i - 1]) / (d[i] - d[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; };
const brg = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / R, wrap = a => ((a + 540) % 360) - 180;
const angle = (p, d, m, w = 17) => wrap(brg(at(p, d, m), at(p, d, m + w)) - brg(at(p, d, m - w), at(p, d, m)));
// retire les allers-retours en cul-de-sac créés par les points de passage
X.despur = g => { const o = []; for (const q of g) { if (o.length && X.hav(o[o.length - 1], q) < .5) continue; o.push(q); while (o.length > 2 && X.hav(o[o.length - 1], o[o.length - 3]) < 3) o.splice(-2); } return o; };
// virages : seulement aux intersections, pour ne pas annoncer chaque courbe
X.turns = (g, junc) => {
  const { p, to } = flat(g), d = cum(p), T = d[d.length - 1], c = []; let from = 0;
  if (junc) for (const j of junc) { const q = to(j); let b = 1e9, bi = -1; for (let i = from; i < p.length; i++) { const e = Math.hypot(p[i][0] - q[0], p[i][1] - q[1]); if (e < b - .5) { b = e; bi = i; } if (b < 2 && d[i] - d[bi] > 60) break; } if (b < 9) { c.push(d[bi]); from = bi; } }
  else for (let m = 20; m < T - 20; m += 4) { const a = Math.abs(angle(p, d, m)); if (a > 42 && a >= Math.abs(angle(p, d, m - 4)) && a > Math.abs(angle(p, d, m + 4))) c.push(m); }
  const o = []; for (const m of c) { if (m < 18 || m > T - 14) continue; const a = angle(p, d, m); if (Math.abs(a) < 33) continue; const l = o[o.length - 1]; if (l && m - l.m < 14) { const s = angle(p, d, (l.m + m) / 2, 24); if (Math.abs(s) < 33) o.pop(); else { l.a = s; l.m = (l.m + m) / 2; } continue; } o.push({ k: 'turn', m, a }); }
  return o;
};
// routes à traverser, d'après OpenStreetMap : le tracé doit vraiment passer d'un côté à l'autre
const LV = { trunk: 2, primary: 2, secondary: 2, tertiary: 2, residential: 1, unclassified: 1, living_street: 1 };
X.crossings = (g, els) => {
  const { p, to } = flat(g), d = cum(p), o = [], sig = els.filter(e => e.type == 'node' && (e.tags?.highway == 'traffic_signals' || /signal/.test(e.tags?.crossing || ''))).map(e => to([e.lat, e.lon]));
  for (const w of els) { const lv = LV[String(w.tags?.highway).replace('_link', '')]; if (w.type != 'way' || !lv || !w.geometry || w.tags.tunnel == 'yes' || w.tags.bridge == 'yes') continue; const q = w.geometry.map(z => to([z.lat, z.lon])), dq = cum(q);
    for (let j = 1; j < q.length; j++) for (let i = 1; i < p.length; i++) { const [a, b, c, e] = [p[i - 1], p[i], q[j - 1], q[j]]; if (Math.max(a[0], b[0]) < Math.min(c[0], e[0]) || Math.min(a[0], b[0]) > Math.max(c[0], e[0]) || Math.max(a[1], b[1]) < Math.min(c[1], e[1]) || Math.min(a[1], b[1]) > Math.max(c[1], e[1])) continue;
      const r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - c[0], e[1] - c[1]], z = r[0] * s[1] - r[1] * s[0]; if (Math.abs(z) < 1e-6) continue; const u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / z, v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / z; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      const m = d[i - 1] + u * (d[i] - d[i - 1]), mq = dq[j - 1] + v * (dq[j] - dq[j - 1]), A = at(q, dq, mq - 12), B = at(q, dq, mq + 12), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, side = t => ((B[0] - A[0]) * (t[1] - A[1]) - (B[1] - A[1]) * (t[0] - A[0])) / L, s1 = side(at(p, d, m - 15)), s2 = side(at(p, d, m + 15));
      if (s1 * s2 >= 0 || Math.min(Math.abs(s1), Math.abs(s2)) < 6.5) continue; const h = at(p, d, m); o.push({ k: 'cross', m, lv, sig: sig.some(t => Math.hypot(t[0] - h[0], t[1] - h[1]) < 24) ? 1 : 0 }); } }
  o.sort((a, b) => a.m - b.m); return o.reduce((l, c) => { const z = l[l.length - 1]; if (z && c.m - z.m < 28) { z.lv = Math.max(z.lv, c.lv); z.sig |= c.sig; } else l.push({ ...c }); return l; }, []);
};
X.along = (g, m) => { const F = flat(g), d = cum(F.p), i = Math.max(1, d.findIndex(v => v >= m)), f = Math.min(1, (m - d[i - 1]) / (d[i] - d[i - 1] || 1)); return [g[i - 1][0] + (g[i][0] - g[i - 1][0]) * f, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * f]; };
const r10 = m => { const L = [50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900]; return L.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a); };
const mtr = m => m >= 950 ? `${X.nf(Math.round(m / 500) / 2)} kilomètre${m >= 1750 ? 's' : ''}` : `${r10(m)} mètres`;
const side = a => a > 0 ? 'droite' : 'gauche';
X.turnSay = a => { const b = Math.abs(a); return b > 158 ? 'fais demi-tour' : b > 125 ? `tourne franchement à ${side(a)}` : b < 56 ? `prends légèrement à ${side(a)}` : `tourne à ${side(a)}`; };
const cap = s => s[0].toUpperCase() + s.slice(1);

X.Nav = class {
  constructor(g, cues) { this.g = g; this.F = flat(g); this.p = this.F.p; this.d = cum(this.p); this.T = this.d[this.d.length - 1]; this.cues = [...cues].sort((a, b) => a.m - b.m); this.x = 0; this.i = 0; this.seen = 0; this.off = 0; this.lost = false; this.spoke = -99; this.done = false; this.told = {}; this.dir = null; }
  near(m = 60) { const c = this.cues[this.i]; return !this.lost && !!c && c.m - this.x < m; }
  // position la plus plausible sur le tracé : devant soi, jamais un autre passage de la boucle
  locate(q, wide) { const z = this.F.to(q), lo = wide ? 0 : this.x - 35, hi = wide ? this.T : this.x + (this.seen < 3 ? 160 : 95); let b = 1e9, x = this.x; for (let i = 1; i < this.p.length; i++) { if (this.d[i] < lo || this.d[i - 1] > hi) continue; const a = this.p[i - 1], c = this.p[i], dx = c[0] - a[0], dy = c[1] - a[1], L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, ((z[0] - a[0]) * dx + (z[1] - a[1]) * dy) / L)) : 0, m = this.d[i - 1] + u * (this.d[i] - this.d[i - 1]), e = Math.hypot(a[0] + u * dx - z[0], a[1] + u * dy - z[1]); if (e < b - .01) { b = e; x = m; } } return { m: x, e: b, z }; }
  at(q, e) {
    const say = (t, b, v) => { e.emit('turn', t, b, v || `${t}. ${b}`); this.spoke = e.t; }, l = this.locate(q); if (this.done) return;
    if (this.last) { const m = Math.hypot(l.z[0] - this.last[0], l.z[1] - this.last[1]); if (m > 12) { this.dir = brg(this.last, l.z); this.last = l.z; } } else this.last = l.z;
    this.e = l.e;
    if (l.e > 45) { this.off++; if (this.off >= 4 && !this.lost) { const w = this.locate(q, true); if (w.e < 22 && w.m > this.x) { this.x = w.m; this.off = 0; this.sync(); return; } this.lost = true; this.lostAt = e.t; say('Tu as quitté le parcours', 'Je cherche un nouveau chemin.'); e.nav2 = 1; } else if (this.lost && e.t - this.spoke > 45) this.point(l, say); return; }
    this.off = 0; if (this.lost) { if (l.e > 25) return; this.lost = false; say('Te revoilà sur le parcours', 'Continue.'); }
    this.seen++; this.x = Math.max(this.x - 12, l.m); this.sync();
    const v = Math.max(1.4, Math.min(4.5, e.cur() ? 1000 / e.cur() : 2.6)), x = this.x + v * 1.6, c = this.cues[this.i], n = this.cues[this.i + 1];
    if (this.T - x < 210 && this.T - x > 90 && !this.told.end && (!c || c.m - x > 60) && this.T > 700) { this.told.end = 1; say('Bientôt arrivée', 'Plus que 200 mètres.'); return; }
    if (this.T - x < 14 && this.x > this.T * .6) { this.done = true; say('Tu es arrivée', 'Bravo.'); return; }
    if (!c) return; const D = c.m - x, close = n && n.m - c.m < 45 ? n : null;
    if (c.k == 'turn') {
      const w = X.turnSay(c.a), then = close ? close.k == 'turn' ? `, puis tout de suite à ${side(close.a)}` : '' : '';
      if (!c.now && D < 11 + v * 3.2) { c.now = c.pre = 1; if (close?.k == 'cross') { close.now = 1; say(cap(w), 'Puis traverse : regarde bien des deux côtés.', `Maintenant, ${w}. Puis traverse la route. Regarde bien des deux côtés.`); } else { if (close) close.pre = 1; say(cap(w), close ? `Puis tout de suite à ${side(close.a)}.` : 'Maintenant.', `Maintenant, ${w}${then}.`); } }
      else if (!c.pre && D < 32 * v && D > 40 && e.t - this.spoke > 6) { c.pre = 1; say(`${cap(w)} dans ${r10(D)} m`, close?.k == 'cross' ? 'Puis une route à traverser.' : 'Prépare-toi.', `Dans ${r10(D) == 100 ? 120 : r10(D)} mètres, ${w}.`); }
    } else if (!c.now && D < 14 + v * 9) {
      if (c.lv < 2 && !c.sig && e.t - this.spoke < 14) { c.now = 1; return; } c.now = 1;
      if (c.sig) say('Feu, route à traverser', 'Attends le signal piéton.', 'Attention, route à traverser. Attends le signal piéton.'); else if (c.lv > 1) say('Route à traverser', 'Ralentis, regarde des deux côtés.', 'Attention, route à traverser. Ralentis, et regarde bien des deux côtés.'); else say('Rue à traverser', 'Regarde bien.', 'Rue à traverser, regarde bien.');
    }
  }
  sync() { while (this.cues[this.i] && this.cues[this.i].m < this.x - 6) { this.i++; const n = this.cues[this.i], g = (n ? n.m : this.T) - this.x; if (g > 320 && this.cues[this.i - 1].k == 'turn') this.straight = g; } }
  after(e) { if (this.straight && !this.lost && e.t - this.spoke > 5) { const g = (this.cues[this.i] ? this.cues[this.i].m : this.T) - this.x; this.straight = 0; if (g > 280) { const t = mtr(g); e.emit('turn', 'Tout droit', `Pendant ${t}.`, `Continue tout droit pendant ${t}.`); this.spoke = e.t; } } }
  point(l, say) { const w = this.locate([l.z[1] / M + this.g[0][0], l.z[0] / (Math.cos(this.g[0][0] * R) * M) + this.g[0][1]], true), t = at(this.p, this.d, w.m), a = this.dir == null ? null : wrap(brg(l.z, t) - this.dir), h = a == null ? '' : Math.abs(a) < 45 ? 'devant toi' : Math.abs(a) > 135 ? 'derrière toi' : a > 0 ? 'sur ta droite' : 'sur ta gauche'; if (h) say(`Le parcours est ${h}`, `À ${mtr(w.e)}.`); }
  // après un nouveau calcul : le chemin de retour, puis la suite du tracé
  splice(g, cues, m) { const F = flat(g), dd = cum(F.p), L = dd[dd.length - 1], j = this.d.findIndex(v => v >= m), rest = this.g.slice(j < 0 ? this.g.length - 1 : j), sh = L + (j < 0 ? 0 : this.d[j] - m); const keep = this.cues.filter(c => c.m > m + 10).map(c => ({ ...c, m: c.m - m + L, now: 0, pre: 0 })); return new X.Nav([...g, ...rest], [...cues, ...keep]); }
  left() { return Math.max(0, this.T - this.x); }
  next() { const c = this.cues.slice(this.i).find(c => c.m > this.x - 4); return this.lost ? { k: 'lost', D: this.e } : c ? { ...c, D: Math.max(0, c.m - this.x) } : { k: 'end', D: this.left() }; }
  dump() { return { g: this.g, cues: this.cues, x: this.x }; }
  static load(o) { const n = new X.Nav(o.g, o.cues); n.x = o.x || 0; n.seen = 9; n.sync(); n.straight = 0; return n; }
};
})(typeof globalThis != 'undefined' ? globalThis : this);
