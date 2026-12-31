// Praxo, personnages dessinés : une silhouette articulée, une pose par geste
(function (G) {
'use strict';
const X = G.PX, F = 107;
// h tête, n nuque, b bassin, a bras [coude, main], l jambes [genou, cheville, pointe] ; le premier membre est devant
const up = { h: [101, 27], n: [100, 41], b: [99, 72], a: [[[104, 57], [109, 70]], [[96, 57], [94, 71]]], l: [[[102, 90], [101, F], [111, 109]], [[97, 90], [96, F], [106, 109]]] };
X.POSE = {
  course: [{ h: [112, 26], n: [106, 40], b: [97, 70], a: [[[93, 56], [84, 69]], [[118, 55], [130, 46]]], l: [[[121, 79], [116, 101], [126, 104]], [[89, 91], [65, 94], [60, 86]]] }, { h: [111, 28], n: [106, 42], b: [98, 72], a: [[[113, 59], [126, 52]], [[95, 58], [88, 71]]], l: [[[98, 92], [82, 106], [90, 111]], [[116, 84], [99, 96], [108, 100]]] }],
  bravo: [{ ...up, a: [[[117, 32], [124, 12]], [[84, 32], [77, 12]]], l: [[[108, 89], [111, F], [121, 109]], [[92, 89], [88, F], [79, 109]]] }],
  repos: [{ h: [82, 50], n: [77, 64], b: [72, 98], a: [[[91, 80], [110, 76]], [[66, 82], [54, 106]]], l: [[[110, 74], [126, F], [136, 109]], [[104, 102], [136, F], [146, 107]]] }]
};
X.ME = {}; X.SKIN = ['#f3cfb3', '#e0ac82', '#c68a62', '#8f5a3b', '#5b3826']; X.HAIR = ['#2a1a18', '#6b4128', '#b5652f', '#e2b45c', '#b9b9bd']; X.TOP = ['#ffd23f', '#f2617a', '#4fb3b8', '#7d9be0', '#ffffff'];
// un membre : large à l'attache, fin au bout, avec un léger galbe
const N1 = v => v.toFixed(1), limb = (a, b, r0, r1, rm) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, x = -dy / L, y = dx / L, m = rm ? [a[0] + dx * .32, a[1] + dy * .32] : null, P = (q, r, s) => `${N1(q[0] + x * r * s)} ${N1(q[1] + y * r * s)}`; return `M${P(a, r0, 1)}${m ? `Q${P(m, rm, 1)} ` : 'L'}${P(b, r1, 1)}A${r1} ${r1} 0 0 0 ${P(b, r1, -1)}${m ? `Q${P(m, rm, -1)} ` : 'L'}${P(a, r0, -1)}A${r0} ${r0} 0 0 0 ${P(a, r0, 1)}Z`; };
X.body = (p, o = {}) => {
  o = { ...X.ME, ...o };
  const sk = o.skin || '#c68a62', top = o.top || 'var(--Y)', sh = o.short || 'var(--sh,var(--I))', hr = o.hair || '#3a2220', so = o.shoe || 'var(--E)', D = (d, c) => `<path d="${d}" fill="${c}"/>`, to = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const leg = l => { const [k, a, t] = l, fx = t[0] - a[0], fy = t[1] - a[1], F = Math.hypot(fx, fy) || 1, heel = [a[0] - fx / F * 1.6, a[1] - fy / F * 1.6]; return D(limb(p.b, k, 5.6, 3.7), sk) + D(limb(k, a, 3.7, 2.5, 5), sk) + D(limb(heel, t, 3.3, 2.5), so) + D(limb(p.b, to(p.b, k, .6), 6.3, 5.5), sh); }, arm = a => D(limb(p.n, a[0], 3.6, 2.6), sk) + D(limb(a[0], a[1], 2.6, 2.1, 3), sk) + `<circle cx="${N1(a[1][0])}" cy="${N1(a[1][1])}" r="2.7" fill="${sk}"/>` + D(limb(p.n, to(p.n, a[0], .62), 4.3, 3.6), top);
  const [dx, dy] = [p.h[0] - p.n[0], p.h[1] - p.n[1]], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], f = p.flip ? -1 : p.b[0] > p.n[0] + 15 && p.n[1] > 60 ? -1 : 1, bun = p.front ? [p.h[0] + u[0] * 10, p.h[1] + u[1] * 10] : [p.h[0] - f * 7.5 + u[0] * 5, p.h[1] + u[1] * 5 + 1];
  const bx = p.b[0] - p.n[0], by = p.b[1] - p.n[1], B = Math.hypot(bx, by) || 1, nx = -by / B, ny = bx / B, q = (k, r, s) => { const c = (p.cv || 0) * 4 * k * (1 - k); return [p.n[0] + bx * k + nx * (r * s + c), p.n[1] + by * k + ny * (r * s + c)].map(N1).join(' '); }, [R0, R1, R2] = p.front ? [9, 6.8, 7.8] : [7, 5.8, 6.8];
  const torso = `M${q(-.02, R0 * .7, 1)}C${q(.18, R0, 1)} ${q(.42, R1, 1)} ${q(.6, R1, 1)}S${q(.94, R2, 1)} ${q(1.04, R2 * .9, 1)}Q${q(1.24, 0, 1)} ${q(1.04, R2 * .9, -1)}C${q(.94, R2, -1)} ${q(.78, R1, -1)} ${q(.6, R1, -1)}S${q(.18, R0, -1)} ${q(-.02, R0 * .7, -1)}Q${q(-.13, 0, 1)} ${q(-.02, R0 * .7, 1)}Z`;
  return `<g stroke-linecap="round" stroke-linejoin="round"><g${p.front ? '' : ' style="filter:brightness(.8)"'}>${arm(p.a[1])}${leg(p.l[1])}</g>${D(limb(p.n, p.h, 2.7, 2.7), sk)}${D(torso, top)}${leg(p.l[0])}<circle cx="${p.h[0]}" cy="${p.h[1]}" r="8.6" fill="${sk}"/>${p.front ? `<path d="M${p.h[0] - 8.6} ${p.h[1]}a8.6 8.6 0 0 1 17.2 0q-3.6-4.6-8.6-4.6t-8.6 4.6z" fill="${hr}"/>` : `<path d="M${p.h[0] - 8.6} ${p.h[1] + 1}a8.6 8.6 0 0 1 17.2-2q-7 1-10-3q-2 5-7.2 5z" fill="${hr}"/>`}${o.cut == 'court' ? '' : o.cut == 'queue' ? `<path d="M${bun[0]} ${bun[1]}q${-f * 7} 3 ${-f * 8} 13" fill="none" stroke="${hr}" stroke-width="5"/>` : `<circle cx="${bun[0]}" cy="${bun[1]}" r="4.6" fill="${hr}"/>`}${arm(p.a[0])}</g>`;
};
let n = 0; X.figure = (name, o = {}) => { // dessin animé en deux temps, fixe si la personne préfère moins de mouvement
  const l = X.POSE[name] || X.POSE.course, w = l[0].wall; n++; return `<svg class="fig${l.length > 1 && !o.still ? ' two' : ''}" viewBox="${o.box || '10 0 180 116'}" role="img" aria-label="${o.label || ''}">${o.floor === 0 ? '' : `<path d="M14 113.5q42-2.4 84-.6t88-.4" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>`}${w ? `<path d="M${w} 8q-1.6 50 .4 104" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>` : ''}<g>${X.body(l[0], o)}</g>${l[1] && !o.still ? `<g>${X.body(l[1], o)}</g>` : ''}</svg>`;
};

