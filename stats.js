// Praxo, statistiques : volumes, périodes, régularité, sorties semblables. Tout est calculé à partir des sorties, rien n'est inventé.
(function (G) {
'use strict';
const X = G.PX, { sum, add, diff, mon, hav, dist } = X, med = l => { const a = [...l].sort((x, y) => x - y), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; };

// points aberrants d'une trace : un point trop loin de ses deux voisins alors qu'eux sont proches
X.clean = (p, sport = 'course') => { const vm = { course: 9, marche: 5, natation: 4 }[sport] || 28, o = []; let cut = 0; for (let i = 0; i < p.length; i++) { const a = o[o.length - 1], b = p[i], c = p[i + 1]; if (a && c && !b[5] && !c[5]) { const t1 = Math.max(1, b[3] - a[3]), t2 = Math.max(1, c[3] - b[3]), d1 = hav(a, b), d2 = hav(b, c), d3 = hav(a, c); if ((d1 / t1 > vm || d2 / t2 > vm) && d1 > 25 && d3 < Math.max(d1, d2) * .7 && d3 / (t1 + t2) <= vm) { cut++; continue; } } o.push(b); } o.cut = cut; return o; };
// altitude lissée sur la distance : celle d'un téléphone saute de plusieurs mètres
X.smoothAlt = (p, w = 90) => { if (!p.some(q => q[2] != null)) return p; const d = dist(p); let i = 0, j = 0, s = 0, n = 0; return p.map((q, k) => { while (j < p.length && d[j] <= d[k] + w) { if (p[j][2] != null) { s += p[j][2]; n++; } j++; } while (d[i] < d[k] - w) { if (p[i][2] != null) { s -= p[i][2]; n--; } i++; } const z = q.slice(); z[2] = n ? s / n : null; return z; }); };

// ---------------------------------------------------------------- périodes
X.between = (acts, a, b, sp) => acts.filter(x => x.date >= a && x.date <= b && (!sp || x.sport == sp));
X.tot = l => { const r = l.filter(a => a.sport == 'course'), km = sum(r, a => a.km), s = sum(r, a => a.s), eq = r.filter(a => a.m?.eq); return { n: l.length, km: sum(l, a => a.km), s: sum(l, a => a.s), up: sum(l, a => a.up), rn: r.length, rkm: km, pace: km ? s / km : 0, eq: eq.length ? sum(eq, a => a.s) / sum(eq, a => a.m.eq) * 1000 : 0, long: Math.max(0, ...r.map(a => a.km)), days: new Set(l.map(a => a.date)).size }; };
X.addM = (d, n) => { const x = X.day(d); x.setDate(1); x.setMonth(x.getMonth() + n); return X.iso(x); };
X.vols = (acts, unit, n, today, sp) => { const by = {}; for (const a of acts) if (!sp || a.sport == sp) { const k = unit == 'mois' ? a.date.slice(0, 7) + '-01' : mon(a.date), o = by[k] ||= { n: 0, km: 0, s: 0, up: 0 }; o.n++; o.km += a.km; o.s += a.s; o.up += +a.up || 0; } const z = unit == 'mois' ? X.addM(today, 0) : mon(today); return [...Array(n)].map((_, i) => { const k = unit == 'mois' ? X.addM(z, i - n + 1) : add(z, -7 * (n - 1 - i)); return { k, now: k == z, ...(by[k] || { n: 0, km: 0, s: 0, up: 0 }) }; }); };
// deux périodes de même durée, la première s'arrêtant aujourd'hui
X.PER = [['4s', '4 semaines'], ['3m', '3 mois'], ['an', 'Cette année']];
X.versus = (acts, k, today, sp) => { let a, b, c, d; if (k == 'an') { a = today.slice(0, 4) + '-01-01'; b = today; c = (+today.slice(0, 4) - 1) + '-01-01'; d = (+today.slice(0, 4) - 1) + today.slice(4); if (d.endsWith('02-29')) d = d.slice(0, 8) + '28'; } else { const n = k == '3m' ? 91 : 28; a = add(today, 1 - n); b = today; c = add(a, -n); d = add(a, -1); } return { a, b, c, d, now: X.tot(X.between(acts, a, b, sp)), old: X.tot(X.between(acts, c, d, sp)) }; };
// régularité : semaines avec au moins le nombre de sorties voulu
X.steadyWeeks = (acts, goal, today, n = 12) => { const m = mon(today), l = [...Array(n)].map((_, i) => { const w = add(m, -7 * (n - 1 - i)); return { w, n: new Set(X.between(acts, w, add(w, 6), 'course').map(a => a.date)).size }; }); let run = 0; for (let i = n - 2; i >= 0 && l[i].n >= goal; i--) run++; if (l[n - 1].n >= goal) run++; return { l, goal, ok: l.filter(w => w.n >= goal).length, run }; };
X.mix = (acts, P, a, b) => { const z = [0, 0, 0]; for (const x of acts) if (x.sport == 'course' && x.date >= a && x.date <= b) { if (x.log?.length) for (const e of x.log) z[e.z == 'E' || e.z == 'W' ? 0 : e.z == 'M' || e.z == 'T' ? 1 : 2] += e.s; else if (x.m?.hb && Object.keys(x.m.hb).length) for (const k in x.m.hb) { const h = X.hrr(+k + 2.5, P); z[h < .78 ? 0 : h < .9 ? 1 : 2] += x.m.hb[k]; } else z[(x.rpe || 4) < 6 ? 0 : 1] += x.s; } return z; };
// allure des sorties faciles, mois par mois, ramenée au plat
X.easyTrend = (acts, n, today) => X.vols([], 'mois', n, today).map(v => { const l = X.between(acts, v.k, add(X.addM(v.k, 1), -1), 'course').filter(a => a.s > 900 && !X.HARD[a.sc] && a.km > 2); return { k: v.k, n: l.length, p: l.length >= 2 ? med(l.map(a => a.s / (a.m?.eq || a.km * 1000) * 1000)) : null }; });

// ---------------------------------------------------------------- comparer
X.sigOf = (p, d) => { const T = d[d.length - 1]; if (!(T > 800)) return null; return [0, .25, .5, .75, 1].map(k => { let i = d.findIndex(v => v >= T * k); if (i < 0) i = p.length - 1; return [+p[i][0].toFixed(4), +p[i][1].toFixed(4)]; }); };
X.same = (a, b) => { const x = a.m?.sg, y = b.m?.sg; if (!x || !y || a.sport != b.sport || Math.abs(a.km / b.km - 1) > .09) return false; return x.every((q, i) => hav(q, y[i]) < 180); };
X.sames = (a, acts) => acts.filter(b => b.id != a.id && X.same(a, b));
// sorties semblables : même sport, distance proche, même genre d'effort
X.alike = (a, acts, n = 8) => acts.filter(b => b.id != a.id && b.date < a.date && b.sport == a.sport && Math.abs(b.km / a.km - 1) < .2 && !!X.HARD[b.sc] == !!X.HARD[a.sc] && diff(a.date, b.date) < 200).slice(0, n);
X.versusAlike = (a, acts) => { if (a.sport != 'course' || a.km < 2) return null; const S = X.sames(a, acts).filter(b => b.date < a.date), same = S.length >= 1, l = same ? S.slice(0, 8) : X.alike(a, acts); if (l.length < (same ? 1 : 3)) return null; const f = b => same ? b.s / b.km : b.s / (b.m?.eq || b.km * 1000) * 1000, m = med(l.map(f)), h = l.filter(b => b.m?.hr), dh = a.m?.hr && h.length >= 2 ? Math.round(a.m.hr - med(h.map(b => b.m.hr))) : null; return { same, l, d: f(a) - m, p: m, dh }; };
X.lineOf = a => { let m = 0; return (a.m?.sp || []).filter(s => s[0] > 300).map(s => { m += s[0]; return [m / 1000, s[1] / s[0] * 1000]; }); };
})(typeof globalThis != 'undefined' ? globalThis : this);
