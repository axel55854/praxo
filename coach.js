// Praxo, jugement du coach : douleur, surcharge, explications, objectif, progression, choses à signaler. Aucun accès à la page.
(function (G) {
'use strict';
const X = G.PX, { sum, clamp, add, diff } = X, med = l => { const a = [...l].sort((x, y) => x - y), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; };
const runs = c => c._runs ||= c.acts.filter(a => a.sport == 'course');

// ---------------------------------------------------------------- journal du corps : ctx.days = { '2026-01-04': { f, z, i, r } }
X.ZONES = [['pied', 'Pied ou cheville'], ['tibia', 'Tibia ou mollet'], ['genou', 'Genou'], ['cuisse', 'Cuisse'], ['hanche', 'Hanche ou fesse'], ['dos', 'Dos'], ['autre', 'Ailleurs']];
X.ZN = { pied: 'au pied', tibia: 'à la jambe', genou: 'au genou', cuisse: 'à la cuisse', hanche: 'à la hanche', dos: 'au dos', autre: '' };
X.FLAGS = [['boite', 'Je boite'], ['gonfle', 'C’est gonflé ou rouge'], ['nuit', 'Ça fait mal au repos ou la nuit'], ['os', 'Un point précis de l’os fait mal quand j’appuie'], ['coeur', 'Poitrine, malaise ou souffle bloqué']];
// arrêt tant que ça fait mal, puis trois sorties de reprise avant de revenir au plan
X.pain = ctx => {
  const { today, days = {} } = ctx, D = Object.keys(days).filter(d => d <= today && d >= add(today, -30)).sort(), P = D.filter(d => days[d].f == 'douleur'); if (!P.length) return null;
  const last = P[P.length - 1], L = days[last], ago = diff(today, last); let first = last; for (let k = P.length - 2; k >= 0 && diff(first, P[k]) <= 4; k--) first = P[k];
  const ok = D.filter(d => d > last && (days[d].f == 'bien' || days[d].f == 'normal'))[0], z = L.z || 'autre', epi = P.filter((d, i) => !i || diff(d, P[i - 1]) > 4).length, long = diff(last, first) + 1;
  const urg = (L.r || []).includes('coeur'), see = urg || (L.r || []).length > 0 || (+L.i || 0) >= 6 || long > 3 || epi > 1, why = urg ? 'urgence' : (L.r || []).length ? 'signe' : (+L.i || 0) >= 6 ? 'forte' : long > 3 ? 'dure' : epi > 1 ? 'revient' : '';
  const o = { z, i: +L.i || 0, last, first, ago, long, epi, see, why, urg };
  if (!ago) return { ...o, st: 'stop' };
  if (!ok && ago <= 7) return { ...o, st: 'attente' };
  const from = ok || add(last, 7), done = runs(ctx).filter(a => a.date >= from && a.date <= today && (a.km >= 1.5 || a.s > 720)).length;
  return done >= 3 ? null : { ...o, st: 'reprise', step: done + 1, from };
};
X.backRun = (step, zn) => { const s = X.make(step == 1 ? 'marche' : step == 2 ? 'recup' : 'facile', { k: 3, km: 5, max: 35 }, zn); s.key = 0; s.back = step; s.name = ['', 'Reprise : marche et course', 'Reprise : footing court', 'Reprise : footing facile'][step]; s.why = ['', 'Première sortie après ta douleur : on alterne course et marche. Tu t’arrêtes dès que ça revient.', 'Deuxième sortie de reprise : courte et très facile. Si tout va bien demain matin, on continue.', 'Dernière étape : un vrai footing facile. Ensuite, le plan reprend normalement.'][step]; return s; };

// ---------------------------------------------------------------- surcharge : des faits, pas un score
X.overload = ctx => ctx._ov ||= over(ctx); // une fois par calcul
const over = ctx => {
  const { acts, today, form, days = {}, P } = ctx, L = ctx.lvl?.L, R = runs(ctx), w = [], f = form[form.length - 1], p = form[form.length - 2] || f, since = n => add(today, -n);
  const tired = [0, 1, 2, 3, 4, 5, 6].filter(k => days[since(k)]?.f == 'fatigue').length, t3 = [0, 1, 2].filter(k => days[since(k)]?.f == 'fatigue').length;
  if (tired >= 3 || t3 >= 2) w.push(['fatigue', `Tu t’es dite fatiguée ${tired} jours sur les sept derniers.`]);
  const ez = R.filter(a => a.date > since(10) && a.rpe && !X.HARD[a.sc] && a.sc != 'longue'); if (ez.length >= 2 && sum(ez, a => a.rpe) / ez.length >= 6.5) w.push(['effort', 'Tes sorties faciles te paraissent dures en ce moment.']);
  const k7 = sum(R.filter(a => a.date > since(7) && a.date <= today), a => a.km), b4 = sum(R.filter(a => a.date > since(35) && a.date <= since(7)), a => a.km) / 4; if (b4 > 6 && k7 > b4 * 1.35 && k7 - b4 > 6) w.push(['volume', `${X.nf(k7, 0)} km en sept jours, contre ${X.nf(b4, 0)} d’habitude.`]);
  if (p.c > 12 && p.f / p.c > 1.55 && p.f - p.c > 14) w.push(['charge', 'Tes efforts des derniers jours dépassent nettement ton habitude.']);
  const l10 = Math.max(0, ...R.filter(a => a.date > since(10)).map(a => a.km)), l30 = Math.max(0, ...R.filter(a => a.date > since(45) && a.date <= since(10)).map(a => a.km)); if (l30 > 5 && l10 > l30 * 1.3 && l10 > 9) w.push(['longue', `Ta sortie de ${X.nf(l10)} km est bien plus longue que les précédentes (${X.nf(l30)} km au plus).`]);
  const ef = l => med(l.filter(a => a.m?.hr && a.s > 1200 && !X.HARD[a.sc]).map(a => (a.m.eq || a.km * 1000) / a.s / Math.max(.3, X.hrr(a.m.hr, P)))), n1 = R.filter(a => a.date > since(10)), n0 = R.filter(a => a.date > since(50) && a.date <= since(10)), hr = l => l.filter(a => a.m?.hr && a.s > 1200 && !X.HARD[a.sc]).length; if (hr(n1) >= 2 && hr(n0) >= 4 && ef(n1) < ef(n0) * .93) w.push(['pouls', 'À allure égale, ton cœur bat plus vite que d’habitude.']);
  return { why: w, n: w.length, lv: w.length >= 2 ? 2 : w.length, hot: w.some(x => x[0] == 'charge'), burnt: p.c > 12 && p.f / p.c > 1.9 };
};

// ---------------------------------------------------------------- comprendre une séance
const EXP = {
  marche: ['Bâtir ton endurance sans te blesser', 'Tes tendons et tes os s’habituent aux chocs plus lentement que ton souffle : les pauses marchées leur laissent ce temps.', 'Cours assez lentement pour pouvoir parler, puis marche d’un bon pas, sans attendre d’être essoufflée.', 'Trop dur ? Garde la durée totale, mais raccourcis les minutes courues.'],
  recup: ['Récupérer en bougeant', 'Un peu de sang frais dans les jambes, sans fatigue en plus.', 'Très lentement, presque trop. Oublie la montre.', 'Pas envie ? Le repos complet convient aussi bien.'],
  facile: ['Développer ton endurance', 'Ton cœur, tes muscles et ta capacité à brûler les graisses progressent surtout à cette allure.', 'Tu dois pouvoir faire des phrases entières. Dans les montées, ralentis.', 'Essoufflée ? Ralentis ou marche une minute : la séance reste réussie.'],
  foulees: ['Garder des jambes vives', 'De courtes accélérations améliorent ta foulée, presque sans fatigue.', 'Footing facile, puis vingt secondes rapides et relâchées. Tu dois finir chaque ligne droite en contrôle.', 'Jambes lourdes ? Fais-en trois au lieu de six, ou garde seulement le footing.'],
  longue: ['Tenir plus longtemps', 'Ton corps apprend à économiser ses réserves et tes jambes à encaisser la durée.', 'Pars plus lentement que tu ne le voudrais. Au-delà d’une heure et quart, emporte de l’eau et de quoi manger.', 'Fatiguée en route ? Coupe court : mieux vaut 80 % bien fait que forcer.'],
  cotes: ['Gagner en force', 'La pente muscle les jambes et fait monter le cœur, avec moins de chocs que le plat.', 'Petits pas, buste droit, regard devant. Redescends en marchant ou en trottinant doucement.', 'Garde la même vitesse sur toutes : si la dernière s’écroule, tu es partie trop vite.'],
  fartlek: ['Réveiller ta vitesse', 'Tu habitues ton cœur à changer de rythme.', 'Minutes vives mais contrôlées, minutes tranquilles vraiment tranquilles.', 'Trop dur ? Allonge la partie tranquille.'],
  vma: ['Relever ta vitesse maximale', 'Des efforts courts près de ton maximum : c’est le moteur qui grossit.', 'Toutes les répétitions à la même allure. La première doit paraître presque facile.', 'Si tu perds plus de dix secondes au kilomètre, arrête là : la séance est faite.'],
  vma2: ['Tenir un effort intense', 'Assez long pour que ton cœur travaille à plein régime.', 'Régulière du premier au dernier mètre. Récupère en trottinant, pas à l’arrêt.', 'Allure impossible à tenir ? Allonge les récupérations avant de ralentir.'],
  seuil: ['Repousser le moment où ça brûle', 'Tu apprends à ton corps à recycler l’acidité que produit l’effort.', 'Difficile mais maîtrisé : tu peux dire quelques mots, pas une phrase.', 'Si tu finis à bout, c’était trop vite. Vise un peu plus lent la prochaine fois.'],
  tempo: ['Tenir une allure soutenue', 'Tu deviens à l’aise à une allure qui, aujourd’hui, te demande de la concentration.', 'Installe-toi en deux ou trois minutes, puis ne bouge plus.', 'Coupe en deux moitiés avec deux minutes de trot si c’est trop long.'],
  spe: ['Apprendre l’allure de ta course', 'Le jour J, cette allure te semblera familière.', 'Ni plus vite ni plus lentement que la cible, même si les premières semblent faciles.', 'Si la cible est hors de portée, dis-le-moi : on ajuste l’objectif.'],
  test: ['Mesurer où tu en es', 'Je recale toutes tes allures sur ce que tu vaux aujourd’hui.', 'Échauffe-toi bien. Pars un peu en dedans, accélère au dernier kilomètre.', 'Pas en forme ? Déplace-le : un test fait fatiguée fausse la suite.'],
  veille: ['Rester vive avant la course', 'Un rappel de vitesse, sans entamer tes réserves.', 'Court et léger. Tu dois rentrer avec l’envie de courir.', 'Nerveuse ? C’est normal, et ça ne dit rien de ta forme.'],
  course: ['Faire ce que tu as préparé', 'Tout le travail est derrière toi.', 'Départ retenu, milieu régulier, fin plus vive.', 'Si la chaleur ou le vent s’en mêlent, cours à l’effort et oublie le chrono.']
};
X.explain = s => { const e = EXP[s.back == 1 ? 'marche' : s.code] || EXP.facile, hard = X.HARD[s.code], long = s.code == 'longue' || s.min > 85; return { but: e[0], gain: e[1], how: e[2], ease: e[3], after: s.code == 'course' ? 'Une semaine sans séance rapide ensuite, plus si c’était un semi ou un marathon.' : hard ? 'Deux jours avant le prochain effort intense. Demain, repos ou course facile.' : long ? 'Un ou deux jours tranquilles ensuite, même si tu te sens bien.' : 'Tu peux recourir dès demain.' }; };
// repos conseillé après la dernière sortie
X.recover = ctx => { const a = runs(ctx).find(a => a.date >= add(ctx.today, -3)); if (!a) return null; const p = X.load(a, ctx.P, ctx.lvl?.L), d = X.HARD[a.sc] || a.s > 5400 || p > 95 ? 2 : p > 60 ? 1 : 0, to = add(a.date, d + (d ? 1 : 0)); return d && to > ctx.today ? { a, to, txt: `Prochain effort intense conseillé à partir de ${X.when(to, ctx.today)}. D’ici là, repos ou course facile.` } : null; };

// ---------------------------------------------------------------- objectif de temps encore juste ?
X.goalCheck = (ctx, pl) => {
  const A = ctx.P.plan; if (!pl?.g || !A?.t || !ctx.lvl || !pl.cur) return null; const M = X.GM[pl.g], rem = pl.n - 1 - pl.weeks.indexOf(pl.cur), can = X.time(M, ctx.lvl.L * X.gain(rem)), n = runs(ctx).filter(a => a.date >= add(ctx.today, -28)).length, st = pl.g > 20 ? 60 : pl.g > 5 ? 30 : 10; if (n < 3) return null;
  const k = can / A.t; return k > 1.04 ? { k: 'haut', can, t: Math.ceil(can / st) * st } : k < .965 ? { k: 'bas', can, t: Math.ceil(can / st) * st } : null;
};

// ---------------------------------------------------------------- progression ou stagnation, avec une raison
X.progress = ctx => '_pr' in ctx ? ctx._pr : ctx._pr = prog(ctx);
const prog = ctx => {
  const { acts, P, today, lvl } = ctx; if (!lvl) return null; const at = n => X.level(acts, P, add(today, -n))?.L || null, a = at(28), b = at(56), c = at(98), R = runs(ctx), o = { L: lvl.L, l28: a, l56: b }, r8 = R.filter(x => x.date > add(today, -56)), pw = r8.length / 8;
  const g = b ? lvl.L / b - 1 : 0, g2 = c ? lvl.L / c - 1 : null; o.g = g; o.st = !b ? 'debut' : g > .012 ? 'monte' : g < -.012 ? 'baisse' : g2 != null && Math.abs(g2) < .012 && pw >= 1.5 ? 'plateau' : 'stable';
  const eff = (x, y) => { const l = R.filter(q => q.date > add(today, -x) && q.date <= add(today, -y) && q.m?.hr && q.s > 1200 && !X.HARD[q.sc]); return l.length >= 3 ? med(l.map(q => (q.m.eq || q.km * 1000) / q.s / Math.max(.3, X.hrr(q.m.hr, P)))) : 0; }, e1 = eff(28, 0), e0 = eff(84, 28); if (e1 && e0) o.eff = e1 / e0 - 1;
  const mix = X.mix(acts, P, add(today, -55), today), T = sum(mix, x => x), ez = T ? mix[0] / T : 1, lg = Math.max(0, ...r8.map(q => q.km)), wk = sum(r8, q => q.km) / 8;
  o.tip = o.st == 'plateau' || o.st == 'baisse' ? pw < 2.5 ? `Tu cours ${X.nf(pw)} fois par semaine en moyenne. Une sortie facile de plus, même courte, est le levier le plus sûr.` : ez < .7 ? `Seulement ${X.nf(ez * 100, 0)} % de ton temps est vraiment facile. Ralentis ces sorties-là : tu auras de l’énergie pour les séances rapides.` : ez > .96 ? 'Presque tout ton temps est facile. Une séance un peu rapide par semaine relancerait la machine.' : lg < wk * .3 ? 'Ta sortie la plus longue reste courte. L’allonger doucement ferait progresser ton endurance.' : 'Tes entraînements se ressemblent : change le type de séance rapide pendant trois ou quatre semaines.' : '';
  return o;
};

// ---------------------------------------------------------------- ce que Praxo signale, au plus utile d'abord
// more : { shoes: [{name, k, max}], saved: jours depuis la dernière sauvegarde, fresh: sorties non sauvegardées, synced }
X.notes = (ctx, pl, more = {}) => {
  const { today, P, acts } = ctx, o = [], hid = P.vu || {}, push = (id, w, t, b, a) => { if (!(hid[id] && diff(today, hid[id]) < w)) o.push({ id, t, b, a }); }, pain = X.pain(ctx), ov = X.overload(ctx), now = ctx.now;
  if (pain?.see && pain.st != 'reprise') push('soin', 1, pain.urg ? 'Fais-toi examiner sans attendre' : 'Cette douleur mérite un avis', pain.urg ? 'Douleur dans la poitrine, malaise ou souffle bloqué : appelle le 15 ou le 112 si c’est en cours. Pas de course avant un avis médical.' : { signe: 'Boiterie, gonflement, douleur au repos ou point précis sur l’os : montre-la à un médecin avant de recourir.', forte: 'Tu l’as notée forte. Montre-la à un médecin ou à un kinésithérapeute avant de recourir.', dure: `Elle dure depuis ${pain.long} jours. Un médecin ou un kinésithérapeute t’évitera de perdre des semaines.`, revient: 'Elle est déjà revenue ce mois-ci. Fais chercher la cause plutôt que d’attendre qu’elle passe.' }[pain.why], []);
  if (ov.lv >= 2 && !P.light?.[X.mon(today)] && !(pain && pain.st != 'reprise')) push('surcharge', 3, 'Ton corps demande de souffler', ov.why.map(x => x[1]).join(' '), pl ? [['light', 'Alléger ma semaine']] : []);
  const gc = X.goalCheck(ctx, pl); if (gc) push('objectif', 12, gc.k == 'haut' ? 'Ton temps visé est devenu ambitieux' : 'Tu peux viser mieux', gc.k == 'haut' ? `D’après tes dernières sorties, ${X.ms(gc.can)} est réaliste pour le jour J, contre ${X.ms(P.plan.t)} prévu. Viser trop haut use plus que ça n’aide.` : `Tes dernières sorties laissent espérer ${X.ms(gc.can)}, contre ${X.ms(P.plan.t)} prévu.`, [['retime', `Viser ${X.ms(gc.t)}`, gc.t]]);
  if (pl && pl.end < today) push('fini', 2, pl.g ? 'Ton objectif est passé' : 'Ton cycle est terminé', 'Prends une semaine légère, puis choisis la suite.', [['plan', 'Choisir la suite']]);
  const pr = X.progress(ctx); if (pr?.st == 'plateau') push('plateau', 21, 'Ton niveau ne bouge plus depuis trois mois', pr.tip, [['go', 'Voir mes progrès', 'forme']]); else if (pr?.st == 'monte' && pr.g > .03) push('monte', 28, 'Tu progresses nettement', `Sur 10 km, c’est ${X.ms(X.time(10000, pr.l56) - X.time(10000, pr.L))} de moins qu’il y a huit semaines. Tes allures ont été recalées.`, [['go', 'Voir mes progrès', 'forme']]);
  for (const c of more.shoes || []) if (c.k >= c.max * .95) push('ch' + c.id, 14, `${c.name} : ${X.nf(c.k, 0)} km`, 'Regarde l’usure de la semelle et pense à une nouvelle paire. Alterne les deux quelques semaines.', [['shoes', 'Mes chaussures']]);
  if (!more.synced && more.fresh >= 5 && more.saved > 21) push('sauve', 7, 'Pense à une sauvegarde', `${more.fresh} sorties n’existent que sur ce téléphone.`, [['backup', 'Sauvegarder maintenant']]);
  const last = runs(ctx)[0]; if (pl && last && diff(today, last.date) >= 9 && !pain && !X.paused(P, today)) push('retour', 5, 'Ça fait un moment', `Ta dernière course date du ${X.dfr(last.date)}. Rien à rattraper : une sortie courte et facile suffit pour relancer.`, [['easy', 'Une sortie facile']]);
  return o;
};
X.paused = (P, d) => (P.off || []).find(o => o.a <= d && o.b >= d) || null;
})(typeof globalThis != 'undefined' ? globalThis : this);
