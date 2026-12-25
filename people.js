// Praxo, personnages dessinés : une silhouette articulée, une pose par geste
(function (G) {
'use strict';
const X = G.PX, F = 107;
const mir = p => ({ ...p, h: m(p.h), n: m(p.n), b: m(p.b), a: p.a.map(l => l.map(m)), l: p.l.map(l => l.map(m)), wall: p.wall && 200 - p.wall }), m = q => [200 - q[0], q[1]];
// h tête, n nuque, b bassin, a bras [coude, main], l jambes [genou, cheville, pointe] ; le premier membre est devant
const up = { h: [101, 27], n: [100, 41], b: [99, 72], a: [[[104, 57], [109, 70]], [[96, 57], [94, 71]]], l: [[[102, 90], [101, F], [111, 109]], [[97, 90], [96, F], [106, 109]]] };
const quad = { h: [146, 60], n: [134, 67], b: [82, 70], a: [[[134, 88], [135, F]], [[138, 88], [140, F]]], l: [[[82, 106], [58, 107], [50, 109]], [[86, 106], [62, 107], [54, 109]]] };
const plank = { h: [152, 72], n: [139, 79], b: [97, 86], a: [[[138, 107], [157, 108]], [[142, 107], [161, 108]]], l: [[[68, 95], [40, 102], [38, 110]], [[70, 97], [44, 103], [42, 110]]] };
const side = { h: [150, 57], n: [138, 67], b: [96, 86], a: [[[131, 48], [128, 28]], [[138, 107], [156, 108]]], l: [[[67, 95], [38, 104], [36, 97]], [[67, 98], [38, 107], [36, 100]]] };
const hip = { h: [102, 32], n: [100, 46], b: [97, 78], a: [[[112, 61], [122, 78]], [[91, 62], [97, 77]]], l: [[[125, 82], [124, F], [134, 109]], [[82, 105], [54, 106], [46, 109]]] };
const ham = { h: [131, 51], n: [119, 57], b: [87, 68], a: [[[117, 74], [110, 88]], [[108, 72], [92, 76]]], l: [[[111, 87], [134, 105], [139, 96]], [[89, 90], [82, F], [92, 109]]] };
const calf = { wall: 164, h: [129, 37], n: [122, 50], b: [103, 75], a: [[[142, 56], [161, 50]], [[140, 60], [161, 56]]], l: [[[84, 92], [62, F], [72, 109]], [[121, 91], [117, F], [127, 109]]] };
X.POSE = {
  squat: [{ ...up, a: [[[113, 52], [127, 50]], [[111, 53], [124, 52]]] }, { h: [108, 43], n: [102, 56], b: [80, 85], a: [[[117, 61], [133, 58]], [[114, 63], [130, 61]]], l: [[[109, 86], [101, F], [111, 109]], [[105, 87], [97, F], [107, 109]]] }],
  fente: [{ h: [102, 29], n: [100, 43], b: [98, 74], a: [[[110, 58], [104, 71]], [[91, 58], [94, 72]]], l: [[[121, 86], [124, F], [134, 109]], [[85, 92], [68, 104], [75, 110]]] }, { h: [103, 41], n: [101, 55], b: [98, 86], a: [[[111, 70], [105, 83]], [[92, 70], [95, 84]]], l: [[[126, 85], [124, F], [134, 109]], [[89, 105], [64, 104], [70, 110]]] }],
  mollet: [up, { h: [101, 18], n: [100, 32], b: [99, 63], a: [[[104, 48], [109, 61]], [[96, 48], [94, 62]]], l: [[[102, 81], [101, 98], [109, 109]], [[97, 81], [96, 98], [104, 109]]] }],
  pont: [{ h: [40, 101], n: [54, 104], b: [90, 104], a: [[[70, 107], [87, 108]], [[70, 107], [87, 108]]], l: [[[119, 76], [128, F], [138, 109]], [[115, 78], [122, F], [132, 109]]] }, { h: [40, 101], n: [54, 103], b: [95, 79], a: [[[70, 107], [87, 108]], [[70, 107], [87, 108]]], l: [[[125, 73], [128, F], [138, 109]], [[120, 75], [122, F], [132, 109]]] }],
  planche: [plank], coteg: [side], coted: [mir(side)],
  oiseau: [quad, { ...quad, a: [[[154, 60], [175, 55]], [[136, 88], [137, F]]], l: [[[84, 106], [60, 107], [52, 109]], [[55, 65], [28, 61], [20, 65]]] }],
  chaise: [{ wall: 66, h: [81, 35], n: [77, 49], b: [76, 82], a: [[[86, 64], [100, 78]], [[83, 65], [96, 79]]], l: [[[108, 82], [108, F], [118, 109]], [[104, 83], [103, F], [113, 109]]] }],
  hancheg: [mir(hip)], hanched: [hip], ischiog: [ham], ischiod: [mir(ham)], molg: [calf], mold: [mir(calf)],
  cheville: [{ ...up, l: [[[116, 86], [126, 97], [136, 94]], [[97, 90], [96, F], [106, 109]]] }, { ...up, l: [[[116, 86], [126, 97], [131, 106]], [[97, 90], [96, F], [106, 109]]] }],
  course: [{ h: [112, 26], n: [106, 40], b: [97, 70], a: [[[93, 56], [84, 69]], [[118, 55], [130, 46]]], l: [[[121, 79], [116, 101], [126, 104]], [[89, 91], [65, 94], [60, 86]]] }, { h: [111, 28], n: [106, 42], b: [98, 72], a: [[[113, 59], [126, 52]], [[95, 58], [88, 71]]], l: [[[98, 92], [82, 106], [90, 111]], [[116, 84], [99, 96], [108, 100]]] }],
  bravo: [{ ...up, a: [[[117, 32], [124, 12]], [[84, 32], [77, 12]]], l: [[[108, 89], [111, F], [121, 109]], [[92, 89], [88, F], [79, 109]]] }],
  repos: [{ h: [82, 50], n: [77, 64], b: [72, 98], a: [[[91, 80], [110, 76]], [[66, 82], [54, 106]]], l: [[[110, 74], [126, F], [136, 109]], [[104, 102], [136, F], [146, 107]]] }]
};
X.ME = {}; X.SKIN = ['#f3cfb3', '#e0ac82', '#c68a62', '#8f5a3b', '#5b3826']; X.HAIR = ['#2a1a18', '#6b4128', '#b5652f', '#e2b45c', '#b9b9bd']; X.TOP = ['#ffd23f', '#f2617a', '#4fb3b8', '#7d9be0', '#ffffff'];
const seg = q => 'M' + q.map(p => p.join(' ')).join('L');
X.body = (p, o = {}) => {
  o = { ...X.ME, ...o };
  const sk = o.skin || '#c68a62', top = o.top || 'var(--Y)', sh = o.short || 'var(--sh,var(--I))', hr = o.hair || '#3a2220', so = o.shoe || 'var(--E)', th = (l, k) => [p.b, [p.b[0] + (l[0][0] - p.b[0]) * k, p.b[1] + (l[0][1] - p.b[1]) * k]], S = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  const leg = l => S(seg([p.b, l[0], l[1]]), sk, 7) + S(seg(th(l, .62)), sh, 10.5) + S(seg([l[1], l[2]]), so, 6), arm = a => S(seg([p.n, a[0], a[1]]), sk, 5.6) + S(seg([p.n, [p.n[0] + (a[0][0] - p.n[0]) * .6, p.n[1] + (a[0][1] - p.n[1]) * .6]]), top, 7.5);
  const [dx, dy] = [p.h[0] - p.n[0], p.h[1] - p.n[1]], L = Math.hypot(dx, dy), u = [dx / L, dy / L], f = p.flip ? -1 : p.b[0] > p.n[0] + 15 && p.n[1] > 60 ? -1 : 1, bun = p.front ? [p.h[0] + u[0] * 10, p.h[1] + u[1] * 10] : [p.h[0] - f * 7.5 + u[0] * 5, p.h[1] + u[1] * 5 + 1];
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g${p.front ? '' : ' style="filter:brightness(.8)"'}>${arm(p.a[1])}${leg(p.l[1])}</g>${S(seg([p.n, p.h]), sk, 5)}${S(seg([[p.n[0] - u[0] * 2, p.n[1] - u[1] * 2 + 2], p.b]), top, 14)}${leg(p.l[0])}<circle cx="${p.h[0]}" cy="${p.h[1]}" r="8.6" fill="${sk}"/>${p.front ? `<path d="M${p.h[0] - 8.6} ${p.h[1]}a8.6 8.6 0 0 1 17.2 0q-3.6-4.6-8.6-4.6t-8.6 4.6z" fill="${hr}"/>` : `<path d="M${p.h[0] - 8.6} ${p.h[1] + 1}a8.6 8.6 0 0 1 17.2-2q-7 1-10-3q-2 5-7.2 5z" fill="${hr}"/>`}${o.cut == 'court' ? '' : o.cut == 'queue' ? `<path d="M${bun[0]} ${bun[1]}q${-f * 7} 3 ${-f * 8} 13" stroke="${hr}" stroke-width="5"/>` : `<circle cx="${bun[0]}" cy="${bun[1]}" r="4.6" fill="${hr}"/>`}${arm(p.a[0])}</g>`;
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
