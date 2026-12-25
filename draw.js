// Praxo, dessins : reliefs et graphiques en SVG
(function (G) {
'use strict';
const X = G.PX, wob = x => .5 * Math.sin(x * .31) + .3 * Math.sin(x * .73 + 1) + .2 * Math.sin(x * 1.61 + 2);
const line = p => p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');

// séance -> tranches de temps et hauteur entre 0 et 1
X.slices = (steps, zn) => {
  let t = 0; const L = steps.length, o = steps.map((e, i) => { const d = X.dur(e, zn), h = X.ALT[e.z], a = { t0: t, t1: t += d, e, i, h0: h, h1: h }; if (L > 1 && !e.q && i == 0) { a.h0 = .08; a.h1 = h + .04; } if (L > 1 && !e.q && i == L - 1) { a.h0 = h; a.h1 = .05; } if (e.q && e.of > 1) a.pk = 1; return a; });
  if (L == 1) { const e = steps[0], h = X.ALT[e.z] + .08, T = t; return [{ t0: 0, t1: T * .16, h0: .08, h1: h, e, i: 0 }, { t0: T * .16, t1: T * .88, h0: h, h1: h + .05, e, i: 0 }, { t0: T * .88, t1: T, h0: h, h1: .06, e, i: 0 }]; }
  return o;
};
X.relief = (steps, zn, W, top, base, o = {}) => {
  const S = X.slices(steps, zn), T = S[S.length - 1].t1, st = o.st || 2, n = Math.ceil(W / st), h = []; let k = 0;
  for (let i = 0; i <= n; i++) { const t = Math.min(T, i / n * T); while (k < S.length - 1 && t > S[k].t1) k++; const s = S[k], f = (t - s.t0) / (s.t1 - s.t0 || 1); h.push((s.h0 + (s.h1 - s.h0) * f) * (s.pk ? .76 + .24 * Math.sin(Math.PI * f) : 1)); }
  const thin = Math.min(...S.map(s => (s.t1 - s.t0) / T * W)), r = X.clamp(Math.round(thin * .42 / st), 1, Math.round(24 / st)), sm = h.map((_, i) => { let a = 0, b = 0; for (let j = -r; j <= r; j++) { const w = r + 1 - Math.abs(j), v = h[X.clamp(i + j, 0, n)]; a += v * w; b += w; } return a / b; });
  const p = sm.map((v, i) => [i * W / n, base - (v + (o.rough ?? .022) * wob(i * st) * (.35 + v)) * (base - top)]), g = [];
  for (const s of S) { const l = g[g.length - 1], x0 = s.t0 / T * W, x1 = s.t1 / T * W, e = s.e, set = e.of > 1 || (l?.set && l.open); if (l && (set && l.set || l.i == s.i)) { l.x1 = x1; l.open = e.of > 1 ? e.i < e.of : l.open; } else g.push({ x0, x1, i: s.i, e, set: e.of > 1, open: e.of > 1 }); }
  return { p, g, S, T, line: line(p), area: line(p) + `L${W} ${base}L0 ${base}Z` };
};
X.gname = g => g.set ? `${g.e.of} × ${X.say(g.e)}` : X.say(g.e);
X.grad = (id, top, base) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${base}"><stop offset=".46" stop-color="var(--S)"/><stop offset=".46" stop-color="var(--E)"/></linearGradient>`;

// vignette 100 × 46 pour les listes : pleine si c'est fait, au trait si c'est prévu
X.mini = (steps, zn, done, off) => { if (!steps?.length) return `<svg viewBox="0 0 100 46" preserveAspectRatio="none" aria-hidden="true"><path d="M4 43H96" stroke="var(--line)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; const r = X.relief(steps, zn, 100, 4, 43, { st: 1, rough: .01 }); return `<svg viewBox="0 0 100 46" preserveAspectRatio="none" aria-hidden="true"${off ? ' opacity=".4"' : ''}><path d="${r.area}" fill="${done ? 'url(#gm)' : 'var(--mist)'}"/><path d="${r.line}" fill="none" stroke="${done ? 'none' : 'var(--sea)'}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`; };

// ciel selon l'heure
const ridge = (v, W, base, amp, wid, off = 0) => { const n = v.length, p = []; for (let x = 0; x <= W; x += 4) { let y = 0; for (let i = 0; i < n; i++) { const c = (i + .5) / n * W + off, z = (x - c) / (W / n * wid); y = Math.max(y, v[i] * Math.exp(-z * z)); } p.push([x, base - amp * (y + .035 * wob(x * .55 + off) * (.4 + y))]); } return p; };
X.scene = (svg, steps, zn, week, season, hour, who) => {
  const W = Math.round(svg.clientWidth), H = Math.round(svg.clientHeight); if (!W || !H) return null;
  const R = svg.parentNode.querySelector('#relief'), a = svg.getBoundingClientRect(), b = R.getBoundingClientRect(), T0 = b.top - a.top, base = H - 34, top = T0 + 26, h = base - top, night = hour >= 21 || hour < 5, wide = W > 900, sx = W * (wide ? .8 : .8), sy = wide ? H * .4 * .8 : T0 + h * (.4 * .55 - .04);
  const f = ridge(season, W, base, h * .8, .62, 14), m = ridge(week, W, base, h * .56, .5, -10), ft = Math.max(top + h * .16, base - W * .52), r = steps?.length ? X.relief(steps, zn, W, ft, base) : null, P = p => line(p) + `L${W} ${H}L0 ${H}Z`;
  const lv = r ? [.2, .4, .6, .8, 1].map(k => base - (base - ft) * k) : [], mr = X.clamp(h * .13, 24, 46), my = X.clamp(sy, mr + 8, base);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  // deux encres : le fond, et l'encre posée plus ou moins dense
  svg.innerHTML = `<defs>${r ? `<clipPath id="ciel-cf"><path d="${r.line}L${W} ${H}L0 ${H}Z"/></clipPath>` : ''}</defs><rect width="${W}" height="${H}" fill="var(--S)"/>${night ? `<path d="M${sx} ${my - mr}a${mr} ${mr} 0 1 0 ${mr} ${mr}a${mr * .8} ${mr * .8} 0 0 1 ${-mr} ${-mr}z" fill="#fff"/>` : `<circle cx="${sx}" cy="${my}" r="${mr}" fill="#fff"/>`}<path d="${P(f)}" fill="var(--I)" fill-opacity=".16"/><path d="${P(m)}" fill="var(--I)" fill-opacity=".34"/>${r ? `<path d="${r.line}L${W} ${H}L0 ${H}Z" fill="var(--I)"/><g clip-path="url(#ciel-cf)">${lv.map(y => `<path d="M0 ${y}H${W}" stroke="var(--S)" stroke-width="1.2" stroke-opacity=".8"/>`).join('')}<rect id="hot" y="0" width="0" height="${H}" fill="#fff" opacity=".28"/></g>` : `<rect y="${base}" width="${W}" height="${H - base}" fill="var(--I)"/>`}${r ? r.g.filter(g => g.x1 - g.x0 > X.gname(g).length * 7.4 + 8).map(g => `<text x="${(g.x0 + g.x1) / 2}" y="${H - 12}" text-anchor="middle" fill="#fff" font-size="15" font-weight="600">${X.gname(g)}</text>`).join('') : ''}`;
  if (who) { const L = r ? r.p : m, i = Math.round(L.length * (r ? .13 : .2)), q = L[i], z = wide ? .92 : .66, k = X.clamp((L[Math.min(L.length - 1, i + 9)][1] - L[Math.max(0, i - 9)][1]) / (L[Math.min(L.length - 1, i + 9)][0] - L[Math.max(0, i - 9)][0]), -.45, .45), rest = who == 'repos', two = X.POSE[who][1]; svg.insertAdjacentHTML('beforeend', `<g class="fig ${two ? 'two' : ''}" transform="translate(${q[0].toFixed(1)} ${(q[1] + 1).toFixed(1)}) rotate(${(Math.atan(k) * 57.3 * (rest ? 1 : .6)).toFixed(1)}) scale(${z}) translate(-98 -110)" style="animation-duration:.6s"><g>${X.body(X.POSE[who][0])}</g>${two ? `<g>${X.body(two)}</g>` : ''}</g>`); }
  return r;
};

// ---------------------------------------------------------------- graphiques lisibles au doigt
const tip = () => document.getElementById('tip');
X.hide = () => { const t = tip(); if (t) t.hidden = true; };
X.show = (x, y, html) => { const t = tip(); t.innerHTML = html; t.hidden = false; const w = t.offsetWidth / 2 + 8; t.style.left = X.clamp(x, w, innerWidth - w) + 'px'; t.style.top = Math.max(t.offsetHeight + 16, y) + 'px'; };
const track = (svg, n, x, on) => { // survol, toucher et clavier
  let i = n - 1; const at = (k, px, py) => { i = X.clamp(k, 0, n - 1); on(i, px, py); }, mv = e => { const b = svg.getBoundingClientRect(), px = e.clientX - b.left; let k = 0, d = 1e9; for (let j = 0; j < n; j++) { const z = Math.abs(x(j) - px); if (z < d) { d = z; k = j; } } at(k, b.left + x(k), b.top); };
  svg.onpointermove = svg.onpointerdown = mv; svg.onpointerleave = () => { X.hide(); on(-1); }; svg.tabIndex = 0; svg.onkeydown = e => { if (e.key != 'ArrowLeft' && e.key != 'ArrowRight') return; e.preventDefault(); const b = svg.getBoundingClientRect(); at(i + (e.key == 'ArrowLeft' ? -1 : 1), b.left + x(X.clamp(i + (e.key == 'ArrowLeft' ? -1 : 1), 0, n - 1)), b.top); }; svg.onblur = () => { X.hide(); on(-1); };
};
const nice = (lo, hi, n = 4) => { const r = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= r), o = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) o.push(+v.toFixed(6)); return o; };
X.lines = (svg, o) => { // o : ser [{v, c, w, area}], lab(i), tip(i), lo, hi, fmt, end
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const all = o.ser.flatMap(s => s.v).filter(v => v != null), lo = o.lo ?? Math.min(...all), hi = o.hi ?? Math.max(...all), pd = (hi - lo) * .08 || 1, a = o.lo ?? lo - pd, b = hi + pd, n = o.ser[0].v.length, L = 34, Rr = o.end ? 46 : 8, x = i => L + (n > 1 ? i / (n - 1) : 0) * (W - L - Rr), y = v => H - 26 - (v - a) / (b - a) * (H - 40), fmt = o.fmt || (v => X.nf(v, 1));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const seq = v => { let d = '', on = false; v.forEach((q, i) => { if (q == null) { on = false; return; } d += (on ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q).toFixed(1); on = true; }); return d; };
  const k = [...new Set([0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1])];
  svg.innerHTML = nice(a, b, H > 180 ? 4 : 3).map(v => `<path d="M${L} ${y(v)}H${W - Rr}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end" font-size="13" fill="var(--soft)">${fmt(v)}</text>`).join('') + k.map((i, j) => `<text x="${x(i)}" y="${H - 5}" font-size="13" fill="var(--soft)" text-anchor="${j == 0 ? 'start' : j == k.length - 1 ? 'end' : 'middle'}">${o.lab(i)}</text>`).join('') + o.ser.map(s => { const i0 = s.v.findIndex(v => v != null), z = s.v.length - 1, d = seq(s.v); return (s.area ? `<path d="${d}L${x(z)} ${H - 26}L${x(i0)} ${H - 26}Z" fill="${s.c}" opacity=".14"/>` : '') + `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${s.v[z] != null ? `<circle cx="${x(z)}" cy="${y(s.v[z])}" r="5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>${o.end ? `<text x="${x(z) + 11}" y="${y(s.v[z]) + 6}" font-size="17" font-weight="700" fill="var(--ink)" font-family="Titre" style="font-stretch:78%">${o.end(s.v[z])}</text>` : ''}` : ''}`; }).join('') + `<g class="cur"></g>`;
  const cur = svg.querySelector('.cur'); track(svg, n, x, (i, px, py) => { if (i < 0) { cur.innerHTML = ''; return; } cur.innerHTML = `<path d="M${x(i)} 8V${H - 26}" stroke="var(--soft)"/>` + o.ser.map(s => s.v[i] == null ? '' : `<circle cx="${x(i)}" cy="${y(s.v[i])}" r="5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>`).join(''); X.show(px, py + 30, o.tip(i)); });
};
// saison : un sommet par semaine, plein quand c'est couru, clair quand c'est à venir
X.season = (svg, pl, today) => {
  const W = svg.clientWidth, H = svg.clientHeight, w = pl.weeks, n = w.length; if (!W) return; const base = H - 28, top = 30, val = k => k.did != null && X.add(k.start, 6) < today ? k.did : k.km, mx = Math.max(...w.map(k => Math.max(val(k), k.km))), X0 = i => (i + .5) / n * W, wi = Math.max(0, w.findIndex(k => k == pl.cur)), nowx = pl.cur ? (wi + (X.diff(today, pl.cur.start) + .5) / 7) / n * W : 0;
  const p = []; for (let x = 0; x <= W; x += 2) { let y = 0; w.forEach((k, i) => { const z = (x - X0(i)) / (W / n * .56); y = Math.max(y, val(k) / mx * Math.exp(-z * z)); }); p.push([x, base - (base - top) * (y + .02 * wob(x) * (.3 + y))]); }
  const A = line(p) + `L${W} ${base}L0 ${base}Z`; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const flags = w.map((k, i) => { const t = k.race ? 'Jour J' : k.ss.some(s => s.code == 'test') ? 'Test' : ''; if (!t) return ''; const x = X0(i), y = p[Math.min(p.length - 1, Math.round(x / 2))][1]; return `<path d="M${x} ${y}V${y - 22}" stroke="var(--ink)" stroke-width="2"/><path d="M${x} ${y - 22}h15l-4 5 4 5H${x}Z" fill="${k.race ? 'var(--S)' : 'var(--Y)'}"/>`; }).join('');
  svg.innerHTML = `<defs>${X.grad('gsai', top - (base - top) * .25, base)}<clipPath id="cs"><rect width="${nowx}" height="${H}"/></clipPath></defs><path d="${A}" fill="var(--mist)"/><path d="${line(p)}" fill="none" stroke="var(--sea)" stroke-width="2"/><path d="${A}" fill="url(#gsai)" clip-path="url(#cs)"/>${flags}<path d="M${nowx} ${top - 24}V${base}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${X.clamp(nowx + 7, 0, W - 80)}" y="${top - 12}" font-size="14" font-weight="650" fill="var(--ink)">Aujourd’hui</text><text x="0" y="${H - 6}" font-size="13" fill="var(--soft)">${X.dfr(w[0].start, { day: 'numeric', month: 'short' })}</text><text x="${W}" y="${H - 6}" text-anchor="end" font-size="13" fill="var(--soft)">${X.dfr(pl.end, { day: 'numeric', month: 'short' })}</text><g class="cur"></g>`;
  const cur = svg.querySelector('.cur'); track(svg, n, X0, (i, px, py) => { if (i < 0) { cur.innerHTML = ''; return; } const k = w[i]; cur.innerHTML = `<path d="M${X0(i)} ${top}V${base}" stroke="var(--ink)"/>`; X.show(px, py + 30, `<b>Semaine du ${X.dfr(k.start, { day: 'numeric', month: 'long' })}</b><br>${k.did != null ? X.nf(k.did, 0) + ' km courus sur ' + X.nf(k.km, 0) : X.nf(k.km, 0) + ' km prévus'}${k.rec ? ', semaine allégée' : ''}`); });
};
// semaines empilées, la plus récente devant
X.joy = (svg, rows, sel, pick) => {
  const W = svg.clientWidth, n = rows.length, rh = 34, amp = 74, L = W < 560 ? 58 : 76, R = W < 560 ? 52 : 70, H = amp + (n - 1) * rh + 34, IW = W - L - R; if (!W) return; svg.style.height = H + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const mx = Math.max(40, ...rows.flatMap(r => r.d));
  svg.innerHTML = `<defs>${rows.map((r, i) => X.grad('j' + i, i * rh, amp + i * rh)).join('')}</defs>` + rows.map((r, i) => { const base = amp + i * rh, p = []; for (let x = 0; x <= IW; x += 2) { let y = 0; r.d.forEach((v, k) => { const z = (x - (k + .5) / 7 * IW) / (IW / 7 * .4); y = Math.max(y, v / mx * Math.exp(-z * z)); }); p.push([L + x, base - amp * .94 * y - 1.2 * wob(x) * (y > .03)]); } const on = sel == r.w, a = line(p) + `L${L + IW} ${base}L${L} ${base}Z`; return `<g opacity="${sel && !on ? .45 : 1}"><path d="${a}" fill="var(--band)"/><path d="${a}" fill="url(#j${i})" opacity="${.5 + .5 * (i + 1) / n}"/><path d="${line(p)}" fill="none" stroke="#fff" stroke-width="1.6"/><text x="0" y="${base}" font-size="14" fill="#fff" font-weight="${on || i == n - 1 ? 700 : 450}">${r.l}</text><text x="${W}" y="${base}" text-anchor="end" font-size="14" fill="#fff" font-weight="${on || i == n - 1 ? 700 : 450}">${X.nf(r.km, 0)} km</text></g>`; }).join('') + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, k) => `<text x="${L + (k + .5) / 7 * IW}" y="${H - 4}" text-anchor="middle" font-size="13" fill="#fff">${d}</text>`).join('') + rows.map((r, i) => `<rect class="hit" data-w="${r.w}" tabindex="0" role="button" aria-label="Semaine du ${r.l}, ${X.nf(r.km, 0)} km" x="0" y="${amp + i * rh - rh + 6}" width="${W}" height="${rh}" fill="transparent"/>`).join('');
  svg.onclick = e => { const w = e.target.dataset?.w; if (w) pick(w); }; svg.onkeydown = e => { const w = e.target.dataset?.w; if (w && (e.key == 'Enter' || e.key == ' ')) { e.preventDefault(); pick(w); } };
};
})(typeof globalThis != 'undefined' ? globalThis : this);
