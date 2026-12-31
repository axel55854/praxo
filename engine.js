// Praxo, sortie en direct : filtre GPS, étapes de la séance, consignes. Aucun accès à la page.
(function (G) {
'use strict';
const X = G.PX = G.PX || {}, hav = X.hav;
const vms = p => { p = Math.round(p / 5) * 5; return `${Math.floor(p / 60)} minutes ${p % 60 ? p % 60 : ''}`.trim(); };
const vd = e => e.m ? e.m < 1000 ? `${e.m} mètres` : `${X.nf(e.m / 1000)} kilomètres` : e.s < 60 ? `${e.s} secondes` : `${Math.floor(e.s / 60)} minute${e.s >= 120 ? 's' : ''}${e.s % 60 ? ' ' + e.s % 60 : ''}`;

X.Engine = class {
  // c : sport, steps, segs [{id, name, p, L, rec}], route [[lat, lon]], cap (pouls maximal en endurance), say {km, pace, seg}
  constructor(c, now) {
    this.sport = c.sport || 'course'; this.steps = c.steps || []; this.segs = c.segs || []; this.route = c.route || null; this.nav = c.nav || null; this.cap = c.cap || 0; this.say = { km: 1, pace: 1, seg: 1, ...c.say }; this.halt = c.halt !== 0;
    this.t = 0; this.d = 0; this.last = now; this.on = true; this.auto = false; this.p = []; this.win = []; this.ev = []; this.log = []; this.hr = 0; this.hrAt = 0; this.up = 0; this.acc = null; this.pos = null;
    this.k = null; this.i = this.steps.length ? 0 : -1; this.s0 = 0; this.d0 = 0; this.cue = { t: -99, dir: 0, n: 0, ok: 0 }; this.hs = [0, 0]; this.km = { n: 0, t: 0 }; this.still = 0; this.sg = null; this.sgLast = ''; this.off = { n: 0, on: false }; this.hot = 0; this.end = false; this.hole = 0; this.fa = null; this.lost = null; this.gaps = []; this.acs = [0, 0];
    if (this.i == 0) this.announce();
  }
  emit(k, t, b, v) { this.ev.push({ k, t, b, v: v || `${t}. ${b}`, at: Math.round(this.t) }); }
  take() { return this.ev.splice(0); }
  get step() { return this.steps[this.i] || null; }
  announce() {
    const e = this.step, n = e.of > 1 ? `${e.n} ${e.i}/${e.of}` : e.n, aim = e.lo ? `vise ${X.rng(e.lo, e.hi)}` : e.z == 'R' ? 'vif et relâché' : e.z == 'W' ? 'en marchant' : 'à l’aise';
    this.emit('step', n, `${X.say(e)}, ${aim}`, `${e.n}${e.of > 1 ? ', ' + e.i + ' sur ' + e.of : ''}. ${vd(e)}. ${e.lo ? 'Vise ' + vms((e.lo + e.hi) / 2) + ' au kilomètre' : aim}.`);
    this.cue = { t: this.t, dir: 0, n: 0, ok: 0 }; this.hs = [0, 0]; this.warned = 0; this.near = 0;
  }
  next(skip) { // clôt l'étape en cours et passe à la suivante
    const e = this.step; if (!e) return;
    this.log.push({ n: e.n, z: e.z, ...(e.q ? { q: 1 } : {}), ...(e.lo ? { lo: e.lo, hi: e.hi } : {}), s: Math.round(this.t - this.s0), d: Math.round(this.d - this.d0), ...(this.hs[1] ? { hr: Math.round(this.hs[0] / this.hs[1]) } : {}), ...(skip ? { skip: 1 } : {}) });
    this.i++; this.s0 = this.t; this.d0 = this.d;
    if (this.i >= this.steps.length) { this.i = -1; this.end = true; this.emit('fin', 'Séance terminée', 'Beau travail. Marche quelques minutes.', 'Séance terminée. Beau travail. Marche quelques minutes.'); } else this.announce();
  }
  pause(now) { if (this.on) { this.tick(now); this.on = false; this.auto = false; this.k = null; } }
  resume(now) { if (!this.on) { this.on = true; this.auto = false; this.last = now; this.still = 0; this.k = null; this.brk = 1; this.win = []; this.hole = 0; this.lost = null; this.fa = this.t; } }
  skip(now) { this.tick(now); if (this.step) this.next(1); }
  tick(now) {
    const dt = Math.max(0, (now - this.last) / 1000); this.last = now; if (!this.on || this.auto) return;
    if (dt > 20) { this.hole += dt; return; } // page mise en veille par le téléphone : on tranche au prochain point GPS
    this.t += dt; if (!this.lost && this.fa != null && this.t - this.fa > 16) { this.lost = { t: this.fa }; this.emit('gps', 'Signal GPS perdu', 'Le chrono continue. La distance reprendra avec le signal.', 'Signal GPS perdu. Le chrono continue.'); } if (this.hr && now - this.hrAt < 8000) { this.hs[0] += this.hr * dt; this.hs[1] += dt; }
    const e = this.step; if (e) { const left = e.s ? e.s - (this.t - this.s0) : e.m - (this.d - this.d0);
      if (left <= 0) return this.next();
      if (e.q && !this.warned && (e.s >= 180 && left <= 30 || e.m >= 800 && left <= 100)) { this.warned = 1; this.emit('left', e.s ? 'Dernières 30 s' : 'Derniers 100 m', 'Garde ta foulée.'); }
      const x = this.steps[this.i + 1]; if (!e.q && x?.q && e.s >= 40 && left <= 10 && !this.near) { this.near = 1; this.emit('soon', 'Prépare-toi', `Dans 10 s : ${x.n.toLowerCase()}${x.of > 1 ? ` ${x.i}/${x.of}` : ''}, ${X.say(x)}`, `Dans 10 secondes : ${x.n}.`); } }
    this.coach();
  }
  heart(h, now) { this.hr = h; this.hrAt = now; }
  feed(q, now) { // q : lat, lon, ele, acc
    this.tick(now); this.acc = q.acc; if (this.on) { this.acs[0] += q.acc; this.acs[1]++; } const raw = [q.lat, q.lon]; if (q.acc > 40) return;
    // filtre de Kalman simple : plus le point est imprécis, moins il pèse
    const Q = this.sport == 'velo' ? 7 : 3.2;
    if (!this.k) this.k = { la: q.lat, lo: q.lon, v: q.acc ** 2, t: now };
    else { const k = this.k, dt = Math.max(.2, (now - k.t) / 1000); if (dt > 25) { this.k = { la: q.lat, lo: q.lon, v: q.acc ** 2, t: now }; } else { k.v += dt * Q * Q; const g = k.v / (k.v + q.acc ** 2); k.la += g * (q.lat - k.la); k.lo += g * (q.lon - k.lo); k.v *= 1 - g; k.t = now; } }
    const c = [this.k.la, this.k.lo]; this.pos = raw; if (!this.on) { this.last = now; return; }
    const l = this.p[this.p.length - 1], m = l ? hav(l, c) : 0, top = this.sport == 'velo' ? 28 : 11;
    if (this.hole) { const h = this.hole, v = m / h; this.hole = 0; this.win = []; this.last = now; this.fa = this.t; this.lost = null; if (l && v > .7 && v < top) { this.t += h; this.gaps.push([Math.round(h), Math.round(m)]); this.emit('gps', 'Le téléphone s’était mis en veille', `${X.hm(Math.max(60, h))} et environ ${Math.round(m / 10) * 10} m estimés en ligne droite. Garde Praxo à l’écran.`, 'Le téléphone s’était mis en veille. J’ai estimé la distance.'); } else if (l) { this.brk = 1; this.emit('gps', 'Arrêt non compté', `${X.hm(Math.max(60, h))} sans bouger pendant la veille du téléphone.`, 'On reprend.'); } this.fa = this.t; }
    // pause automatique à l'arrêt, reprise dès que ça repart
    this.win.push([now, c]); while (this.win.length > 2 && now - this.win[0][0] > 9000) this.win.shift();
    const w = this.win[0], span = (now - w[0]) / 1000, sp = span > 5 ? hav(w[1], c) / span : 1.5;
    if (this.halt && !this.auto && span > 7 && sp < .35) { this.tick(now); this.auto = true; this.t = Math.max(0, this.t - span * .8); return; }
    if (this.auto) { this.last = now; if (hav(w[1], c) > 4.5) { this.auto = false; this.brk = 0; this.fa = this.t; } else return; }
    this.tick(now);
    if (l && !this.brk) { if (m < Math.max(3, q.acc * .55)) { this.fa = this.t; return; } if (m / Math.max(.5, this.t - l[3]) > top) { this.jump = (this.jump || 0) + 1; if (this.jump < 4) return; this.brk = 1; } else this.d += m; }
    if (this.lost) { const s = this.t - this.lost.t; this.lost = null; if (s > 20) { this.gaps.push([Math.round(s), this.brk ? 0 : Math.round(m)]); this.emit('gps', 'Signal retrouvé', this.brk || m < 15 ? 'La distance repart.' : `Environ ${Math.round(m / 10) * 10} m estimés en ligne droite.`, 'Signal retrouvé.'); } } this.fa = this.t;
    this.jump = 0; const pt = [c[0], c[1], q.ele ?? null, this.t, this.hr && now - this.hrAt < 8000 ? this.hr : 0]; if (this.brk && l) pt[5] = 1; this.brk = 0; this.p.push(pt); this.seg(pt); if (this.nav) { this.nav.at(raw, this); this.nav.after(this); } else this.follow(raw);
    const n = Math.floor(this.d / 1000);
    if (n > this.km.n) { const s = this.t - this.km.t; this.km = { n, t: this.t }; if (this.say.km && !this.step?.q) this.emit('km', `Km ${n} en ${X.ms(s)}`, `Moyenne ${X.pace(this.sport, this.d, this.t)}, temps ${X.ms(this.t)}`, this.sport == 'velo' ? `Kilomètre ${n}. ${X.nf(3600 / s, 0)} kilomètres heure.` : `Kilomètre ${n}, en ${Math.floor(s / 60)} minutes ${Math.round(s % 60) || ''}.`); }
  }
  cur() { // allure du moment, en secondes par km
    const p = this.p, z = p[p.length - 1]; if (!z || this.t - z[3] > 9) return 0; const W = this.step?.m && this.step.m < 700 || this.step?.s < 100 ? 14 : 26; let i = p.length - 1, m = 0;
    while (i > 0 && z[3] - p[i - 1][3] <= W && !p[i][5]) { m += hav(p[i - 1], p[i]); i--; } const s = z[3] - p[i][3]; return m > 18 && s > 6 ? s / m * 1000 : 0;
  }
  coach() { // « ralentis », « accélère un peu », puis silence si l'écart persiste
    const e = this.step, c = this.cue, el = this.t - this.s0;
    if (this.cap && e?.z == 'E' && !e.q && this.hr > this.cap && this.hrAt) { if (!this.hot) this.hot = this.t; else if (this.t - this.hot > 40 && this.t - c.t > 90) { this.hot = 0; c.t = this.t; this.emit('pace', 'Ralentis', `${this.hr} puls./min, reste sous ${this.cap}`, `Ralentis. Pouls à ${this.hr}, reste sous ${this.cap}.`); return; } } else this.hot = 0;
    if (this.nav?.near(45)) return; if (!this.say.pace || !e?.lo || el < (e.m && e.m < 700 ? 22 : 45)) return; const p = this.cur(); if (!p) return;
    const dir = p < e.lo * .985 ? 1 : p > e.hi * 1.015 ? -1 : 0, wait = c.n >= 2 ? 170 : 50;
    if (!dir) { if (c.n && !c.ok && this.t - c.t > 15) { c.ok = 1; c.n = 0; c.t = this.t; this.emit('pace', 'Voilà, c’est bon', `${X.ms(p)} /km, garde cette allure`, 'Voilà, garde cette allure.'); } return; }
    if (dir < 0 && !e.q && !e.aim) return; // en endurance, aller lentement n'est jamais une faute
    if (this.t - c.t < wait) return; c.n = c.dir == dir ? c.n + 1 : 1; c.dir = dir; c.t = this.t; c.ok = 0;
    this.emit('pace', dir > 0 ? 'Ralentis' : 'Accélère un peu', `${X.ms(p)} /km, vise ${X.rng(e.lo, e.hi)}`, `${dir > 0 ? 'Ralentis' : 'Accélère un peu'}. Tu es à ${vms(p)}, vise ${vms((e.lo + e.hi) / 2)}.`);
  }
  seg(q) {
    if (!this.say.seg) return; const s = this.sg;
    if (s) { const e = q[3] - s.t0, f = (this.d - s.m0) / s.L, end = s.p[s.p.length - 1]; if (f > .85 && hav(q, end) < 35) { this.emit('seg', `${s.name} : ${X.ms(e)}`, s.rec ? e < s.rec ? `Record battu de ${X.nf(s.rec - e, 0)} s` : `À ${X.nf(e - s.rec, 0)} s de ton record` : 'Premier temps enregistré', `Segment terminé, en ${X.ms(e)}.${s.rec && e < s.rec ? ' Record battu !' : ''}`); this.sgLast = s.id; this.sg = null; } else if (f > 1.35) this.sg = null; return; }
    for (const s of this.segs) if (s.id != this.sgLast && hav(q, s.p[0]) < 28) { this.sg = { ...s, t0: q[3], m0: this.d }; this.emit('seg', s.name, s.rec ? `C’est parti. Record : ${X.ms(s.rec)}` : 'C’est parti', `Segment. C’est parti.${s.rec ? ` Record : ${X.ms(s.rec)}.` : ''}`); return; }
  }
  follow(q) { // éloignement du parcours choisi
    if (!this.route) return; let b = 1e9; const r = this.route, k = Math.cos(q[0] * Math.PI / 180) * 111320;
    for (let i = 1; i < r.length; i++) { const ax = (r[i - 1][1] - q[1]) * k, ay = (r[i - 1][0] - q[0]) * 111320, bx = (r[i][1] - q[1]) * k, by = (r[i][0] - q[0]) * 111320, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; b = Math.min(b, Math.hypot(ax + u * dx, ay + u * dy)); }
    const o = this.off; o.m = b; if (b > 45) { o.n++; if (!o.on && o.n >= 4) { o.on = true; this.emit('route', 'Hors parcours', `Tu t’en éloignes de ${Math.round(b / 10) * 10} m`); } } else { o.n = 0; if (o.on && b < 25) { o.on = false; this.emit('route', 'De retour sur le parcours', 'Continue.'); } }
  }
  state() {
    const e = this.step, el = this.t - this.s0, dd = this.d - this.d0;
    return { t: this.t, d: this.d, cur: this.cur(), avg: this.d > 60 ? this.t / this.d * 1000 : 0, hr: this.hr, acc: this.acc, on: this.on, auto: this.auto, end: this.end, i: this.i, step: e, left: e ? e.s ? { s: Math.max(0, e.s - el) } : { m: Math.max(0, e.m - dd) } : null, f: e ? Math.min(1, e.s ? el / e.s : dd / e.m) : 1, nxt: this.steps[this.i + 1] || null, sg: this.sg ? { n: this.sg.name, t: this.t - this.sg.t0 } : null, off: this.nav?.lost ? this.nav.e : this.off.on ? this.off.m : 0, nav: this.nav ? this.nav.next() : null, lost: this.lost ? Math.round(this.t - this.lost.t) : 0 };
  }
  dump() { const o = {}; for (const k of ['sport', 'steps', 'route', 'cap', 'say', 't', 'd', 'p', 'log', 'i', 's0', 'd0', 'km', 'end', 'sgLast', 'gaps', 'halt']) o[k] = this[k]; o.p = this.p.map(q => [+q[0].toFixed(6), +q[1].toFixed(6), q[2] == null ? null : Math.round(q[2]), +q[3].toFixed(1), q[4], ...(q[5] ? [1] : [])]); if (this.nav) o.nav = this.nav.dump(); return o; } // reprise après coupure
  static load(o, now) { const e = new X.Engine({ ...o, steps: [], segs: o.segs || [] }, now); Object.assign(e, o); e.nav = o.nav ? X.Nav.load(o.nav) : null; e.on = false; e.ev = []; return e; }
};

// Coureuse simulée : suit une boucle à l'allure des étapes, avec des écarts réalistes
X.Sim = class {
  constructor(loop, steps, o = {}) { this.p = loop; this.D = X.dist(loop); this.x = 0; this.t = 0; this.st = steps; this.o = { noise: 0, easy: 400, ...o }; this.seed = o.seed || 7; this.err = 0; }
  rnd() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647; }
  go(dt, e, i, el) { // e : étape en cours selon le moteur
    this.t += dt; let p = this.o.easy;
    if (e) { const w = e.z == 'W', m = e.lo ? (e.lo + e.hi) / 2 : w ? 640 : e.z == 'R' ? this.o.easy * .72 : this.o.easy * 1.12; let k = 1 + .012 * Math.sin(this.t / 17) + .008 * Math.sin(this.t / 5.3);
      if (i == 0 && el > 40 && el < 170) k *= .865; if (e.q && e.i == 2 && el < 60) k *= .9; if (e.q && e.of && e.i == e.of - 1 && el > 25 && el < 80) k *= 1.09; p = m * k; }
    this.x += 1000 / p * dt; const T = this.D[this.D.length - 1], x = this.x % T; let j = this.D.findIndex(v => v >= x); if (j < 1) j = 1; const a = this.p[j - 1], b = this.p[j], f = (x - this.D[j - 1]) / (this.D[j] - this.D[j - 1] || 1), g = () => (this.rnd() + this.rnd() + this.rnd() - 1.5) * this.o.noise / 111320;
    const z = e ? { W: .5, E: .7, M: .8, T: .87, I: .93, R: .92 }[e.z] : .7; this.h = (this.h || 95) + ((60 + 125 * z) - (this.h || 95)) * Math.min(1, dt / 38);
    return { lat: a[0] + (b[0] - a[0]) * f + g(), lon: a[1] + (b[1] - a[1]) * f + g() * 1.5, ele: a[2] == null ? null : a[2] + (b[2] - a[2]) * f, acc: this.o.noise ? 4 + this.o.noise : 4, hr: Math.round(this.h + 1.5 * Math.sin(this.t / 9)) };
  }
};
})(typeof globalThis != 'undefined' ? globalThis : this);