// voix du coach : trois tons, une phrase par jour
const pickOf = (l, s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return l[h % l.length]; };
const V = {
  doux: { dur: ['On prend le temps de bien s’échauffer, et après on s’amuse.', 'Aujourd’hui on bouscule un peu les jambes, sans se faire mal.', 'Fais de ton mieux, ce sera déjà très bien.'], cool: ['Sors le nez dehors, le reste viendra tout seul.', 'Aucune pression aujourd’hui : cours comme on se promène.', 'Va doucement et regarde le paysage.'], long: ['Prends ton temps, on n’a pas de train à attraper.', 'Une belle sortie tranquille, avec de l’eau et de bonnes chaussures.'], repos: ['Pieds en l’air, c’est mérité.', 'Aujourd’hui, on ne fait rien et on le fait bien.', 'Profite, ton corps travaille pour toi.'], fait: ['Je suis content pour toi.', 'Bravo d’y être allée.', 'Voilà, c’est dans la poche.'] },
  direct: { dur: ['On y va. Échauffement soigné, puis tu donnes.', 'C’est la séance qui compte cette semaine.', 'Reste propre jusqu’à la dernière.'], cool: ['Lentement. Vraiment lentement.', 'Facile veut dire facile.', 'Tu dois finir en ayant envie de continuer.'], long: ['De la durée, rien d’autre.', 'Pars plus lentement que tu ne le voudrais.'], repos: ['Pas de course aujourd’hui.', 'Le repos fait partie du plan.'], fait: ['C’est fait.', 'Bon boulot.', 'Au suivant.'] },
  rieur: { dur: ['Tes jambes vont râler. Laisse-les parler.', 'Promis, les répétitions ont une fin.', 'Le canapé sera encore là après.'], cool: ['Si un escargot te double, tu es presque à la bonne allure.', 'Allure « je peux raconter ma semaine ».', 'Interdiction de se prendre pour une fusée.'], long: ['Prévois une bonne histoire à te raconter.', 'Longue, oui. Pénible, non : on papote en route.'], repos: ['Mission du jour : canapé, avec application.', 'Tes baskets aussi ont droit à leur dimanche.'], fait: ['Tes baskets demandent un autographe.', 'Le canapé t’attend, tu l’as gagné.'] }
};
X.TONES = [['doux', 'Bienveillant'], ['direct', 'Direct'], ['rieur', 'Avec humour']];
X.voice = (tone, k, seed) => pickOf((V[tone] || V.doux)[k], seed + k);
X.hello = (h, name) => (h < 5 ? 'Encore debout' : h < 18 ? 'Bonjour' : 'Bonsoir') + (name ? ' ' + name : '') + (h < 5 ? ' ?' : '');

// ambiances : deux encres et un troisième ton
X.AMB = { lac: { n: 'Bleu et rouge', c: ['#141c66', '#ff3b2f', '#8f9fe6', '#ffd84d', '#e0001a'] }, foret: { n: 'Vert et tomate', c: ['#0c3a24', '#ff5a36', '#86b898', '#f6dd8c', '#d62a0c'] }, brique: { n: 'Noir et jaune', c: ['#1d1d1b', '#ffd21f', '#a8a59c', '#ff5a40', '#d3200c'] }, nuage: { n: 'Prune et ciel', c: ['#4a1d3f', '#93cfee', '#c79ab9', '#ffd68a', '#b8326d'] } };
X.PAL = X.AMB.lac;
X.setAmb = k => { const a = X.PAL = X.AMB[k] || X.AMB.lac; ['I', 'S', 'E', 'Y', 'R'].forEach((v, i) => document.documentElement.style.setProperty('--' + v, a.c[i])); };
})(typeof globalThis != 'undefined' ? globalThis : this);
