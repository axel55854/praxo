// Praxo, coach en direct : observe la sortie chaque seconde, conseille, répond et adapte. Aucun accès à la page.
(function (G) {
'use strict';
const X = G.PX;
const GAP = { discret: 330, normal: 160, bavard: 85 };
X.CHAT = [['non', 'Aucun'], ['discret', 'Discret'], ['normal', 'Régulier'], ['bavard', 'Bavard']];
const TECH = [ // un geste à la fois, jamais pendant un effort rapide
  ['Relâche les épaules', 'Laisse-les descendre, loin des oreilles.'], ['Relâche les mains', 'Comme si tu tenais un papillon sans l’écraser.'], ['Regarde loin devant', 'À vingt mètres devant : ta nuque se redresse toute seule.'], ['Grandis-toi', 'Imagine un fil qui te tire vers le ciel.'], ['Coudes vers l’arrière', 'Tes bras donnent le rythme, sans croiser devant toi.', 1], ['Pose le pied sous toi', 'Des pas plus courts, plus légers, sans bruit.', 1], ['Souffle bien fort', 'Vide tes poumons, l’air rentrera tout seul.'], ['Desserre la mâchoire', 'Un visage détendu, et le corps suit.'],
  ['Respire par le ventre', 'Inspire sur trois pas, souffle sur trois pas.'], ['Cours sans bruit', 'Si tes pas claquent, raccourcis la foulée.', 1], ['Garde le bassin haut', 'Comme si tu avais grandi de deux centimètres.'], ['Regarde autour de toi', 'Trouve une chose jolie. Le temps passera plus vite.']];
const CHEER = {
  doux: ['Tu t’en sors très bien', 'Je suis avec toi', 'Quelle belle régularité', 'Profite de ce moment'], direct: ['Reste concentrée', 'Tiens ta ligne', 'Bon rythme, continue', 'Rien à changer'], rieur: ['Même les pigeons t’applaudissent', 'Tes baskets sont fières de toi', 'Le canapé attendra', 'On dirait presque que c’est facile']
};
X.Live = class {
  // o : ton, nom, bavard, rest (pouls au repos), max
  constructor(e, o = {}) { this.e = e; this.o = { ton: 'doux', bavard: 'normal', ...o }; this.last = 0; this.lastAny = 0; this.n = Math.floor((o.seed || 0) % 12); this.c = 0; this.seen = {}; this.base = null; this.cad = 0; this.feel = 0; this.hillAt = -999; this.logN = 0; this.drink = 0; }
  say(t, b, v) { this.e.emit('tip', t, b, v || `${t}. ${b}`); this.last = this.lastAny = this.e.t; }
  once(k) { if (this.seen[k]) return false; this.seen[k] = 1; return true; }
  slope() { // pente des 120 derniers mètres, lissée car l'altitude GPS est imprécise
    const p = this.e.p; let i = p.length - 1, d = 0; const z = p[i]; if (!z || z[2] == null) return null; const top = [], low = []; while (i > 0 && d < 150) { if (p[i][2] == null) return null; (d < 45 ? top : d > 95 ? low : []).push(p[i][2]); d += p[i][5] ? 0 : X.hav(p[i - 1], p[i]); i--; } if (d < 140 || !top.length || !low.length) return null; const m = l => l.reduce((a, b) => a + b, 0) / l.length; return (m(top) - m(low)) / 100;
  }
  watch(ev) { // appelé chaque seconde, avec les messages que le guidage vient d'émettre
    const e = this.e, t = e.t, o = this.o; if (ev?.length) this.lastAny = t; if (!e.on || e.auto || e.end || o.bavard == 'non') return;
    const s = e.step, el = t - e.s0, quiet = t - this.lastAny, calm = !s?.q, gap = GAP[o.bavard] || 160, run = e.sport == 'course';
    // retour immédiat sur la répétition qui vient de finir
    if (e.log.length > this.logN) { const l = e.log[e.log.length - 1]; this.logN = e.log.length; this.back = l.q && l.lo && l.d > 100 && !l.skip ? l : null; this.backAt = t; }
    if (this.back && s && t - this.backAt > 9) { const l = this.back, p = l.s / l.d * 1000; this.back = null; const nx = e.steps.slice(e.i).find(x => x.q), R = e.log.filter(x => x.q && x.lo && !x.skip && x.d > 100).slice(-3).map(x => x.s / x.d); if (nx && R.length == 3 && Math.max(...R) / Math.min(...R) < 1.025 && p >= l.lo * .985 && p <= l.hi * 1.015 && this.once('reg')) return this.say('Quelle régularité', 'Tes trois dernières sont presque identiques. Continue comme ça.'); return this.say(p < l.lo * .985 ? 'Un peu trop vite' : p > l.hi * 1.015 ? 'Un peu juste, pas grave' : 'Pile dans la cible', `${X.ms(p)} /km. ${p < l.lo * .985 && nx ? 'Garde de l’énergie pour les suivantes.' : p > l.hi * 1.015 && nx ? 'Récupère bien, on refait la même.' : nx ? 'La même chose à la prochaine.' : 'Le plus dur est derrière toi.'}`); }
    if (quiet < 22 || e.nav?.near(70)) return;
    if (t > 25 && calm && this.once('go')) return this.say('Pars doucement', run ? 'Laisse ton souffle se poser, le rythme viendra.' : 'Trouve ton souffle, sans forcer.');
    // avant la dernière répétition
    if (calm && s && e.steps[e.i + 1]?.of > 1 && e.steps[e.i + 1].i == e.steps[e.i + 1].of && el > 12 && this.once('der')) return this.say('Encore une dernière', 'La dernière compte double : reste belle jusqu’au bout.');
    if (s?.q) { if (s.s >= 300 && el > s.s * .5 && this.once('mi' + e.i)) return this.say('La moitié est faite', 'Relâche le haut du corps, garde le souffle régulier.'); return; }
    // côtes et descentes
    const g = this.slope(); if (g != null && t - this.hillAt > 400 && Math.abs(g) > .04) { this.hg = this.hs == Math.sign(g) ? this.hg + 1 : 1; this.hs = Math.sign(g); if (this.hg >= 6) { this.hillAt = t; this.hg = 0; const k = this.hk = (this.hk ?? -1) + 1; return g > 0 ? this.say('Ça monte', ['Petits pas, buste droit. Garde l’effort, oublie l’allure.', 'Regarde quelques mètres devant, pas le sommet. Pousse avec les bras.', 'Même souffle que sur le plat, quitte à ralentir beaucoup.'][k % 3]) : this.say('Voilà une descente', ['Penche-toi à peine, pas courts, laisse-toi porter sans freiner.', 'Récupère : souffle long, épaules basses.', 'Reste légère, les cuisses te diront merci demain.'][k % 3]); } } else if (g == null || Math.abs(g) < .03) this.hg = 0;
    // pouls qui grimpe à effort égal
    const cur = e.cur(); if (e.hr && cur && t > 600) { if (!this.base && t > 720) this.base = [e.hr, cur]; else if (this.base && !this.steep(g) && e.hr > this.base[0] * 1.09 && cur > this.base[1] * .97) { this.up = (this.up || 0) + 1; if (this.up > 45 && t - (this.driftAt || -999) > 900) { this.up = 0; this.driftAt = t; return this.say('Ton cœur monte', `${e.hr} pulsations pour la même allure. Ralentis un peu, bois si tu peux.`); } } else this.up = 0; }
    if (run && o.long > 4 && e.d / 1000 > o.long && this.once('long')) return this.say('Ta plus longue sortie du mois', 'Tu viens de la dépasser. Reste tranquille jusqu’au bout.');
    if (t - this.last < gap) return;
    // l'allure s'effrite
    if (run && t > 900 && !this.steep(g)) { const a = this.paceOf(120, 600), b = this.paceOf(t - 240, t); if (a && b && b > a * 1.08 && t - (this.fadeAt || -999) > 1200) { this.fadeAt = t; return this.say('Tu ralentis un peu', 'C’est normal. Raccourcis la foulée, redresse-toi, repars tranquillement.'); } }
    if (t - Math.max(this.drink, 600) > 1200 && this.long()) { this.drink = t; return this.say('Pense à boire', 'Si tu as de l’eau, quelques petites gorgées suffisent.'); }
    const T = this.span(); if (T && t > T * .5 && t < T * .58 && T > 1200 && this.once('half')) return this.say('Tu es à la moitié', `${X.nf(e.d / 1000)} km déjà faits. Le retour est toujours plus court.`);
    if (T && T - t < 330 && T - t > 60 && T > 900 && this.once('fin')) return this.say(`Encore ${X.hm(T - t)}`, 'Garde la même allure, finis en souriant.');
    if (run && this.cad > 100 && this.cad < 154 && t - (this.cadAt || -999) > 900 && t > 300 && !this.steep(g)) { this.cadAt = t; return this.say('Allège ta foulée', `Tu fais ${Math.round(this.cad)} pas par minute. Essaie des pas un peu plus courts et plus fréquents.`); }
    if (this.c++ % 3 == 2) { const l = CHEER[o.ton] || CHEER.doux; return this.say(l[(this.c + this.n) % l.length] + (o.nom && this.c % 2 ? ', ' + o.nom : ''), `${X.nf(e.d / 1000)} km en ${X.ms(t)}.`, `${l[(this.c + this.n) % l.length]}. ${X.nf(e.d / 1000)} km en ${Math.round(t / 60)} min.`); }
    const h = (run ? TECH : TECH.filter(q => !q[2])); const q = h[this.n++ % h.length]; this.say(q[0], q[1]);
  }
  steep(g) { return g != null && Math.abs(g) > .025; }
  long() { return this.e.t > 1500 && (!this.span() || this.span() > 3000); }
  span() { const e = this.e; if (!e.steps.length) return 0; return e.log.reduce((a, l) => a + l.s, 0) + e.steps.slice(Math.max(0, e.i)).reduce((a, s) => a + X.dur(s, null), 0); }
  paceOf(a, b) { const p = this.e.p; let m = 0, t = 0; for (let i = 1; i < p.length; i++) if (p[i][3] >= a && p[i][3] <= b && !p[i][5]) { m += X.hav(p[i - 1], p[i]); t += p[i][3] - p[i - 1][3]; } return m > 200 ? t / m * 1000 : 0; }

  // ce que tu lui dis change la séance ; renvoie true si les étapes ont changé
  tell(v) {
    const e = this.e, s = e.step, nm = this.o.nom ? ', ' + this.o.nom : '';
    if (v == 'bien') { this.feel = 0; const b = s?.q ? 'Reste dans la cible, inutile d’accélérer.' : 'Garde cette aisance, c’est exactement ce qu’on cherche.'; this.say('Parfait' + nm, b, 'Parfait. ' + b); return false; }
    if (v == 'mal') { const c = !!e.steps.length; if (c) { e.steps.splice(e.i < 0 ? e.steps.length : e.i); e.i = -1; } this.hurt = 1; this.o.bavard = 'non'; this.say('Arrête de courir', 'Marche. Si ça persiste, rentre. Poitrine serrée, malaise ou souffle bloqué : appelle le 15 ou le 112.', 'Arrête de courir et marche. Si la douleur persiste, rentre. En cas de douleur dans la poitrine, de malaise ou de souffle bloqué, appelle tout de suite le 15 ou le 112.'); return c; }
    this.feel++; const next = e.steps.slice(Math.max(0, e.i)); if (!e.steps.length || e.i < 0) { this.say('On lève le pied', 'Ralentis jusqu’à pouvoir parler, ou marche une minute.'); return false; }
    const work = next.filter(x => x.q), k = 1.04;
    if (this.feel >= 2 && work.length > 1) { // deuxième fois : on raccourcit
      const w = e.steps, keep = s.q ? s : work[0], i = w.indexOf(keep), j = w.lastIndexOf(work[work.length - 1]); w.splice(i + 1, j - i); const all = w.filter(x => x.of > 1); all.forEach((x, n) => { x.i = n + 1; x.of = all.length; }); this.seen.der = 1; this.say('On s’arrête là', s.q ? 'Finis celle-ci, puis retour au calme. Savoir couper, c’est progresser.' : 'Encore une seule, puis retour au calme. Savoir couper, c’est progresser.'); return true; }
    for (const x of next) { if (x.lo) { x.lo = Math.round(x.lo * k); x.hi = Math.round(x.hi * (x.q ? k : 1.1)); } if (!x.q && x !== s && x.s && x.s <= 180) x.s += 30; }
    e.cue = { t: e.t, dir: 0, n: 0, ok: 0 }; this.say('D’accord, j’allège', work.length ? 'Allure plus douce et récupérations plus longues. Dis-le-moi encore si ça ne suffit pas.' : 'Ralentis franchement, tu dois pouvoir parler.'); return true;
  }
  ask(q) { // questions simples, comprises sans connexion
    const e = this.e, st = e.state(), t = String(q).toLowerCase(), R = (a, b) => (this.say(a, b), 'dit');
    if (/poitrine|malaise|vertige|\bdouleur|j.ai mal|bless/.test(t)) return 'mal'; if (/fatigu|dur\b|dure\b|peux plus|difficile|trop vite|ralenti/.test(t)) return 'dur';
    if (/pause|arr[êe]te|stop/.test(t)) return 'pause'; if (/repren|reparti|continue/.test(t)) return 'reprise'; if (/suivant|passe/.test(t)) return 'suite';
    if (/reste|encore|bient[ôo]t|fini/.test(t)) { const T = this.span(); return e.step ? R(`Reste ${X.hm(Math.max(60, T - e.t))}`, `Pour cette étape : ${st.left.s != null ? X.ms(st.left.s) : X.nf(st.left.m, 0) + ' m'}.`) : R('Tu es libre', 'Aucune séance imposée, tu t’arrêtes quand tu veux.'); }
    if (/allure|vitesse|rythme/.test(t)) return st.cur ? R(`Tu es à ${X.pace(e.sport, 1000, st.cur)}`, e.step?.lo ? `La cible : ${X.rng(e.step.lo, e.step.hi)}.` : `En moyenne : ${X.pace(e.sport, 1000, st.avg)}.`) : R('Je mesure encore', 'Donne-moi quelques secondes de course.');
    if (/pouls|c(œ|oe)ur|cardio|pulsation/.test(t)) return e.hr ? R(`${e.hr} pulsations`, 'Par minute, en ce moment.') : R('Je n’ai pas ton pouls', 'Relie un capteur dans les réglages.'); if (/distance|kilom|combien|loin|temps|heure/.test(t)) return R(`${X.nf(e.d / 1000, 2)} km`, `En ${X.ms(e.t)}.`);
    if (/conseil|aide|astuce|motiv/.test(t)) { const c = TECH[this.n++ % TECH.length]; return R(c[0], c[1]); } if (/bien|super|forme|g[ée]nial/.test(t)) return 'bien';
    return R('Je n’ai pas compris', 'Demande-moi ce qu’il reste, ton allure, un conseil, ou dis « c’est dur ».');
  }
};
// cadence d'après les secousses du téléphone : on cherche la période qui se répète
X.cadence = (a, hz) => { const n = a.length; if (n < hz * 5) return 0; const m = a.reduce((x, y) => x + y, 0) / n, v = a.map(x => x - m), e = v.reduce((x, y) => x + y * y, 0) / n; if (e < 1.2) return 0; const c = k => { let s = 0; for (let i = 0; i < n - k; i++) s += v[i] * v[i + k]; return s / (n - k) / e; }, lo = Math.round(hz * .27), hi = Math.round(hz * .5); let b = 0, bk = 0; for (let k = lo; k <= hi; k++) { const x = c(k); if (x > b) { b = x; bk = k; } } if (b < .35) return 0; const y0 = c(bk - 1), y1 = b, y2 = c(bk + 1), d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) || 1); return 60 * hz / (bk + d); };
})(typeof globalThis != 'undefined' ? globalThis : this);
