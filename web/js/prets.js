// SOLIDOR 0.7 · Prêts : produits, octroi, échéancier, remboursements, retards, rappels, garantie, anticipé, rééchelonnement
// Deux méthodes au choix de la structure : taux fixe (sur le montant de départ) ou dégressif (sur ce qui reste dû).

const FREQS = { mois: 'Chaque mois', semaine: 'Chaque semaine', jour: 'Chaque jour', libre: 'Libre (tout à la fin)' };
const GAR_TYPES = { epargne: 'Épargne bloquée', retenue: 'Retenue sur le prêt', depot: 'Dépôt séparé', caution: 'Caution d’une personne ou d’un groupe', materielle: 'Garantie matérielle', aucune: 'Aucune garantie' };
const METHODES = { degressif: 'Dégressif', fixe: 'Taux fixe' };
const joursEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const arr = n => Math.round(n || 0);

function produitNeuf(nom) {
  return { id: uid('pp'), nom: nom || 'Nouveau produit', actif: true, methode: 'degressif', frequence: 'mois',
    tranches: [{ min: 10000, max: 100000, dmin: 1, dmax: 3, taux: 1.5, garantie: 20 }, { min: 100001, max: 500000, dmin: 1, dmax: 6, taux: 1.5, garantie: 20 }, { min: 500001, max: 2000000, dmin: 3, dmax: 12, taux: 1.25, garantie: 30 }],
    surplus: 'avance', tauxModifiable: true,
    grace: 3, graceMois: true, penalite: 1, penaliteAuto: false, rappels: true, rendreAuto: true, solderGarantie: true, delaiGarantie: 30, partiel: 'duree', anticipeFixe: 'ecoules', indemnite: 0 };
}
const prSet = () => DB.settings.prets || (DB.settings.prets = JSON.parse(JSON.stringify(PR0)));
const produits = () => prSet().produits;
const produit = id => produits().find(p => p.id === id);
const pret = id => (DB.prets || []).find(p => p.id === id);
function trancheDe(prod, montant) { return (prod.tranches || []).find(t => montant >= t.min && montant <= t.max) || null; }

// ---------- Calendrier et calcul ----------
function nbEcheances(freq, mois) { return freq === 'semaine' ? Math.max(1, Math.round(mois * 52 / 12)) : freq === 'jour' ? Math.max(1, mois * 30) : freq === 'libre' ? 1 : Math.max(1, mois); }
function tauxPeriode(taux, freq, mois) { return freq === 'semaine' ? taux * 12 / 52 : freq === 'jour' ? taux * 12 / 365 : freq === 'libre' ? taux * mois : taux; }
const parAn = (freq, mois) => freq === 'semaine' ? 52 : freq === 'jour' ? 365 : freq === 'libre' ? 12 / Math.max(1, mois) : 12;
function dateEcheance(premiere, freq, k) { if (freq === 'semaine') return addDays(premiere, 7 * k); if (freq === 'jour') return addDays(premiere, k); return ajoutMois(premiere, k, +premiere.slice(8, 10)); }
function premiereDate(debut, freq, mois) { if (freq === 'semaine') return addDays(debut, 7); if (freq === 'jour') return addDays(debut, 1); if (freq === 'libre') return ajoutMois(debut, mois, +debut.slice(8, 10)); return ajoutMois(debut, 1, +debut.slice(8, 10)); }
// Échéancier : capital égal à chaque échéance ; intérêts fixes (montant de départ) ou dégressifs (ce qui reste dû)
function genEcheances(o) {
  const n = nbEcheances(o.freq, o.mois), r = tauxPeriode(o.taux, o.freq, o.mois) / 100, C = o.montant;
  const cap = Math.floor(C / n), out = []; let rest = C;
  const totFixe = arr(C * (o.taux / 100) * o.mois), intFixe = Math.floor(totFixe / n);
  for (let k = 0; k < n; k++) {
    const c = k === n - 1 ? rest : cap;
    const i = o.methode === 'fixe' ? (k === n - 1 ? totFixe - intFixe * (n - 1) : intFixe) : arr(rest * r);
    out.push({ n: k + 1, date: dateEcheance(o.premiere, o.freq, k), capital: c, interet: i, pC: 0, pI: 0, pen: 0, pP: 0, penAsOf: '', rest });
    rest -= c;
  }
  return out;
}
// Coût annuel réel (taux effectif), frais compris : information pour la structure
function coutAnnuel(net, paiements, freq, mois) {
  if (!net || !paiements.length) return 0; let lo = 0, hi = 1;
  for (let it = 0; it < 120; it++) { const r = (lo + hi) / 2; const v = paiements.reduce((s, p, i) => s + p / Math.pow(1 + r, i + 1), 0); if (v > net) lo = r; else hi = r; }
  return (lo + hi) / 2 * parAn(freq, mois) * 100;
}
// Simulation d'un prêt sur compte avant octroi : le produit donne le remboursement ; frais de dossier et garantie sont choisis pour ce client
function simulerPret(o) {
  const prod = produit(o.produitId); if (!prod) return null;
  const montant = num(o.montant), tr = trancheDe(prod, montant), mois = Math.max(1, num(o.mois) || (tr ? tr.dmin : 1));
  const taux = o.taux != null && o.taux !== '' ? parseFloat(String(o.taux).replace(',', '.')) || 0 : tr ? tr.taux : 0;
  const premiere = o.premiere || premiereDate(today(), prod.frequence, mois);
  const ech = montant > 0 ? genEcheances({ montant, methode: prod.methode, taux, mois, freq: prod.frequence, premiere }) : [];
  const dec = v => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const fraisType = o.fraisType || 'aucun', frais = fraisType === 'pct' ? arr(montant * dec(o.frais) / 100) : fraisType === 'fixe' ? num(o.frais) : 0;
  const gType = o.gType || 'aucune', gUnite = o.gUnite || 'pct', garantie = ['epargne', 'retenue', 'depot'].includes(gType) ? (gUnite === 'pct' ? arr(montant * dec(o.gVal) / 100) : num(o.gVal)) : 0, gPct = gUnite === 'pct' ? dec(o.gVal) : (montant ? Math.round(garantie / montant * 1000) / 10 : 0);
  const interets = ech.reduce((s, e) => s + e.interet, 0), verse = montant - frais - (gType === 'retenue' ? garantie : 0);
  return { prod, montant, mois, taux, tr, premiere, ech, frais, fraisType, gPct, gType, garantie, interets, total: montant + interets, verse,
    cout: coutAnnuel(montant - frais, ech.map(e => e.capital + e.interet), prod.frequence, mois) };
}
// Prêt sur tontine : calculé sur la mise du client (31 cases moins la part de la structure).
// ×N : il reçoit N fois ce montant ; une fois vient de sa page déjà cotisée, le reste est prêté et remboursé par ses N−1 pages suivantes.
const multiplesTontine = () => String(ep().multiples || '2,3').split(/[,; ]+/).map(x => num(x)).filter(x => x >= 2 && x <= 12);
function simulerPretTontine(o) {
  const a = adh(o.adherentId); if (!a) return null;
  const cur = cycleDe(a, today()).n, mise = miseDe(a, cur), base = netPagePleine(a, cur), x = Math.max(2, num(o.mult) || multiplesTontine()[0] || 2);
  // Dernière page pleine (le mois cotisé) : le prêt est remboursé par les pages qui suivent
  let der = -1; for (let n = cur; n >= cur - 3; n--) if (casesPage(a, n).pleines >= CASES) { der = n; break; } const debut = der >= 0 ? der + 1 : cur;
  const s = soldes(a.id), pret = base * (x - 1), dec = v => parseFloat(String(v == null ? '' : v).replace(',', '.')) || 0;
  const fraisType = o.fraisType || 'aucun', frais = fraisType === 'pct' ? arr(pret * dec(o.frais) / 100) : fraisType === 'fixe' ? num(o.frais) : 0;
  const pages = Array.from({ length: x - 1 }, (_, i) => cycleBornes(a, debut + i));
  const ech = pages.map((b, i) => ({ n: i + 1, date: b.au, page: b.cle, capital: base, interet: 0, pC: 0, pI: 0, pen: 0, pP: 0, penAsOf: '', rest: base * (x - 1 - i) }));
  return { a, mise, base, mult: x, der, pret, propre: base, total: base * x, verse: base * x - frais, frais, fraisType, pages, ech, solde: s.dispo, assez: s.dispo >= base && base > 0 };
}

// ---------- État d'un prêt ----------
const resteE = e => e.capital + e.interet - e.pC - e.pI;
const penDueE = e => Math.max(0, arr(e.pen) - e.pP);
const regles = p => p.regles || {};
// Pénalité qui court sur une échéance jusqu'à la date d (sans rien modifier)
function penCourue(p, e, d) {
  const R = regles(p); if (!(+R.penalite > 0)) return 0;
  let debut = addDays(e.date, +R.grace || 0); if (R.graceMois !== false) { const fm = addDays(ajoutMois(e.date.slice(0, 8) + '01', 1, 1), -1); if (fm > debut) debut = fm; }
  const reste = resteE(e); if (reste <= 0 || d <= debut) return 0;
  const from = e.penAsOf && e.penAsOf > debut ? e.penAsOf : debut; const j = joursEntre(from, d); if (j <= 0) return 0;
  return reste * (+R.penalite) / 100 * j / 30;
}
function accrue(p, d) { if (!regles(p).penaliteAuto) return; p.echeances.forEach(e => { const x = penCourue(p, e, d); if (x > 0) e.pen += x; if (resteE(e) > 0 && d > addDays(e.date, +regles(p).grace || 0)) e.penAsOf = d; }); }
function etatPret(p, d) {
  d = d || today(); const auto = !!regles(p).penaliteAuto;
  let capRestant = 0, intRestant = 0, pen = 0, penProposee = 0, retard = 0, enRetardDepuis = '', echus = 0, nbRetard = 0;
  p.echeances.forEach(e => {
    capRestant += e.capital - e.pC; intRestant += e.interet - e.pI;
    const c = penCourue(p, e, d); pen += penDueE(e) + (auto ? c : 0); if (!auto) penProposee += c;
    if (e.date < d && resteE(e) > 0) { retard += resteE(e); nbRetard++; if (!enRetardDepuis) enRetardDepuis = e.date; }
    if (e.date <= d) echus += resteE(e);
  });
  pen = arr(pen); penProposee = arr(penProposee);
  const prochaine = p.echeances.find(e => resteE(e) > 0 && e.date >= d) || null;
  const jours = enRetardDepuis ? joursEntre(enRetardDepuis, d) : 0;
  return { capRestant, intRestant, pen, penProposee, retard, jours, nbRetard, echus, prochaine, du: echus + pen + (prochaine && prochaine.date > d ? resteE(prochaine) : 0), totalReste: capRestant + intRestant + pen };
}
const statutPret = (p, E) => p.statut === 'solde' ? ['Soldé', 'g'] : E.retard > 0 ? ['En retard · ' + E.jours + ' j', 'r'] : ['À jour', 'g'];
const echeanceEtat = (e, d) => resteE(e) <= 0 ? (e.payeLe && e.payeLe < e.date ? ['Payé en avance (' + fdate(e.payeLe).slice(0, 5) + ')', 'b-info'] : ['Payé', 'b-ok']) : e.date < d ? ['En retard · ' + joursEntre(e.date, d) + ' j', 'b-late'] : (e.pC + e.pI > 0 ? ['Payé en partie', 'b-warn'] : ['À venir', 'b-warn']);
function renumeroter(p) { p.echeances.sort((a, b) => a.date.localeCompare(b.date) || (a.anticipe ? -1 : 1)); p.echeances.forEach((e, i) => { e.n = i + 1; }); }
function recalcDegressif(p, d) {
  if (p.methode !== 'degressif') return; const r = tauxPeriode(p.taux, p.frequence, p.mois) / 100;
  const fut = p.echeances.filter(e => e.date > d && !e.anticipe); let rem = fut.reduce((s, e) => s + e.capital - e.pC, 0);
  fut.forEach(e => { e.interet = Math.max(e.pI, arr(rem * r)); rem -= e.capital - e.pC; });
}

// ---------- Opérations sur un prêt ----------
// Répartit un versement : pénalités, puis intérêts et capital des échéances les plus anciennes
function repartir(p, montant, d, sansPen) {
  let rest = montant; const rep = { pen: 0, int: 0, cap: 0 };
  if (!sansPen) p.echeances.forEach(e => { const t = Math.min(rest, penDueE(e)); if (t > 0) { e.pP += t; rest -= t; rep.pen += t; } });
  p.echeances.forEach(e => {
    let t = Math.min(rest, e.interet - e.pI); if (t > 0) { e.pI += t; rest -= t; rep.int += t; }
    t = Math.min(rest, e.capital - e.pC); if (t > 0) { e.pC += t; rest -= t; rep.cap += t; }
    if (resteE(e) <= 0 && !e.payeLe) e.payeLe = d;
  });
  rep.reste = rest; return rep;
}
// Pénalité proposée à la date d (déjà due + ce qui court), sans rien modifier
function penaliteProposee(p, d) { return arr(p.echeances.reduce((s, e) => s + penDueE(e) + penCourue(p, e, d), 0)); }
// L'administration réduit ou annule la pénalité due : nouveau montant (0 = annulée)
function reduirePenalite(p, d, nouveau, motif) {
  accrue(p, d); const due = arr(p.echeances.reduce((x, e) => x + penDueE(e), 0)); nouveau = Math.max(0, Math.min(due, Math.round(nouveau)));
  let remise = due - nouveau; p.echeances.slice().reverse().forEach(e => { const x = Math.min(remise, penDueE(e)); if (x > 0) { e.pen -= x; remise -= x; } });
  p.remisesPen = (p.remisesPen || []).concat([{ date: d, avant: due, apres: nouveau, motif: motif || '', par: (me() || {}).id }]);
  audit('Pénalité ' + (nouveau ? 'réduite' : 'annulée') + ' · ' + p.numero + ' : ' + money(due) + ' → ' + money(nouveau) + (motif ? ' (' + motif + ')' : ''));
  return { due, nouveau };
}
// Restructure les échéances à venir après un remboursement partiel en avance
function anticipePartiel(p, X, d) {
  const fut = p.echeances.filter(e => e.date > d), capFut = fut.reduce((s, e) => s + e.capital - e.pC, 0); if (X <= 0 || !fut.length) return 0; X = Math.min(X, capFut);
  if (regles(p).partiel === 'mensualite') { let reste = X; fut.forEach((e, i) => { const part = i === fut.length - 1 ? reste : Math.min(e.capital - e.pC, Math.floor(X * (e.capital - e.pC) / capFut)); e.capital -= part; reste -= part; }); }
  else { let reste = X; fut.slice().reverse().forEach(e => { const t = Math.min(reste, e.capital - e.pC); e.capital -= t; reste -= t; }); if (p.methode === 'fixe') p.echeances = p.echeances.filter(e => !(e.date > d && e.capital <= 0 && e.pC === 0 && e.pI === 0)); }
  p.echeances = p.echeances.filter(e => !(e.date > d && e.capital <= 0 && e.interet <= e.pI && e.pC === 0));
  p.echeances.push({ n: 0, date: d, capital: X, interet: 0, pC: 0, pI: 0, pen: 0, pP: 0, penAsOf: '', anticipe: true });
  recalcDegressif(p, d); p.echeances = p.echeances.filter(e => e.capital + e.interet > 0 || e.pC + e.pI + e.pP > 0); renumeroter(p); return X;
}
// Encaisse un versement sur un prêt (mode : espèces, virement, mobile money)
function encaisserPret(p, montant, d, compteId, mode, reference, origine, penSaisie) {
  const avant = JSON.parse(JSON.stringify({ echeances: p.echeances, statut: p.statut, soldeLe: p.soldeLe || '', garantie: p.garantie }));
  accrue(p, d);
  // penPaye : argent remis exprès pour la pénalité (peut être une partie, ou rien). Sans penPaye : la pénalité passe d'abord (ancien fonctionnement).
  const avecPen = penSaisie != null && penSaisie !== '' && !isNaN(+penSaisie);
  let penPaye = avecPen ? Math.max(0, Math.round(+penSaisie)) : 0;
  if (avecPen) { const due = p.echeances.reduce((x, e) => x + penDueE(e), 0); if (penPaye > due) { montant += penPaye - due; penPaye = due; } }
  const E = etatPret(p, d);
  if (montant + penPaye > E.totalReste) return { err: 'Le client ne doit plus que ' + money(E.totalReste) + ' sur ce prêt.' };
  if (avecPen && montant + penPaye <= 0) return { err: 'Saisissez un montant.' };
  const duHorsPen = E.du - (avecPen ? E.pen : 0);
  if (regles(p).surplus === 'anticipe' && montant > duHorsPen + (avecPen ? 0 : E.pen)) anticipePartiel(p, montant - duHorsPen - (avecPen ? 0 : E.pen), d);
  let rep;
  if (avecPen) { let t = penPaye; p.echeances.forEach(e => { const x = Math.min(t, penDueE(e)); if (x > 0) { e.pP += x; t -= x; } }); rep = repartir(p, montant, d, true); rep.pen = penPaye; montant += penPaye; }
  else rep = repartir(p, montant, d);
  const r = { id: uid('rb'), pretId: p.id, adherentId: p.adherentId, date: d, montant, compteId, mode: mode || 'especes', reference: reference || '', rep, avant, origine: origine || '', userId: (me() || {}).id };
  if (avecPen) r.penPayee = penPaye;
  DB.remboursements.push(r);
  const lib = ' · ' + p.numero + ' · ' + adhName(p.adherentId) + (mode && mode !== 'especes' ? ' (' + (mode === 'virement' ? 'virement' : 'mobile money') + (reference ? ' ' + reference : '') + ')' : '');
  if (rep.cap) addOp({ compteId, sens: 'entree', montant: rep.cap, date: d, libelle: 'Remboursement capital' + lib, reference: reference || '', categorie: 'pret_capital', origine: { m: 'remb', id: r.id }, tiers: p.adherentId });
  if (rep.int) addOp({ compteId, sens: 'entree', montant: rep.int, date: d, libelle: 'Intérêts' + lib, reference: reference || '', categorie: 'pret_interet', origine: { m: 'remb', id: r.id }, tiers: p.adherentId });
  if (rep.pen) addOp({ compteId, sens: 'entree', montant: rep.pen, date: d, libelle: 'Pénalité de retard' + lib, reference: reference || '', categorie: 'pret_penalite', origine: { m: 'remb', id: r.id }, tiers: p.adherentId });
  verifierSolde(p, d, r);
  return { r };
}
function verifierSolde(p, d, r) {
  if (p.echeances.every(e => resteE(e) <= 0) && p.echeances.every(e => penDueE(e) <= 0)) {
    p.statut = 'solde'; p.soldeLe = d;
    if (p.garantie && p.garantie.statut === 'bloquee' && regles(p).rendreAuto) rendreGarantie(p, d, r);
    audit('Prêt soldé : ' + p.numero + ' · ' + adhName(p.adherentId));
  }
}
// La garantie revient dans le disponible du client
function rendreGarantie(p, d, r) {
  const g = p.garantie; if (!g || g.statut !== 'bloquee') return;
  const reste = g.montant - (g.utilise || 0);
  if ((g.type === 'retenue' || g.type === 'depot') && reste > 0 && g.compte === 'epargne') epMouvement(adh(p.adherentId), 'depot', reste, { date: d, motif: 'retenue', libelle: 'Garantie du prêt ' + p.numero + ' rendue', pretId: p.id });
  else if ((g.type === 'retenue' || g.type === 'depot') && reste > 0) DB.cotisations.push({ id: uid('c'), adherentId: p.adherentId, montant: reste, paye: 0, date: d, jour: d, compteId: null, tontineId: null, collecteurId: null, userId: (me() || {}).id, reprise: true, garantie: p.id, rembId: r ? r.id : '' });
  g.statut = ['caution', 'materielle'].includes(g.type) ? 'levee' : 'rendue'; g.rendueLe = d;
}
// Le client ne finit pas : la garantie solde ce qu'il doit (son compte peut tomber à zéro)
function utiliserGarantie(p, d, compteId) {
  const g = p.garantie; if (!g || g.statut !== 'bloquee' || !['epargne', 'retenue', 'depot'].includes(g.type)) return { err: 'Pas de garantie en argent à utiliser sur ce prêt.' };
  accrue(p, d); const E = etatPret(p, d), m = Math.min(g.montant - (g.utilise || 0), E.totalReste); if (m <= 0) return { err: 'Rien à solder.' };
  if (g.type === 'epargne' && g.compte === 'epargne') { epMouvement(adh(p.adherentId), 'retrait', m, { date: d, compteId, motif: 'garantie', libelle: 'Garantie du prêt ' + p.numero, pretId: p.id }); }
  else if (g.type === 'epargne') {
    const pay = { id: uid('p'), adherentId: p.adherentId, date: d, total: m, interet: 0, net: m, mode: 'garantie', motif: 'Garantie du prêt ' + p.numero, compteId, lignes: [], pretId: p.id, userId: me().id };
    DB.paiements.push(pay); addOp({ compteId, sens: 'sortie', montant: m, date: d, libelle: 'Garantie prise sur l’épargne · ' + p.numero + ' · ' + adhName(p.adherentId), categorie: 'remboursement', origine: { m: 'paiement', id: pay.id }, tiers: p.adherentId });
  } else addOp({ compteId, sens: 'sortie', montant: m, date: d, libelle: 'Garantie utilisée · ' + p.numero + ' · ' + adhName(p.adherentId), categorie: 'garantie', origine: { m: 'garantie', id: p.id }, tiers: p.adherentId });
  g.utilise = (g.utilise || 0) + m; g.statut = 'utilisee'; g.utiliseeLe = d;
  const res = encaisserPret(p, m, d, compteId, 'garantie', '', 'garantie');
  if (g.montant - g.utilise > 0 && p.statut === 'solde') { g.statut = 'bloquee'; rendreGarantie(p, d); g.statut = 'utilisee'; }
  return res;
}
// Décompte pour tout solder à une date (sans rien modifier)
function decompte(p, d) {
  const q = JSON.parse(JSON.stringify(p)); accrue(q, d);
  const R = regles(q), r = tauxPeriode(q.taux, q.frequence, q.mois) / 100;
  const echus = q.echeances.filter(e => e.date <= d), fut = q.echeances.filter(e => e.date > d);
  const capFut = fut.reduce((s, e) => s + e.capital - e.pC, 0), echu = echus.reduce((s, e) => s + resteE(e), 0), pen = arr(q.echeances.reduce((s, e) => s + penDueE(e), 0));
  let courus = 0;
  if (q.methode === 'degressif') { const der = echus.length ? echus[echus.length - 1].date : q.date, nxt = fut.length ? fut[0].date : d; const L = Math.max(1, joursEntre(der, nxt)); courus = arr(capFut * r * Math.min(1, Math.max(0, joursEntre(der, d)) / L)); courus = Math.max(courus, fut.length ? 0 : 0); }
  else courus = R.anticipeFixe === 'tous' ? fut.reduce((s, e) => s + e.interet - e.pI, 0) : 0;
  const indem = arr(capFut * (+R.indemnite || 0) / 100);
  return { capFut, echu, pen, courus, indem, total: capFut + echu + pen + courus + indem };
}
function anticipeTotal(p, d, compteId, mode, reference) {
  accrue(p, d); const D = decompte(p, d);
  const fut = p.echeances.filter(e => e.date > d);
  p.echeances = p.echeances.filter(e => e.date <= d).concat(fut.filter(e => e.pC + e.pI > 0).map(e => Object.assign(e, { capital: e.pC, interet: e.pI })));
  if (D.capFut + D.courus + D.indem > 0) p.echeances.push({ n: 0, date: d, capital: D.capFut, interet: D.courus + D.indem, pC: 0, pI: 0, pen: 0, pP: 0, penAsOf: d, anticipe: true, solde: true });
  renumeroter(p);
  return encaisserPret(p, D.total, d, compteId, mode, reference, 'anticipe');
}
function reechelonner(p, d, mois, premiere) {
  accrue(p, d);
  const R = p.echeances.reduce((s, e) => s + e.capital - e.pC, 0), Iu = p.echeances.filter(e => e.date <= d).reduce((s, e) => s + e.interet - e.pI, 0), Pu = arr(p.echeances.reduce((s, e) => s + penDueE(e), 0));
  p.historique = (p.historique || []).concat([{ date: d, echeances: JSON.parse(JSON.stringify(p.echeances)), par: me().id }]);
  const garde = p.echeances.filter(e => e.pC + e.pI + e.pP > 0).map(e => Object.assign(e, { capital: e.pC, interet: e.pI, pen: e.pP }));
  const neuves = genEcheances({ montant: R, methode: p.methode, taux: p.taux, mois, freq: p.frequence, premiere });
  if (neuves.length) { neuves[0].interet += Iu; neuves[0].pen = Pu; neuves[0].pP = 0; }
  p.echeances = garde.concat(neuves); p.mois = mois; p.statut = 'en_cours'; renumeroter(p);
}
function annulerRemb(r) {
  const p = pret(r.pretId); Object.assign(p, JSON.parse(JSON.stringify(r.avant)));
  removeOpsOf('remb', r.id); DB.cotisations = DB.cotisations.filter(c => !(c.garantie === p.id && c.rembId === r.id));
  if (r.origine === 'garantie') { DB.paiements = DB.paiements.filter(x => !(x.pretId === p.id && x.mode === 'garantie' && x.date === r.date)); DB.ops = DB.ops.filter(o => !(o.origine && ((o.origine.m === 'garantie' && o.origine.id === p.id) || (o.origine.m === 'paiement' && o.libelle.indexOf(p.numero) >= 0 && o.date === r.date && o.libelle.indexOf('Garantie') === 0)))); }
  DB.remboursements = DB.remboursements.filter(x => x.id !== r.id);
}

// ---------- Rappels (J-1, J+1, J+7) ----------
function texteRappel(cle, p, e, d) {
  const a = adh(p.adherentId) || {}, col = p.collecteurId ? DB.users.find(u => u.id === p.collecteurId) : null, E = etatPret(p, d || today());
  const T = (prSet().textes || PR0.textes)[cle] || PR0.textes[cle];
  const v = { civilite: a.civilite || '', nom: a.nom || '', prenom: a.prenom || '', structure: DB.settings.nom, montant: money(resteE(e) || (e.capital + e.interet)), date: fdate(e.date), penalite: money(E.pen), telephone: (DB.settings.contacts || '').replace(/^[^+0-9]*/, ''),
    collecteurPhrase: col ? 'Votre collecteur ' + col.prenom + ' passera comme d’habitude. ' : '', collecteurOuAgence: col ? col.prenom : 'votre collecteur' };
  return T.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
}
// Rappels du jour pour un prêt : [clé, échéance]
function rappelsDus(p, d) {
  if (p.statut === 'solde' || !regles(p).rappels || p.rappelsOff) return [];
  const out = []; p.echeances.forEach(e => { if (resteE(e) <= 0) return; const j = joursEntre(e.date, d);
    if (j === -1) out.push(['j1', e]); else if (j >= 1 && j < 7) out.push(['jp1', e]); else if (j >= 7) out.push(['jp7', e]); });
  return out.filter(([k, e]) => !(p.envois || {})[k + '-' + e.date]);
}
async function envoyerRappelsPrets() {
  if (!window.solidorWA || envoyerRappelsPrets.enCours || !moduleOn('prets')) return; envoyerRappelsPrets.enCours = true;
  try { for (const p of (DB.prets || [])) { for (const [k, e] of rappelsDus(p, today())) { const a = adh(p.adherentId); if (!a || (a.canal || 'whatsapp') === 'aucun') continue;
    const r = await MSG.versMembre(a, 'Rappel d’échéance · ' + DB.settings.nom, texteRappel(k, p, e)); if (r.ok) { p.envois = p.envois || {}; p.envois[k + '-' + e.date] = today(); } } } save(); } catch (e) {}
  envoyerRappelsPrets.enCours = false;
}
// Prêts sur tontine : ce que le client cotise sur les pages engagées rembourse le prêt (argent déjà dans la caisse)
function pretsTontineTick() {
  const u = typeof me === 'function' ? me() : null; if (!DB || !DB.prets || (u && (u.modele === 'collecteur' || seulementSiens(u)))) return 0;
  let n = 0; DB.prets.filter(p => p.type === 'tontine' && p.statut !== 'solde').forEach(p => {
    const a = adh(p.adherentId); if (!a) return;
    const net = (p.pages || []).reduce((s, k) => { const b = pageDe(a, k), cot = cotisCycle(a, b).filter(cotEncaissee).reduce((x, c) => x + c.montant, 0); return s + Math.max(0, cot - commissionDe(a, b.n, cot)); }, 0);
    const E = etatPret(p), m = Math.min(net - (p.appliqueTontine || 0), E.totalReste); if (m <= 0) return;
    const cpt = caissePrincipale(), d = today(), pay = { id: uid('p'), adherentId: a.id, date: d, total: m, interet: 0, net: m, mode: 'pret', motif: 'Prêt ' + p.numero, compteId: cpt, lignes: [], pretId: p.id, userId: (u || {}).id };
    DB.paiements.push(pay); p.appliqueTontine = (p.appliqueTontine || 0) + m;
    addOp({ compteId: cpt, sens: 'sortie', montant: m, date: d, libelle: 'Remboursement du prêt ' + p.numero + ' par le carnet · ' + a.prenom + ' ' + a.nom, categorie: 'remboursement', origine: { m: 'paiement', id: pay.id }, tiers: a.id });
    encaisserPret(p, m, d, cpt, 'tontine', '', 'tontine'); n++;
  });
  return n;
}
function pretsTick() { if (!DB.prets) return; const d = today(); DB.prets.forEach(p => { if (p.statut !== 'solde') accrue(p, d); }); envoyerRappelsPrets(); }
// Prêts qui peuvent être soldés avec la garantie (pour le directeur)
const pretsAGarantir = () => (DB.prets || []).filter(p => p.statut !== 'solde' && p.garantie && p.garantie.statut === 'bloquee' && regles(p).solderGarantie && ['epargne', 'retenue', 'depot'].includes(p.garantie.type) && etatPret(p).jours >= (+regles(p).delaiGarantie || 30));

// ================= Écrans =================
function pretsView() {
  if (S.pretId && pret(S.pretId)) return pretFiche(pret(S.pretId));
  const t = curTab('prets', 'liste'), d = today(), L = DB.prets.filter(p => !seulementSiens(me()) || p.collecteurId === me().id);
  const E = L.map(p => [p, etatPret(p, d)]), enCours = E.filter(([p]) => p.statut !== 'solde');
  const retards = enCours.filter(([, e]) => e.retard > 0), par30 = enCours.filter(([, e]) => e.jours > 30).reduce((s, [, e]) => s + e.capRestant, 0), cap = enCours.reduce((s, [, e]) => s + e.capRestant, 0);
  const H = head('Prêts', '') + tabs('prets', [['liste', '📋 Tous les prêts']].concat(can('prets', 'ajouter') ? [['nouveau', '➕ Nouveau prêt']] : [], [['retard', '⏰ En retard (' + retards.length + ')']])) +
    kpis([[money(cap), 'encours (capital dehors) · ' + enCours.length + ' prêt(s)', 'g'], [money(enCours.reduce((s, [, e]) => s + e.intRestant, 0)), 'intérêts attendus'], [money(retards.reduce((s, [, e]) => s + e.retard + e.pen, 0)), retards.length + ' prêt(s) en retard', retards.length ? 'r' : ''], [(cap ? Math.round(par30 / cap * 1000) / 10 : 0) + ' %', 'portefeuille à risque à 30 jours']]);
  if (t === 'nouveau' && can('prets', 'ajouter')) return H + pretNouveau();
  const f = S.f; let list = t === 'retard' ? retards : E;
  if (t !== 'retard') { if (f.pst === 'cours') list = list.filter(([p]) => p.statut !== 'solde'); else if (f.pst === 'solde') list = list.filter(([p]) => p.statut === 'solde'); else if (f.pst === 'retard') list = list.filter(([, e]) => e.retard > 0); }
  if (f.pcol) list = list.filter(([p]) => p.collecteurId === f.pcol); if (f.pprod) list = list.filter(([p]) => p.produitId === f.pprod);
  if (t === 'retard') list = list.slice().sort((a, b) => b[1].jours - a[1].jours);
  const filtres = t === 'retard' ? '' : '<form class="row noprint" data-form="p-filtre">' + field('État', 'pst', '<select id="pst" name="pst" data-change="p-filtre">' + opt('', 'Tous', f.pst || '') + opt('cours', 'En cours', f.pst || '') + opt('retard', 'En retard', f.pst || '') + opt('solde', 'Soldés', f.pst || '') + '</select>') +
    (seulementSiens(me()) ? '' : field('Collecteur', 'pcol', '<select id="pcol" name="pcol" data-change="p-filtre">' + opt('', 'Tous', f.pcol || '') + agentsTerrain().map(u => opt(u.id, u.prenom + ' ' + u.nom, f.pcol || '')).join('') + '</select>')) +
    field('Produit', 'pprod', '<select id="pprod" name="pprod" data-change="p-filtre">' + opt('', 'Tous', f.pprod || '') + produits().map(x => opt(x.id, x.nom, f.pprod || '')).join('') + '</select>') + '<span style="flex:1"></span>' + expBtns('prets', 'prets') + btn('print', 'Imprimer', 'ghost') + '</form>';
  const rows = list.map(([p, e]) => { const st = statutPret(p, e); return '<tr><td><b>' + esc(p.numero) + '</b><div class="small muted">' + (p.type === 'tontine' ? 'Sur tontine ×' + p.mult : esc((produit(p.produitId) || {}).nom || '') + ' · ' + METHODES[p.methode]) + '</div></td><td>' + esc(adhName(p.adherentId)) + '<div class="small muted">' + esc(p.collecteurId ? userName(p.collecteurId) : 'Au guichet') + '</div></td><td>' + money(p.montant) + '<div class="small muted">le ' + fdate(p.date) + '</div></td><td><b>' + money(e.capRestant) + '</b></td><td>' + (e.retard ? '<span class="neg">' + money(e.retard + e.pen) + '</span>' : '—') + '</td><td>' + (e.prochaine ? fdate(e.prochaine.date) + '<div class="small muted">' + money(resteE(e.prochaine)) + '</div>' : '—') + '</td><td>' + tag(st[0], st[1]) + '</td><td class="noprint">' + btn('p-ouvrir', 'Ouvrir', 'ghost small', ' data-id="' + p.id + '"') + '</td></tr>'; }).join('');
  return H + filtres + '<div class="tablebox"><table><thead><tr><th>Prêt</th><th>Client</th><th>Accordé</th><th>Doit encore (capital)</th><th>En retard</th><th>Prochaine échéance</th><th>État</th><th class="noprint"></th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="muted">' + (produits().length ? 'Aucun prêt.' : 'Créez d’abord un produit de prêt dans Paramètres › Produits de prêt.') + '</td></tr>') + '</tbody></table></div>';
}
function pretNouveau() {
  const prods = produits().filter(x => x.actif);
  const N = S.np = Object.assign({ type: 'compte', produitId: prods[0] ? prods[0].id : '', adherentId: '', montant: '', mois: '', taux: '', premiere: '', compteId: caissePrincipale(), collecteurId: '', fraisType: 'aucun', frais: '', gType: 'aucune', gUnite: 'pct', gVal: '', mult: '' }, S.np || {});
  const a = N.adherentId ? adh(N.adherentId) : null;
  const ch = (k, l, v, x, cls) => field(l, 'np' + k, '<input id="np' + k + '" name="' + k + '" value="' + esc(v) + '" data-input="np" data-k="' + k + '" ' + (x || '') + '>', cls);
  const sel = (k, l, options, cls) => field(l, 'np' + k, '<select id="np' + k + '" data-change="np" data-k="' + k + '">' + options.map(([v, t]) => opt(v, t, N[k])).join('') + '</select>', cls);
  const pills = '<div class="pills noprint">' + [['compte', '🏦 Prêt sur compte'], ['tontine', '📒 Prêt sur tontine']].map(([k, l]) => '<button type="button" class="' + (N.type === k ? 'on' : '') + '" data-act="np-type" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
  const client = field('Client', 'npa', '<input id="npa" list="npal" data-change="np-adh" value="' + esc(a ? a.nom + ' ' + a.prenom + ' · ' + a.matricule : '') + '" placeholder="🔍 Taper un nom ou un matricule…" autocomplete="off"><datalist id="npal">' + DB.adherents.map(x => '<option value="' + esc(x.nom + ' ' + x.prenom + ' · ' + x.matricule) + '">').join('') + '</datalist>');
  const frais = '<div class="row">' + sel('fraisType', 'Frais de dossier', [['aucun', 'Aucun'], ['pct', '% du prêt'], ['fixe', 'Montant fixe']]) + (N.fraisType !== 'aucun' ? ch('frais', N.fraisType === 'pct' ? 'Pourcentage' : 'Montant', N.frais, 'inputmode="decimal" placeholder="' + (N.fraisType === 'pct' ? '1' : '2 000') + '"') : '') + '</div>';
  const caisse = field('Versé depuis', 'npc', '<select id="npc" data-change="np" data-k="compteId">' + compteOptions(N.compteId, caisseBureau) + '</select>', 'grow') + field('Collecteur qui suit', 'npcol', '<select id="npcol" data-change="np" data-k="collecteurId">' + opt('', 'Au guichet', N.collecteurId) + agentsTerrain().map(u => opt(u.id, u.prenom + ' ' + u.nom, N.collecteurId)).join('') + '</select>', 'grow');
  if (N.type === 'tontine') {
    const sim = a ? simulerPretTontine(N) : null, mults = multiplesTontine();
    const gauche = '<div class="card stack"><h2 style="margin:0">Prêt sur tontine</h2>' + client + (a ? sel('mult', 'Multiple', mults.map(x => [x, '×' + x + ' : remboursé en ' + (x - 1) + ' mois'])) : '') + frais + '<div class="row">' + caisse + '</div></div>';
    let droite = '<div class="card stack"><h2 style="margin:0">Calcul</h2>';
    if (!sim) droite += '<div class="muted">Choisissez le client : le montant se calcule sur sa mise.</div>';
    else if (!sim.base) droite += '<div class="err">Ce client n’a pas de mise sur son carnet.</div>';
    else droite += '<div class="sum"><span>Mise par jour</span><b>' + money(sim.mise) + '</b><span>Une page du carnet pour le client</span><b>' + money(sim.base) + '</b><span>Pris sur son compte tontine (sa page cotisée)</span><b>' + money(sim.propre) + '</b><span>Prêté (×' + (sim.mult - 1) + ')</span><b>' + money(sim.pret) + '</b>' + (sim.frais ? '<span>Frais de dossier</span><b class="neg">− ' + money(sim.frais) + '</b>' : '') + '<span class="hl"><b>Remis au client (×' + sim.mult + ')</b></span><b class="hl">' + money(sim.verse) + '</b></div>' +
      (sim.assez ? '<div class="ok small">✔ Son compte tontine a ' + money(sim.solde) + ' disponibles.</div>' : '<div class="err small">Son compte tontine n’a que ' + money(sim.solde) + ' disponibles : il faut au moins une page pleine (' + money(sim.base) + ').</div>') +
      '<h3>Remboursement par le carnet</h3><div class="tablebox"><table class="tb"><thead><tr><th>Page</th><th class="r">À rembourser</th></tr></thead><tbody>' + sim.pages.map(b => '<tr><td>Page de ' + nomPage(b.cle) + '</td><td class="r">' + money(sim.base) + '</td></tr>').join('') + '</tbody></table></div><div class="small muted">Le client continue de cotiser chaque jour : ces pages remboursent le prêt au fur et à mesure. Il ne peut pas les retirer tant que le prêt n’est pas soldé.</div>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn" type="submit"' + (sim.assez ? '' : ' disabled') + '>Accorder et remettre ' + money(sim.verse) + '</button></div>';
    return pills + '<form class="grid2" data-form="np-save">' + gauche + droite + '</div></form>';
  }
  if (!prods.length) return pills + '<div class="card">Aucun produit de prêt actif. ' + (can('parametres', 'modifier') ? btn('nav', 'Créer un produit', '', ' data-page="parametres" data-tab="prets"') : 'Demandez au directeur d’en créer un.') + '</div>';
  if (!produit(N.produitId) || !produit(N.produitId).actif) N.produitId = prods[0].id;
  const prod = produit(N.produitId), sim = simulerPret(N), tr = sim ? sim.tr : null, dir = estDirecteur(), tauxLibre = prod.tauxModifiable && dir, E = a && epOuvert(a) ? soldeEp(a.id) : null;
  const sansCompte = a && !epOuvert(a);
  let gar = '<div class="row">' + sel('gType', 'Garantie', Object.keys(GAR_TYPES).map(k => [k, GAR_TYPES[k]]), 'grow') + (['epargne', 'retenue', 'depot'].includes(N.gType) ? ch('gVal', N.gUnite === 'pct' ? 'Pourcentage du prêt' : 'Montant', N.gVal, 'inputmode="decimal" placeholder="' + (N.gUnite === 'pct' ? '20' : '50 000') + '"') + sel('gUnite', 'en', [['pct', '%'], ['fixe', 'F']]) : '') + '</div>';
  if (sim && sim.garantie && sim.gType === 'epargne' && E) gar += '<div class="sum"><span>Compte épargne disponible</span><b>' + money(E.dispo) + '</b><span>Bloqué pour ce prêt</span><b class="neg">− ' + money(sim.garantie) + '</b></div>' + (E.dispo >= sim.garantie ? '<div class="ok small">✔ L’épargne suffit pour la garantie.</div>' : '<div class="err small">Le compte épargne ne suffit pas pour la garantie.</div>');
  else if (sim && sim.garantie && sim.gType === 'retenue') gar += '<div class="small muted">Retenue sur le montant versé, placée bloquée sur son compte épargne et rendue à la fin.</div>';
  else if (sim && sim.garantie && sim.gType === 'depot') gar += '<div class="small muted">Le client dépose cette somme à part. Elle revient sur son compte épargne à la fin du prêt.</div>';
  else if (['caution', 'materielle'].includes(N.gType)) gar += field('Description (garant ou bien)', 'npgd', '<input id="npgd" name="gDesc" value="' + esc(N.gDesc || '') + '" data-input="np" data-k="gDesc">');
  const lim = tr ? '<div class="small muted">Tranche ' + money(tr.min) + ' à ' + money(tr.max) + ' · durée ' + tr.dmin + ' à ' + tr.dmax + ' mois · taux ' + String(tr.taux).replace('.', ',') + ' % par mois</div>' : (sim && sim.montant ? '<div class="err small">Ce montant n’entre dans aucune tranche du produit.</div>' : '');
  const echR = sim && sim.ech.length ? sim.ech.map(e => '<tr><td>' + e.n + '</td><td>' + fdate(e.date) + '</td><td class="r">' + nf(e.rest) + '</td><td class="r">' + nf(e.interet) + '</td><td class="r">' + nf(e.capital) + '</td><td class="r"><b>' + nf(e.capital + e.interet) + '</b></td></tr>').join('') : '';
  return pills + '<form class="grid2" data-form="np-save"><div class="card stack"><h2 style="margin:0">Prêt sur compte</h2>' + client +
    (sansCompte ? '<div class="note">Pour un prêt sur compte, ' + esc(a.prenom) + ' doit avoir un compte épargne. ' + (can('cotisations', 'ajouter') ? btn('ep-ouvrir', '🏦 Ouvrir son compte épargne', 'small', ' data-id="' + a.id + '"') : '') + ' Sinon, faites-lui un prêt sur tontine.</div>' : '') +
    field('Produit', 'npp', '<select id="npp" data-change="np" data-k="produitId">' + prods.map(x => opt(x.id, x.nom + ' (' + METHODES[x.methode].toLowerCase() + ')', N.produitId)).join('') + '</select>') +
    '<div class="row">' + ch('montant', 'Montant', N.montant, 'inputmode="numeric" placeholder="200 000"') + ch('mois', 'Durée (mois)', N.mois, 'inputmode="numeric" placeholder="' + (tr ? tr.dmin + ' à ' + tr.dmax : '') + '"') + ch('taux', 'Taux par mois (%)', N.taux, 'inputmode="decimal" placeholder="' + (tr ? String(tr.taux).replace('.', ',') : '') + '"' + (tauxLibre ? '' : ' disabled')) + '</div>' + lim +
    (prod.frequence !== 'mois' ? '<div class="small muted">Remboursement : ' + FREQS[prod.frequence].toLowerCase() + '.</div>' : '') + frais + gar +
    '<div class="row">' + field('Première échéance', 'npd', '<input id="npd" type="date" value="' + (sim ? sim.premiere : '') + '" data-change="np" data-k="premiere">') + caisse + '</div></div>' +
    '<div class="card stack"><h2 style="margin:0">Ce que le client reçoit et rembourse</h2>' + (sim && sim.montant ? '<div class="sum"><span>Montant accordé</span><b>' + money(sim.montant) + '</b>' + (sim.frais ? '<span>Frais de dossier' + (sim.fraisType === 'pct' ? ' (' + String(N.frais).replace('.', ',') + ' %)' : '') + '</span><b class="neg">− ' + money(sim.frais) + '</b>' : '') + (sim.gType === 'retenue' && sim.garantie ? '<span>Garantie retenue</span><b class="neg">− ' + money(sim.garantie) + '</b>' : '') +
    '<span class="hl"><b>Montant versé au client</b></span><b class="hl">' + money(sim.verse) + '</b><span>Intérêts (' + METHODES[prod.methode].toLowerCase() + ')</span><b>' + money(sim.interets) + '</b><span>Total à rembourser</span><b>' + money(sim.total) + '</b>' + '' + '</div>' +
    '<h3>Échéancier</h3><div class="tablebox"><table class="tb"><thead><tr><th>N°</th><th>Date</th><th class="r">Doit encore</th><th class="r">Intérêt</th><th class="r">Capital</th><th class="r">À payer</th></tr></thead><tbody>' + echR + '</tbody><tfoot><tr><th colspan="3">Total (' + esc(DB.settings.devise || 'FCFA') + ')</th><th class="r">' + nf(sim.interets) + '</th><th class="r">' + nf(sim.montant) + '</th><th class="r">' + nf(sim.total) + '</th></tr></tfoot></table></div>' +
    '<div class="row" style="justify-content:flex-end">' + btn('np-pdf', '🖨️ Imprimer l’échéancier', 'ghost') + '<button class="btn" type="submit"' + (sansCompte ? ' disabled' : '') + '>Accorder et verser ' + money(sim.verse) + '</button></div>' : '<div class="muted">Saisissez le client et le montant : l’échéancier s’affiche ici.</div>') + '</div></form>';
}
function pretFiche(p) {
  const d = today(), E = etatPret(p, d), a = adh(p.adherentId) || {}, prod = produit(p.produitId) || {}, st = statutPret(p, E), g = p.garantie || {};
  const M = can('prets', 'modifier') || can('prets', 'ajouter');
  const rows = p.echeances.map(e => { const x = echeanceEtat(e, d), pen = penDueE(e) + (regles(p).penaliteAuto ? arr(penCourue(p, e, d)) : 0);
    return '<tr><td>' + e.n + (e.anticipe ? ' <span class="small muted">anticipé</span>' : '') + '</td><td>' + fdate(e.date) + '</td><td class="r">' + nf(e.capital) + '</td><td class="r">' + nf(e.interet) + '</td><td class="r"><b>' + nf(e.capital + e.interet) + '</b>' + (pen ? '<div class="neg small">+ ' + nf(pen) + ' pénalité</div>' : '') + '</td><td class="r">' + nf(e.pC + e.pI + e.pP) + '</td><td><span class="badge ' + x[1] + '">' + x[0] + '</span></td></tr>'; }).join('');
  const RB = DB.remboursements.filter(r => r.pretId === p.id).sort((x, y) => x.date.localeCompare(y.date) || (x.id > y.id ? 1 : -1)), dernier = RB[RB.length - 1];
  const hist = RB.slice().reverse().map(r => '<tr><td>' + fdate(r.date) + '</td><td><b>' + money(r.montant) + '</b></td><td>' + (r.origine === 'garantie' ? 'Garantie' : r.origine === 'tontine' ? 'Par le carnet' : r.origine === 'anticipe' ? 'Solde anticipé' : r.mode === 'virement' ? 'Virement' : r.mode === 'mobile' ? 'Mobile money' : 'Espèces') + (r.reference ? '<div class="small muted">' + esc(r.reference) + '</div>' : '') + '</td><td class="small">capital ' + money(r.rep.cap) + ' · intérêts ' + money(r.rep.int) + (r.rep.pen ? ' · pénalité ' + money(r.rep.pen) : '') + '</td><td>' + esc(userName(r.userId)) + '</td><td class="noprint"><div class="row nowrap">' + btn('p-recu', 'Reçu', 'ghost small', ' data-id="' + r.id + '"') + (r === dernier && r.origine !== 'tontine' && can('prets', 'supprimer') ? btn('p-annuler', 'Annuler', 'ghost small', ' data-id="' + r.id + '"') : '') + '</div></td></tr>').join('');
  const D = p.statut !== 'solde' ? decompte(p, d) : null;
  const rappels = p.statut !== 'solde' ? p.echeances.filter(e => resteE(e) > 0).slice(0, 1).map(e => { const L = []; [['j1', -1, 'J-1 · la veille'], ['jp1', 1, 'J+1 · le lendemain'], ['jp7', 7, 'J+7 · une semaine après']].forEach(([k, j, lab]) => { const quand = addDays(e.date, j), env = (p.envois || {})[k + '-' + e.date];
    L.push('<div class="small muted">' + lab + ' (' + fdate(quand) + ')' + (env ? ' · envoyé le ' + fdate(env) : quand < d ? '' : ' · prévu') + '</div><div class="wa">' + esc(texteRappel(k, p, e, quand > d ? quand : d)) + '</div>' + (!env && quand <= d && a.telephone && k === (joursEntre(e.date, d) >= 7 ? 'jp7' : joursEntre(e.date, d) >= 1 ? 'jp1' : 'j1') ? '<a class="btn ghost small" target="_blank" rel="noopener" href="' + esc(waLink(a.telephone, texteRappel(k, p, e, d))) + '" data-act="p-envoi" data-id="' + p.id + '" data-k="' + k + '-' + e.date + '">Envoyer par WhatsApp</a>' : '')); }); return L.join(''); }).join('') : '';
  const garTxt = !g.type || g.type === 'aucune' ? 'Aucune' : ['caution', 'materielle'].includes(g.type) ? GAR_TYPES[g.type] + (g.desc ? ' : ' + esc(g.desc) : '') + ' · ' + (g.statut === 'levee' ? 'levée' : 'en cours') : money(g.montant) + ' · ' + GAR_TYPES[g.type].toLowerCase() + ' · ' + (g.statut === 'bloquee' ? 'bloquée' : g.statut === 'rendue' ? 'rendue le ' + fdate(g.rendueLe) : g.statut === 'utilisee' ? 'utilisée (' + money(g.utilise) + ')' : g.statut);
  return head('Prêt ' + esc(p.numero) + ' · ' + esc(a.nom + ' ' + a.prenom), btn('p-retour', '← Tous les prêts', 'ghost') + btn('adh-fiche', '🪪 Fiche du client', 'ghost', ' data-id="' + p.adherentId + '"'), (p.type === 'tontine' ? 'Prêt sur tontine ×' + p.mult + ' · ' + money(p.montant) + ' prêtés · remboursé par les pages de ' + (p.pages || []).map(nomPage).join(', ') + ' · accordé le ' + fdate(p.date) : ((produit(p.produitId) || {}).nom || '') + ' · ' + money(p.montant) + ' sur ' + p.mois + ' mois · ' + METHODES[p.methode].toLowerCase() + ' ' + String(p.taux).replace('.', ',') + ' % · accordé le ' + fdate(p.date)), '🤝') +
    kpis([[money(E.capRestant), 'doit encore (capital) sur ' + money(p.montant)], [E.retard ? money(E.retard) : tag(st[0], st[1]), E.retard ? 'en retard depuis ' + E.jours + ' jour(s)' : (E.prochaine ? 'prochaine échéance le ' + fdate(E.prochaine.date) : 'aucune échéance'), E.retard ? 'r' : ''], [money(E.pen), 'pénalité à ce jour' + (regles(p).penaliteAuto ? '' : ' (validée)') + (E.penProposee ? ' · proposée : ' + money(E.penProposee) : ''), E.pen ? 'r' : ''], [g.montant && ['epargne', 'retenue', 'depot'].includes(g.type) ? money(g.montant - (g.utilise || 0)) : '—', 'garantie : ' + garTxt]]) +
    '<div class="grid2"><div class="card stack"><div class="row between"><h2 style="margin:0">Échéancier</h2><div class="row">' + btn('p-pdf', '🖨️ Échéancier', 'ghost small', ' data-id="' + p.id + '"') + btn('p-feuillet', '📒 Feuillet carnet', 'ghost small', ' data-id="' + p.id + '"') + '</div></div><div class="tablebox"><table class="tb"><thead><tr><th>N°</th><th>Date</th><th class="r">Capital</th><th class="r">Intérêt</th><th class="r">À payer</th><th class="r">Payé</th><th>État</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    (p.statut !== 'solde' && M ? '<div class="row">' + btn('p-encaisser', '💰 Encaisser', '', ' data-id="' + p.id + '"') + (estDirecteur() && penaliteProposee(p, today()) > 0 ? btn('p-penreduire', '✂️ Réduire ou annuler la pénalité (' + money(penaliteProposee(p, today())) + ')', 'ghost', ' data-id="' + p.id + '"') : '') + btn('p-anticipe', '⏩ Remboursement anticipé', 'ghost', ' data-id="' + p.id + '"') + (estDirecteur() && p.type !== 'tontine' ? btn('p-reech', '📅 Rééchelonner', 'ghost', ' data-id="' + p.id + '"') : '') + (E.penProposee && !regles(p).penaliteAuto ? btn('p-penok', '⚖️ Appliquer la pénalité (' + money(E.penProposee) + ')', 'ghost', ' data-id="' + p.id + '"') : '') + (estDirecteur() && E.retard > 0 && g.statut === 'bloquee' && ['epargne', 'retenue', 'depot'].includes(g.type) ? btn('p-garantie', '🔒 Solder avec la garantie', 'danger', ' data-id="' + p.id + '"') : '') + '</div>' : '') +
    (D ? '<div class="note"><b>Décompte pour tout solder aujourd’hui :</b> ' + [D.capFut ? money(D.capFut) + ' de capital à venir' : '', D.echu ? money(D.echu) + ' déjà échu' : '', D.courus ? money(D.courus) + ' d’intérêts ' + (p.methode === 'fixe' ? 'restants' : 'courus') : '', D.pen ? money(D.pen) + ' de pénalité' : '', D.indem ? money(D.indem) + ' d’indemnité' : ''].filter(Boolean).join(' + ') + ' = <b>' + money(D.total) + '</b>.' + (p.methode === 'degressif' ? ' Les intérêts des mois suivants ne sont pas dus.' : '') + '</div>' : '<div class="ok">✔ Prêt soldé le ' + fdate(p.soldeLe) + '.' + (g.statut === 'rendue' ? ' Garantie rendue au client.' : '') + ' ' + btn('p-attestation', '🖨️ Attestation de clôture', 'ghost small', ' data-id="' + p.id + '"') + '</div>') + '</div>' +
    '<div class="card stack"><h2 style="margin:0">Rappels</h2>' + (p.statut === 'solde' ? '<div class="muted">Prêt soldé : plus de rappels.</div>' : (regles(p).rappels ? rappels || '<div class="muted">Aucune échéance à rappeler.</div>' : '<div class="muted">Rappels désactivés pour ce produit.</div>') +
      (regles(p).rappels ? '<div class="modrow"><span class="mic">📲</span><div style="flex:1"><b>Rappels automatiques pour ce prêt</b><div class="small muted">Envoyés par le logiciel PC relié à WhatsApp. Désactivez si un arrangement a été trouvé avec le client.</div></div><label class="switch"><input type="checkbox" data-change="p-rappels" data-id="' + p.id + '"' + (p.rappelsOff ? '' : ' checked') + (M ? '' : ' disabled') + '><i></i></label></div>' : '')) + '</div></div>' +
    '<h2>Versements reçus</h2><div class="tablebox"><table><thead><tr><th>Date</th><th>Montant</th><th>Mode</th><th>Réparti en</th><th>Par</th><th class="noprint"></th></tr></thead><tbody>' + (hist || '<tr><td colspan="6" class="muted">Aucun versement.</td></tr>') + '</tbody></table></div>' +
    ((p.historique || []).length ? '<div class="small muted">Rééchelonné ' + p.historique.length + ' fois (dernier le ' + fdate(p.historique[p.historique.length - 1].date) + '). Les anciens échéanciers sont gardés.</div>' : '');
}
function pretModal(m) {
  const p = pret(m.id), E = p ? etatPret(p, today()) : null;
  const modes = field('Mode', 'pmmode', '<select id="pmmode" name="mode">' + opt('especes', 'Espèces', '') + opt('virement', 'Virement bancaire', '') + opt('mobile', 'Mobile money (T-Money, Flooz)', '') + '</select>') + field('Référence (virement ou transaction)', 'pmref', inp('pmref', 'reference', '', 'placeholder="N° de transaction"'), 'grow');
  const cpt = field('Caisse ou compte', 'pmc', '<select id="pmc" name="compteId">' + compteOptions(me().modele === 'collecteur' ? (DB.comptes.find(c => c.terrain && c.actif) || {}).id : 'k1') + '</select>', 'grow');
  if (m.type === 'p-encaisser') {
    const def = E.retard > 0 ? E.retard : (E.prochaine ? resteE(E.prochaine) : 0);
    return '<form class="stack" data-form="p-encaisser" data-id="' + p.id + '"><h2>Encaisser · ' + esc(p.numero) + ' · ' + esc(adhName(p.adherentId)) + '</h2><div class="sum"><span>En retard</span><b>' + money(E.retard) + '</b><span>Pénalité à ce jour</span><b>' + money(E.pen) + '</b><span>Prochaine échéance</span><b>' + (E.prochaine ? money(resteE(E.prochaine)) + ' le ' + fdate(E.prochaine.date) : '—') + '</b><span>Reste dû au total</span><b>' + money(E.totalReste) + '</b></div>' +
      '<div class="row">' + field('Remboursement du prêt (intérêts + capital)', 'pmm', inp('pmm', 'montant', def, 'inputmode="numeric"')) + field('Payé sur la pénalité (due : ' + money(penaliteProposee(p, today())) + ')', 'pmp', inp('pmp', 'penalite', '', 'inputmode="numeric" placeholder="0"')) + field('Date', 'pmd', '<input id="pmd" name="date" type="date" value="' + today() + '">') + cpt + '</div><div class="row">' + modes + '</div>' +
      '<div class="small muted">La pénalité reste due tant qu’elle n’est pas payée : le client peut en payer une partie, tout, ou rien aujourd’hui. Un retard rattrapé dans le même mois ne donne pas de pénalité. Le remboursement paie les intérêts et le capital des échéances les plus anciennes. ' + (regles(p).surplus === 'anticipe' ? 'Ce qui dépasse l’échéance réduit le capital (remboursement anticipé).' : 'Ce qui dépasse l’échéance part en avance sur les suivantes.') + '</div><div class="row"><button class="btn" type="submit">Encaisser</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'p-penreduire') {
    const due = penaliteProposee(p, today());
    return '<form class="stack" data-form="p-penreduire" data-id="' + p.id + '"><h2>Pénalité · ' + esc(p.numero) + ' · ' + esc(adhName(p.adherentId)) + '</h2><div class="sum"><span>Pénalité due aujourd’hui</span><b>' + money(due) + '</b></div>' +
      '<div class="row">' + field('Nouvelle pénalité (0 = annulée)', 'prn', inp('prn', 'nouveau', 0, 'inputmode="numeric"')) + field('Motif', 'prm', inp('prm', 'motif', '', 'placeholder="Ex. : client de bonne foi, maladie…"'), 'grow') + '</div>' +
      '<div class="small muted">Réservé à l’administration. La décision est notée dans le journal et sur le prêt.</div><div class="row"><button class="btn" type="submit">Valider</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'p-anticipe') {
    const D = decompte(p, today());
    return '<form class="stack" data-form="p-anticipe" data-id="' + p.id + '"><h2>Remboursement anticipé · ' + esc(p.numero) + '</h2>' +
      '<label class="opt on"><input type="radio" name="type" value="total" checked><span><b>Tout solder aujourd’hui : ' + money(D.total) + '</b><div class="small muted">Capital restant, ce qui est échu, ' + (p.methode === 'degressif' ? 'intérêts courus jusqu’à aujourd’hui' : (regles(p).anticipeFixe === 'tous' ? 'tous les intérêts prévus' : 'intérêts des mois écoulés seulement')) + ', pénalité' + (D.indem ? ' et indemnité' : '') + '.</div></span></label>' +
      '<label class="opt"><input type="radio" name="type" value="partiel"><span><b>Rembourser une partie en avance</b><div class="small muted">' + (regles(p).partiel === 'mensualite' ? 'Les échéances suivantes baissent.' : 'La durée raccourcit.') + ' Le retard éventuel est soldé d’abord.</div></span></label>' +
      '<div class="row">' + field('Montant (si une partie)', 'pam', inp('pam', 'montant', '', 'inputmode="numeric"')) + field('Date', 'pad', '<input id="pad" name="date" type="date" value="' + today() + '">') + cpt + '</div><div class="row">' + modes + '</div>' +
      '<div class="row"><button class="btn" type="submit">Valider</button>' + btn('p-decompte', '🖨️ Décompte écrit', 'ghost', ' data-id="' + p.id + '"') + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'p-reech') return '<form class="stack" data-form="p-reech" data-id="' + p.id + '"><h2>Rééchelonner · ' + esc(p.numero) + '</h2><div>Reste dû : <b>' + money(E.totalReste) + '</b> (capital ' + money(E.capRestant) + ', pénalité ' + money(E.pen) + '). Un nouvel échéancier est créé ; l’ancien est gardé.</div><div class="row">' + field('Nouvelle durée (mois)', 'prm', inp('prm', 'mois', 3, 'inputmode="numeric"')) + field('Première échéance', 'prd', '<input id="prd" name="premiere" type="date" value="' + premiereDate(today(), p.frequence, 1) + '">') + '</div><div class="row"><button class="btn" type="submit">Rééchelonner</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  if (m.type === 'p-garantie') { const g = p.garantie, x = Math.min(g.montant - (g.utilise || 0), E.totalReste);
    return '<form class="stack" data-form="p-garantie" data-id="' + p.id + '"><h2>Solder avec la garantie · ' + esc(p.numero) + '</h2><div>Garantie disponible : <b>' + money(g.montant - (g.utilise || 0)) + '</b> · reste dû : <b>' + money(E.totalReste) + '</b>.</div><div>' + money(x) + ' seront pris sur la garantie' + (x < E.totalReste ? ' ; il restera ' + money(E.totalReste - x) + ' à payer (vous pourrez rééchelonner).' : (g.montant - (g.utilise || 0) - x > 0 ? ' ; ' + money(g.montant - (g.utilise || 0) - x) + ' reviendront au client.' : ' ; le compte du client peut tomber à zéro.')) + '</div><div class="row">' + field('Caisse', 'pgc', '<select id="pgc" name="compteId">' + compteOptions('k1', c => !c.terrain) + '</select>', 'grow') + '</div><div class="row"><button class="btn danger" type="submit">Confirmer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>'; }
  return '';
}
// ---------- PDF : échéancier, décompte, attestation, feuillet du carnet ----------
function echeancierPdf(o) {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' }); let y = pdfHeader(doc, o.titre);
  doc.setFontSize(9.5); doc.setTextColor(40); o.infos.forEach(([k, v]) => { doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(k), 14, y); doc.setFont('helvetica', 'bold'); doc.text(pdfTxt(v), 70, y); y += 5.5; });
  doc.autoTable({ head: [['N°', 'Date', 'Capital', 'Intérêt', 'À payer', 'Payé le', 'Visa']], body: o.ech.map(e => [e.n, fdate(e.date), pdfTxt(money(e.capital)), pdfTxt(money(e.interet)), pdfTxt(money(e.capital + e.interet)), '', '']), foot: [['', 'Total', pdfTxt(money(o.ech.reduce((s, e) => s + e.capital, 0))), pdfTxt(money(o.ech.reduce((s, e) => s + e.interet, 0))), pdfTxt(money(o.ech.reduce((s, e) => s + e.capital + e.interet, 0))), '', '']], startY: y + 2, margin: { left: 14, right: 14 }, styles: { fontSize: 9 }, headStyles: { fillColor: hexRgb(DB.settings.couleur) }, footStyles: { fillColor: [235, 238, 234], textColor: 20 }, columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } });
  y = doc.lastAutoTable.finalY + 18; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(pdfTxt('Signature du client'), 14, y); doc.text(pdfTxt('Pour la structure'), 130, y);
  pdfFooter(doc); doc.save(o.nom + '.pdf');
}
function infosPret(p) { const a = adh(p.adherentId) || {}, g = p.garantie || {}; return [['Client', a.nom + ' ' + a.prenom + ' (' + a.matricule + ')'], ['Montant accordé', money(p.montant)], ['Frais de dossier', money(p.frais || 0)], ['Montant versé', money(p.verse)], ['Méthode et taux', METHODES[p.methode] + ' · ' + String(p.taux).replace('.', ',') + ' % par mois'], ['Durée', p.mois + ' mois · ' + FREQS[p.frequence].toLowerCase()], ['Garantie', g.type && g.type !== 'aucune' ? (g.montant ? money(g.montant) + ' · ' : '') + GAR_TYPES[g.type] + (g.desc ? ' : ' + g.desc : '') : 'Aucune']]; }
function lettrePdf(titre, lignes, nom) {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a5' }); let y = pdfHeader(doc, titre) + 4; doc.setFontSize(10); doc.setTextColor(30);
  lignes.forEach(l => { const t = doc.splitTextToSize(pdfTxt(l), 120); doc.setFont('helvetica', l.startsWith('=') ? 'bold' : 'normal'); doc.text(t.map(x => x.replace(/^=/, '')), 14, y); y += t.length * 5.2 + 2; });
  y += 12; doc.text(pdfTxt('Pour la structure'), 90, y); pdfFooter(doc); doc.save(nom + '.pdf');
}
// Feuillet « Prêt » à ajouter dans le carnet du client (même numéro et même QR code)
function feuilletPretPdf(p) {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a5' }), c = carnetActif(p.adherentId) || { numero: numCarnet(adh(p.adherentId)), code: numCarnet(adh(p.adherentId)), type: 'origine', rang: 0 };
  const parPage = 14; for (let i = 0; i < Math.max(1, Math.ceil(p.echeances.length / parPage)); i++) { if (i) doc.addPage(); pagePret(doc, c, p, p.echeances.slice(i * parPage, (i + 1) * parPage), i === 0); }
  doc.save('feuillet_pret_' + p.numero + '.pdf');
}
function pagePret(doc, c, p, ech, entete) {
  const x = 12, a = adh(c.adherentId || (p && p.adherentId)) || {}; fondCarnet(doc, c);
  doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(pdfTxt('PRÊT' + (p ? ' ' + p.numero : ' N° ________')), x, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(106, 116, 110); doc.text(pdfTxt(libCarnet(c) + ' · ' + (a.nom || '') + ' ' + (a.prenom || '')), 136, 16, { align: 'right' });
  let y = 24; doc.setFontSize(9); doc.setTextColor(22, 33, 28);
  if (entete) { const L = p ? [['Montant accordé', money(p.montant)], ['Accordé le', fdate(p.date)], ['Méthode', METHODES[p.methode] + ' · ' + String(p.taux).replace('.', ',') + ' % / mois'], ['Garantie bloquée', p.garantie && p.garantie.montant ? money(p.garantie.montant) : (p.garantie && p.garantie.type !== 'aucune' ? GAR_TYPES[p.garantie.type] : 'Aucune')]] : [['Montant accordé', ''], ['Accordé le', ''], ['Méthode', ''], ['Garantie bloquée', '']];
    L.forEach(([k, v]) => { doc.setTextColor(106, 116, 110); doc.text(pdfTxt(k), x, y); doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.text(pdfTxt(v), x + 40, y); doc.setFont('helvetica', 'normal'); doc.setDrawColor(185, 178, 162); doc.setLineDashPattern([0.6, 0.8], 0); doc.line(x + 40, y + 1.5, 136, y + 1.5); doc.setLineDashPattern([], 0); y += 7; }); y += 2; }
  const rows = (ech && ech.length ? ech : Array.from({ length: 14 }, () => null)).map(e => e ? [String(e.n), fdate(e.date), pdfTxt(money(e.capital + e.interet)), '', ''] : ['', '', '', '', '']);
  doc.autoTable({ head: [['N°', 'Date prévue', 'Montant', 'Payé le', 'Visa']], body: rows, startY: y, margin: { left: x, right: 12 }, theme: 'grid', styles: { fontSize: 8.5, cellPadding: 2, minCellHeight: 7.5, lineColor: [150, 160, 155] }, headStyles: { fillColor: hexRgb(DB.settings.couleur) }, columnStyles: { 0: { cellWidth: 10 }, 2: { halign: 'right' } } });
  y = Math.max(doc.lastAutoTable.finalY + 8, 178); doc.setFontSize(9); doc.text(pdfTxt('Prêt soldé le ____/____/________'), x, y); doc.text(pdfTxt('Garantie rendue le ____/____/______'), 136, y, { align: 'right' });
  doc.setDrawColor(150); doc.setLineWidth(0.3); doc.line(x, 192, 66, 192); doc.line(82, 192, 136, 192); doc.setTextColor(106, 116, 110); doc.setFontSize(8); doc.text(pdfTxt('Signature du membre'), 39, 197, { align: 'center' }); doc.text(pdfTxt('Signature de l’agent'), 109, 197, { align: 'center' });
}

// ---------- Paramètres › Produits de prêt ----------
function produitsParamsVue() {
  const P = produits(); if (!S.prodId || !produit(S.prodId)) S.prodId = P.length ? P[0].id : null;
  const x = S.prodId ? produit(S.prodId) : null;
  const liste = '<div class="card"><h2>Produits</h2>' + P.map(q => '<div class="prod' + (q.id === S.prodId ? ' on' : '') + (q.actif ? '' : ' off') + '" data-act="prod-ouvrir" data-id="' + q.id + '"><b>' + esc(q.nom) + '</b><div class="mini">' + METHODES[q.methode] + ' · ' + (q.tranches.length ? money(Math.min(...q.tranches.map(t => t.min))) + ' à ' + money(Math.max(...q.tranches.map(t => t.max))) : 'aucune tranche') + ' · ' + (q.actif ? 'actif' : 'désactivé') + '</div></div>').join('') + btn('prod-nouveau', '+ Nouveau produit', 'ghost block') + '</div>';
  if (!x) return '<div class="g12">' + liste + '<div class="card muted">Créez votre premier produit de prêt avec « + Nouveau produit ».</div></div>' + textesRappelsVue();
  const SW = (k, t, d, ic) => '<div class="modrow"><span class="mic">' + ic + '</span><div style="flex:1"><b>' + t + '</b><div class="small muted">' + d + '</div></div><label class="switch"><input type="checkbox" name="' + k + '"' + (x[k] ? ' checked' : '') + '><i></i></label></div>';
  const R = (k, v, t, d) => '<label class="opt' + (x[k] === v ? ' on' : '') + '"><input type="radio" name="' + k + '" value="' + v + '"' + (x[k] === v ? ' checked' : '') + '><span><b>' + t + '</b><div class="small muted">' + d + '</div></span></label>';
  const tr = x.tranches.map((t, i) => '<tr><td><input name="tmin_' + i + '" value="' + t.min + '" inputmode="numeric"></td><td><input name="tmax_' + i + '" value="' + t.max + '" inputmode="numeric"></td><td><input name="tdmin_' + i + '" value="' + t.dmin + '" inputmode="numeric"></td><td><input name="tdmax_' + i + '" value="' + t.dmax + '" inputmode="numeric"></td><td><input name="ttaux_' + i + '" value="' + String(t.taux).replace('.', ',') + '" inputmode="decimal"></td><td>' + btn('prod-tr-del', '✕', 'ghost small', ' data-i="' + i + '"') + '</td></tr>').join('');
  return '<div class="g12">' + liste + '<form class="stack" data-form="prod-save" data-id="' + x.id + '"><div class="card stack"><div class="row between">' + field('Nom du produit', 'prn', inp('prn', 'nom', x.nom), 'grow') + '<label class="check"><input type="checkbox" name="actif"' + (x.actif ? ' checked' : '') + '> Produit actif</label></div>' +
    '<h3>1. Méthode de calcul des intérêts</h3><div class="grid2">' + R('methode', 'fixe', 'Taux fixe', 'Intérêts sur le montant de départ, tous les mois. 200 000 F, 4 mois, 1,5 % : 53 000 F par mois, 12 000 F d’intérêts.') + R('methode', 'degressif', 'Dégressif', 'Intérêts sur ce que le client doit encore. Même prêt : de 53 000 F à 50 750 F, 7 500 F d’intérêts.') + '</div>' +
    '<h3>2. Barème par tranches</h3><div class="tablebox"><table class="tb trs"><thead><tr><th>Montant mini</th><th>Montant maxi</th><th>Durée mini (mois)</th><th>Durée maxi (mois)</th><th>Taux / mois (%)</th><th></th></tr></thead><tbody>' + tr + '</tbody></table></div>' + btn('prod-tr-add', '+ Ajouter une tranche', 'ghost small', ' style="align-self:flex-start"') +
    '<div class="small muted">Les frais de dossier et la garantie se choisissent pour chaque client, au moment du prêt.</div><div class="row">' +
    field('Remboursement', 'prq', '<select id="prq" name="frequence">' + Object.keys(FREQS).map(k => opt(k, FREQS[k], x.frequence)).join('') + '</select>') + '</div>' +
    '<label class="check"><input type="checkbox" name="tauxModifiable"' + (x.tauxModifiable ? ' checked' : '') + '> Le taux peut être modifié pour un prêt précis (directeur seulement)</label></div>' +
    '<div class="grid2"><div class="card stack"><h2 style="margin:0">3. Retards</h2><div class="row">' + field('Délai de grâce (jours)', 'prgr', inp('prgr', 'grace', x.grace, 'inputmode="numeric"')) + field('Pénalité (% par mois)', 'prpe', inp('prpe', 'penalite', String(x.penalite).replace('.', ','), 'inputmode="decimal"')) + '</div><div class="small muted">Calculée sur la somme en retard, au prorata des jours.</div>' +
    SW('graceMois', 'Pas de pénalité si le retard est rattrapé dans le même mois', 'Le client qui rembourse chaque jour peut se rattraper jusqu’à la fin du mois.', '📅') + SW('rappels', 'Rappels WhatsApp', 'J-1 (amical), J+1 (poli), J+7 (pénalité). Textes modifiables plus bas.', '📲') + '</div>' +
    '<div class="card stack"><h2 style="margin:0">4. Remboursement anticipé</h2><div class="small muted">Le client peut tout rembourser avant la fin. En dégressif, il ne paie que les intérêts jusqu’au jour du remboursement.</div><div class="row">' + field('Indemnité (% du capital remboursé en avance)', 'prin', inp('prin', 'indemnite', String(x.indemnite).replace('.', ','), 'inputmode="decimal"')) + '</div></div></div>' +
    '<div class="row" style="justify-content:flex-end">' + (DB.prets.some(p => p.produitId === x.id) ? '' : btn('prod-suppr', 'Supprimer le produit', 'ghost danger', ' data-id="' + x.id + '"')) + '<button class="btn" type="submit">Enregistrer le produit</button></div><div class="small muted">Une modification vaut pour les nouveaux prêts. Un prêt déjà accordé garde les conditions de son contrat.</div></form></div>' + textesRappelsVue();
}
function textesRappelsVue() {
  const T = prSet().textes || PR0.textes;
  return '<form class="card stack" data-form="prod-textes" style="margin-top:16px"><h2 style="margin:0">Textes des rappels WhatsApp</h2><div class="small muted">Mots remplacés automatiquement : {civilite} {nom} {prenom} {montant} {date} {penalite} {structure} {telephone} {collecteurPhrase} {collecteurOuAgence}</div>' +
    [['j1', 'J-1 · la veille (le client est en règle : ton amical)'], ['jp1', 'J+1 · le lendemain (constat poli)'], ['jp7', 'J+7 · une semaine après (pénalité)']].map(([k, l]) => field(l, 'tx' + k, '<textarea id="tx' + k + '" name="' + k + '" rows="3" style="height:auto;padding:10px">' + esc(T[k]) + '</textarea>')).join('') +
    '<div class="row"><button class="btn" type="submit">Enregistrer les textes</button>' + btn('prod-textes-def', 'Remettre les textes d’origine', 'ghost') + '</div></form>';
}

// ---------- Actions ----------
function pretRecu(r) { const p = pret(r.pretId), a = adh(p.adherentId), E = etatPret(p); return { adhId: a.id, numero: r.id.slice(-6).toUpperCase(), date: r.date, titre: 'Remboursement du prêt ' + p.numero, membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: r.montant, detail: 'Capital ' + money(r.rep.cap) + ' · intérêts ' + money(r.rep.int) + (r.rep.pen ? ' · pénalité ' + money(r.rep.pen) : '') + (r.mode !== 'especes' && r.mode !== 'garantie' ? ' · ' + (r.mode === 'virement' ? 'virement' : 'mobile money') + (r.reference ? ' ' + r.reference : '') : ''), solde: E.capRestant, tel: a.telephone }; }
Object.assign(Click, {
  'p-ouvrir': el => go({ pretId: el.dataset.id }),
  'np-type': el => { S.np = Object.assign(S.np || {}, { type: el.dataset.v }); render(); },
  'p-retour': () => go({ pretId: null }),
  'p-encaisser': el => guard('prets', 'ajouter') && go({ modal: { type: 'p-encaisser', id: el.dataset.id } }),
  'p-anticipe': el => guard('prets', 'ajouter') && go({ modal: { type: 'p-anticipe', id: el.dataset.id } }),
  'p-reech': el => { if (!estDirecteur()) return fail(DENIED); go({ modal: { type: 'p-reech', id: el.dataset.id } }); },
  'p-garantie': el => { if (!estDirecteur()) return fail(DENIED); go({ modal: { type: 'p-garantie', id: el.dataset.id } }); },
  'p-penreduire': el => { if (!estDirecteur()) return fail(DENIED); go({ modal: { type: 'p-penreduire', id: el.dataset.id } }); },
  'p-penok': el => { if (!guard('prets', 'modifier')) return; const p = pret(el.dataset.id), d = today(); let tot = 0; p.echeances.forEach(e => { const x = penCourue(p, e, d); if (x > 0) { e.pen += x; tot += x; } if (resteE(e) > 0 && d > addDays(e.date, +regles(p).grace || 0)) e.penAsOf = d; }); audit('Pénalité appliquée : ' + p.numero + ' ' + money(tot)); done('Pénalité de ' + money(tot) + ' appliquée.'); },
  'p-recu': el => { const r = DB.remboursements.find(x => x.id === el.dataset.id); openRecu(pretRecu(r)); go(); },
  'p-annuler': el => { if (!guard('prets', 'supprimer')) return; const r = DB.remboursements.find(x => x.id === el.dataset.id); if (!r.avant) return fail('Ce versement de départ ne peut pas être annulé.'); if (!confirmOr('Annuler ce versement de ' + money(r.montant) + ' ? Le prêt revient à son état d’avant.', () => Click['p-annuler'](el))) return; annulerRemb(r); audit('Versement annulé : ' + pret(r.pretId).numero + ' ' + money(r.montant)); done('Versement annulé.'); },
  'p-envoi': el => { window.open(el.href, '_blank'); const p = pret(el.dataset.id); p.envois = p.envois || {}; p.envois[el.dataset.k] = today(); save(); setTimeout(() => { keepInputs = true; render(); }, 300); },
  'p-pdf': el => { const p = pret(el.dataset.id); try { echeancierPdf({ titre: 'Échéancier du prêt ' + p.numero, infos: infosPret(p), ech: p.echeances, nom: 'echeancier_' + p.numero }); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'p-feuillet': el => { try { feuilletPretPdf(pret(el.dataset.id)); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'p-decompte': el => { const p = pret(el.dataset.id), D = decompte(p, today()), a = adh(p.adherentId); lettrePdf('Décompte de remboursement anticipé', ['Client : ' + a.nom + ' ' + a.prenom + ' (' + a.matricule + ')', 'Prêt ' + p.numero + ' de ' + money(p.montant) + ' accordé le ' + fdate(p.date) + '.', 'Pour solder le prêt le ' + fdate(today()) + ' :', 'Capital restant à venir : ' + money(D.capFut), 'Montant déjà échu : ' + money(D.echu), (p.methode === 'fixe' ? 'Intérêts restants : ' : 'Intérêts courus : ') + money(D.courus), 'Pénalité de retard : ' + money(D.pen), 'Indemnité : ' + money(D.indem), '=TOTAL À PAYER : ' + money(D.total), 'Ce décompte est valable le ' + fdate(today()) + ' seulement.'], 'decompte_' + p.numero); },
  'p-attestation': el => { const p = pret(el.dataset.id), a = adh(p.adherentId); lettrePdf('Attestation de clôture de prêt', ['Nous attestons que ' + a.civilite + ' ' + a.nom + ' ' + a.prenom + ' (' + a.matricule + ') a remboursé intégralement le prêt ' + p.numero + ' de ' + money(p.montant) + ' accordé le ' + fdate(p.date) + '.', '=Prêt soldé le ' + fdate(p.soldeLe) + '.', p.garantie && p.garantie.statut === 'rendue' ? 'La garantie de ' + money(p.garantie.montant) + ' a été rendue au client le ' + fdate(p.garantie.rendueLe) + '.' : '', 'Fait à ' + (DB.settings.contacts || '').split(/[,·]/)[0] + ', le ' + fdate(today()) + '.'].filter(Boolean), 'attestation_' + p.numero); },
  'np-pdf': () => { const sim = simulerPret(S.np), a = adh(S.np.adherentId); if (!sim || !sim.ech.length) return fail('Saisissez d’abord le montant.'); echeancierPdf({ titre: 'Proposition de prêt · échéancier', infos: [['Client', a ? a.nom + ' ' + a.prenom : '—'], ['Montant', money(sim.montant)], ['Frais de dossier', money(sim.frais)], ['Montant versé', money(sim.verse)], ['Méthode et taux', METHODES[sim.prod.methode] + ' · ' + String(sim.taux).replace('.', ',') + ' % par mois'], ['Durée', sim.mois + ' mois']], ech: sim.ech, nom: 'proposition_pret' }); },
  'prod-ouvrir': el => go({ prodId: el.dataset.id }),
  'prod-nouveau': () => { if (!guard('parametres', 'modifier')) return; const x = produitNeuf('Produit ' + (produits().length + 1)); produits().push(x); audit('Produit de prêt créé : ' + x.nom); done('Produit créé : réglez-le puis enregistrez.', { prodId: x.id }); },
  'prod-tr-add': () => { const x = produit(S.prodId); keepInputs = true; const last = x.tranches[x.tranches.length - 1]; x.tranches.push({ min: last ? last.max + 1 : 1, max: last ? last.max * 2 : 100000, dmin: 1, dmax: 6, taux: last ? last.taux : 1.5, garantie: last ? last.garantie : 20 }); save(); render(); },
  'prod-tr-del': el => { const x = produit(S.prodId); x.tranches.splice(+el.dataset.i, 1); save(); keepInputs = true; render(); },
  'prod-suppr': el => { if (!guard('parametres', 'modifier')) return; if (!confirmOr('Supprimer ce produit ?', () => Click['prod-suppr'](el))) return; prSet().produits = produits().filter(x => x.id !== el.dataset.id); audit('Produit de prêt supprimé'); done('Produit supprimé.', { prodId: null }); },
  'prod-textes-def': () => { if (!guard('parametres', 'modifier')) return; prSet().textes = JSON.parse(JSON.stringify(PR0.textes)); done('Textes d’origine remis.'); }
});
Object.assign(Change, {
  'p-filtre': el => { const f = el.form; Object.assign(S.f, { pst: f.pst.value, pcol: f.pcol ? f.pcol.value : '', pprod: f.pprod.value }); render(); },
  np: el => { S.np[el.dataset.k] = el.value; if (el.dataset.k === 'produitId' || el.dataset.k === 'montant') { S.np.taux = ''; S.np.gPct = ''; } if (el.dataset.k === 'mois' || el.dataset.k === 'produitId') S.np.premiere = ''; keepInputs = false; render(); },
  'np-adh': el => { const v = el.value, a = DB.adherents.find(x => (x.nom + ' ' + x.prenom + ' · ' + x.matricule) === v) || DB.adherents.find(x => x.matricule.toLowerCase() === v.trim().toLowerCase()); S.np.adherentId = a ? a.id : ''; if (a && !S.np.collecteurId) S.np.collecteurId = a.collecteurId || ''; render(); },
  'p-rappels': el => { if (!guard('prets', 'modifier')) return; const p = pret(el.dataset.id); p.rappelsOff = !el.checked; audit('Rappels ' + (el.checked ? 'activés' : 'désactivés') + ' : ' + p.numero); done(el.checked ? 'Rappels activés pour ce prêt.' : 'Rappels désactivés pour ce prêt.'); }
});
// Saisie du nouveau prêt : l'aperçu se met à jour pendant la frappe, sans perdre le curseur
let NP_T = null;
Input.np = el => { S.np[el.dataset.k] = el.value; if (el.dataset.k === 'montant') { S.np.taux = ''; S.np.gPct = ''; } if (el.dataset.k === 'mois') S.np.premiere = '';
  clearTimeout(NP_T); NP_T = setTimeout(() => { const id = document.activeElement && document.activeElement.id, pos = document.activeElement && document.activeElement.selectionStart; render(); const x = id && document.getElementById(id); if (x) { x.focus(); try { x.setSelectionRange(pos, pos); } catch (e) {} } }, 450); };
Object.assign(Submit, {
  'p-filtre': () => render(),
  'np-save': f => {
    if (!guard('prets', 'ajouter')) return; clearTimeout(NP_T); if (f) ['montant', 'mois', 'taux', 'gDesc', 'frais', 'gVal'].forEach(k => { if (f[k] != null) S.np[k] = f[k]; }); const N = S.np, a = adh(N.adherentId);
    if (!a) return fail('Choisissez le client.');
    const cpt = N.compteId || caissePrincipale(), d = today(), regle = prod => ({ grace: prod.grace, graceMois: prod.graceMois !== false, penalite: prod.penalite, penaliteAuto: prod.penaliteAuto, rappels: prod.rappels, rendreAuto: prod.rendreAuto, solderGarantie: prod.solderGarantie, delaiGarantie: prod.delaiGarantie, partiel: prod.partiel, anticipeFixe: prod.anticipeFixe, indemnite: prod.indemnite, surplus: prod.surplus });
    if (DB.prets.some(p => p.adherentId === a.id && p.statut !== 'solde') && !confirmOr(a.prenom + ' ' + a.nom + ' a déjà un prêt en cours. Accorder quand même ?', () => Submit['np-save'](null))) return;
    if (N.type === 'tontine') {
      const sim = simulerPretTontine(N); if (!sim || !sim.base) return fail('Ce client n’a pas de mise sur son carnet.');
      if (!sim.assez) return fail('Le compte tontine de ' + a.prenom + ' n’a que ' + money(sim.solde) + ' disponibles : il faut au moins ' + money(sim.base) + '.');
      if (sim.pret - sim.frais > soldeCompte(cpt)) return fail('Solde insuffisant dans « ' + compte(cpt).nom + ' » (' + money(soldeCompte(cpt)) + ').');
      DB.seq.pret = (DB.seq.pret || 0) + 1;
      const p = { id: uid('pr'), numero: 'P-' + String(DB.seq.pret).padStart(4, '0'), type: 'tontine', mult: sim.mult, base: sim.base, pages: sim.pages.map(b => b.cle), adherentId: a.id, produitId: null, methode: 'fixe', frequence: 'mois', montant: sim.pret, mois: sim.mult - 1, taux: 0, frais: sim.frais, verse: sim.verse, date: d, compteId: cpt, collecteurId: N.collecteurId || a.collecteurId || null, echeances: sim.ech, statut: 'en_cours', userId: me().id,
        garantie: { type: 'aucune', statut: 'aucune', montant: 0 }, regles: { grace: 0, graceMois: true, penalite: 0, penaliteAuto: false, rappels: false, rendreAuto: true, solderGarantie: false, surplus: 'avance', partiel: 'duree', anticipeFixe: 'ecoules', indemnite: 0 }, envois: {}, appliqueTontine: 0 };
      DB.prets.push(p);
      const pay = { id: uid('p'), adherentId: a.id, date: d, total: sim.base, interet: 0, net: sim.base, mode: 'pretTontine', motif: 'Avec le prêt ' + p.numero + ' (×' + sim.mult + ')', compteId: cpt, lignes: [], pretId: p.id, userId: me().id }; DB.paiements.push(pay);
      addOp({ compteId: cpt, sens: 'sortie', montant: sim.base, date: d, libelle: 'Retrait compte tontine avec le prêt ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, categorie: 'remboursement', origine: { m: 'paiement', id: pay.id }, tiers: a.id });
      addOp({ compteId: cpt, sens: 'sortie', montant: sim.pret, date: d, libelle: 'Prêt sur tontine ' + p.numero + ' (×' + sim.mult + ') · ' + a.prenom + ' ' + a.nom, categorie: 'pret_octroye', origine: { m: 'pret', id: p.id }, tiers: a.id });
      if (sim.frais) addOp({ compteId: cpt, sens: 'entree', montant: sim.frais, date: d, libelle: 'Frais de dossier · ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, categorie: 'frais_dossier', origine: { m: 'pret', id: p.id }, tiers: a.id });
      audit('Prêt sur tontine accordé : ' + p.numero + ' · ' + a.prenom + ' ' + a.nom + ' · ×' + sim.mult + ' · ' + money(sim.total)); S.np = null;
      return done('Prêt ' + p.numero + ' accordé : ' + money(sim.verse) + ' à remettre au client. Ses ' + (sim.mult - 1) + ' prochaine(s) page(s) le remboursent.', { pretId: p.id });
    }
    const sim = simulerPret(N);
    if (!epOuvert(a)) return fail(a.prenom + ' n’a pas de compte épargne : ouvrez-le d’abord, ou faites un prêt sur tontine.');
    if (!sim || sim.montant <= 0) return fail('Saisissez le montant.');
    if (!sim.tr) return fail('Ce montant n’entre dans aucune tranche du produit « ' + sim.prod.nom + ' ».');
    if (sim.mois < sim.tr.dmin || sim.mois > sim.tr.dmax) return fail('Durée hors tranche : entre ' + sim.tr.dmin + ' et ' + sim.tr.dmax + ' mois.');
    if (sim.taux !== sim.tr.taux && !(sim.prod.tauxModifiable && estDirecteur())) return fail('Seul le directeur peut changer le taux.');
    if (sim.gType === 'epargne' && sim.garantie > soldeEp(a.id).dispo) return fail('Le compte épargne de ' + a.prenom + ' (' + money(soldeEp(a.id).dispo) + ' disponibles) ne suffit pas pour la garantie de ' + money(sim.garantie) + '.');
    const sortie = sim.montant - sim.frais - (sim.gType === 'retenue' ? sim.garantie : 0) + (sim.gType === 'depot' ? -sim.garantie : 0);
    if (sortie > soldeCompte(cpt)) return fail('Solde insuffisant dans « ' + compte(cpt).nom + ' » (' + money(soldeCompte(cpt)) + ').');
    DB.seq.pret = (DB.seq.pret || 0) + 1; const prod = sim.prod;
    const p = { id: uid('pr'), numero: 'P-' + String(DB.seq.pret).padStart(4, '0'), type: 'compte', adherentId: a.id, produitId: prod.id, methode: prod.methode, frequence: prod.frequence, montant: sim.montant, mois: sim.mois, taux: sim.taux, frais: sim.frais, verse: sim.verse, date: d, compteId: cpt, collecteurId: N.collecteurId || null, echeances: sim.ech, statut: 'en_cours', userId: me().id,
      garantie: { type: sim.gType, pct: sim.gPct, montant: sim.garantie, statut: sim.gType === 'aucune' ? 'aucune' : 'bloquee', desc: N.gDesc || '', compte: 'epargne' }, regles: regle(prod), envois: {} };
    DB.prets.push(p);
    addOp({ compteId: cpt, sens: 'sortie', montant: sim.montant, date: d, libelle: 'Prêt ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, categorie: 'pret_octroye', origine: { m: 'pret', id: p.id }, tiers: a.id });
    if (sim.frais) addOp({ compteId: cpt, sens: 'entree', montant: sim.frais, date: d, libelle: 'Frais de dossier · ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, categorie: 'frais_dossier', origine: { m: 'pret', id: p.id }, tiers: a.id });
    if (sim.garantie && (sim.gType === 'retenue' || sim.gType === 'depot')) addOp({ compteId: cpt, sens: 'entree', montant: sim.garantie, date: d, libelle: 'Garantie ' + (sim.gType === 'retenue' ? 'retenue' : 'déposée') + ' · ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, categorie: 'garantie', origine: { m: 'pret', id: p.id }, tiers: a.id });
    audit('Prêt accordé : ' + p.numero + ' · ' + a.prenom + ' ' + a.nom + ' · ' + money(p.montant)); S.np = null;
    done('Prêt ' + p.numero + ' accordé : ' + money(p.verse) + ' à verser au client.', { pretId: p.id });
  },
  'p-encaisser': (f, form) => {
    if (!guard('prets', 'ajouter')) return; const p = pret(form.dataset.id), m = num(f.montant); if (m <= 0) return fail('Saisissez le montant reçu.');
    const res = encaisserPret(p, m, f.date || today(), f.compteId, f.mode, (f.reference || '').trim(), '', num(f.penalite || 0)); if (res.err) return fail(res.err);
    audit('Remboursement : ' + p.numero + ' · ' + adhName(p.adherentId) + ' · ' + money(m)); openRecu(pretRecu(res.r)); done('Versement de ' + money(m) + ' enregistré' + (p.statut === 'solde' ? ' : prêt soldé.' + (p.garantie && p.garantie.statut === 'rendue' ? ' Garantie rendue au client.' : '') : '.')); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'p-penreduire': (f, form) => { if (!estDirecteur()) return fail(DENIED); const p = pret(form.dataset.id), r = reduirePenalite(p, today(), num(f.nouveau || 0), (f.motif || '').trim()); done(r.nouveau ? 'Pénalité réduite à ' + money(r.nouveau) + '.' : 'Pénalité annulée.', { modal: null }); },
  'p-anticipe': (f, form) => {
    if (!guard('prets', 'ajouter')) return; const p = pret(form.dataset.id), d = f.date || today(); let res;
    if (f.type === 'partiel') { const m = num(f.montant); if (m <= 0) return fail('Saisissez le montant.'); accrue(p, d); const E = etatPret(p, d); if (m >= E.totalReste) return fail('Ce montant solde tout le prêt : choisissez « Tout solder ».'); if (m > E.echus + E.pen) anticipePartiel(p, m - E.echus - E.pen, d); res = encaisserPret(p, m, d, f.compteId, f.mode, (f.reference || '').trim(), 'anticipe'); }
    else res = anticipeTotal(p, d, f.compteId, f.mode, (f.reference || '').trim());
    if (res.err) return fail(res.err); audit('Remboursement anticipé : ' + p.numero + ' · ' + money(res.r.montant)); openRecu(pretRecu(res.r)); done('Remboursement anticipé enregistré' + (p.statut === 'solde' ? ' : prêt soldé.' : '.'));
  },
  'p-reech': (f, form) => { if (!estDirecteur()) return fail(DENIED); const p = pret(form.dataset.id), m = num(f.mois); if (m <= 0) return fail('Durée invalide.'); reechelonner(p, today(), m, f.premiere || premiereDate(today(), p.frequence, 1)); audit('Prêt rééchelonné : ' + p.numero + ' sur ' + m + ' mois'); done('Nouvel échéancier créé (l’ancien est gardé).', { modal: null }); },
  'p-garantie': (f, form) => { if (!estDirecteur()) return fail(DENIED); const p = pret(form.dataset.id), res = utiliserGarantie(p, today(), f.compteId); if (res.err) return fail(res.err); audit('Prêt soldé avec la garantie : ' + p.numero + ' · ' + money(res.r.montant)); done(p.statut === 'solde' ? 'Prêt soldé avec la garantie.' : 'Garantie utilisée : il reste ' + money(etatPret(p).totalReste) + ' à payer.', { modal: null }); },
  'prod-save': (f, form) => {
    if (!guard('parametres', 'modifier')) return; const x = produit(form.dataset.id), dec = v => parseFloat(String(v || '0').replace(',', '.')) || 0;
    if (!(f.nom || '').trim()) return fail('Donnez un nom au produit.');
    const tr = x.tranches.map((t, i) => ({ min: num(f['tmin_' + i]), max: num(f['tmax_' + i]), dmin: Math.max(1, num(f['tdmin_' + i])), dmax: Math.max(1, num(f['tdmax_' + i])), taux: dec(f['ttaux_' + i]), garantie: t.garantie || 0 })).sort((a, b) => a.min - b.min);
    if (tr.some(t => t.max < t.min || t.dmax < t.dmin)) return fail('Dans une tranche, le maxi doit être plus grand que le mini.');
    Object.assign(x, { nom: f.nom.trim(), actif: !!f.actif, methode: f.methode || 'degressif', tranches: tr, frequence: f.frequence, tauxModifiable: !!f.tauxModifiable, grace: num(f.grace), penalite: dec(f.penalite), graceMois: !!f.graceMois, rappels: !!f.rappels, indemnite: dec(f.indemnite) });
    audit('Produit de prêt modifié : ' + x.nom); done('Produit « ' + x.nom + ' » enregistré.');
  },
  'prod-textes': f => { if (!guard('parametres', 'modifier')) return; prSet().textes = { j1: f.j1, jp1: f.jp1, jp7: f.jp7 }; audit('Textes des rappels modifiés'); done('Textes enregistrés.'); }
});
EXPORTS.prets = () => ({ m: 'prets', name: 'prets', titre: 'Prêts au ' + fdate(today()), money: [4, 5, 6, 7], total: true, landscape: true,
  cols: ['N°', 'Client', 'Produit', 'Accordé le', 'Montant', 'Capital restant', 'En retard', 'Pénalité', 'Jours de retard', 'État'],
  rows: DB.prets.map(p => { const E = etatPret(p); return [p.numero, adhName(p.adherentId), (produit(p.produitId) || {}).nom || '', fdate(p.date), p.montant, E.capRestant, E.retard, E.pen, E.jours, statutPret(p, E)[0]]; }) });

// Données de démonstration : un produit, deux prêts (un à jour, un en retard), règles de paie
function seedPrets(db, op) {
  const x = produitNeuf('Crédit commerce'); x.garantieType = 'retenue'; db.settings.prets = JSON.parse(JSON.stringify(PR0)); db.settings.prets.produits = [x];
  db.settings.paie = { part: 60 }; db.settings.assistantFait = true; db.settings.carnet = Object.assign({}, CARNET0);
  db.users.forEach(u => { u.paie = { base: u.id === 'u2' ? 50000 : u.id === 'u4' ? 15000 : 0, part: u.id === 'u4' ? 65 : null, terrain: u.modele === 'collecteur' || u.id === 'u2' }; });
  db.seq.pret = 0;
  const mk = (aid, montant, mois, il, payes) => {
    db.seq.pret++; const d = daysAgo(il), r = x.regles; const ech = genEcheances({ montant, methode: 'degressif', taux: 1.5, mois, freq: 'mois', premiere: ajoutMois(d, 1, +d.slice(8, 10)) });
    const frais = Math.round(montant / 100), gar = Math.round(montant * 0.2), a = db.adherents.find(z => z.id === aid);
    const p = { id: 'pr-demo' + db.seq.pret, numero: 'P-' + String(db.seq.pret).padStart(4, '0'), adherentId: aid, produitId: x.id, methode: 'degressif', frequence: 'mois', montant, mois, taux: 1.5, frais, verse: montant - frais - gar, date: d, compteId: 'k1', collecteurId: a.collecteurId, echeances: ech, statut: 'en_cours', userId: 'u1',
      garantie: { type: 'retenue', pct: 20, montant: gar, statut: 'bloquee', desc: '' }, regles: { grace: x.grace, graceMois: true, penalite: x.penalite, penaliteAuto: x.penaliteAuto, rappels: x.rappels, rendreAuto: x.rendreAuto, solderGarantie: x.solderGarantie, delaiGarantie: x.delaiGarantie, partiel: x.partiel, anticipeFixe: x.anticipeFixe, indemnite: x.indemnite, surplus: x.surplus }, envois: {} };
    db.prets.push(p);
    op('k1', 'sortie', montant, d, 'Prêt ' + p.numero + ' · ' + a.prenom + ' ' + a.nom, 'pret_octroye', { m: 'pret', id: p.id }, aid);
    op('k1', 'entree', frais, d, 'Frais de dossier · ' + p.numero, 'frais_dossier', { m: 'pret', id: p.id }, aid);
    op('k1', 'entree', gar, d, 'Garantie retenue · ' + p.numero, 'garantie', { m: 'pret', id: p.id }, aid);
    ech.slice(0, payes).forEach(e => { const pd = addDays(e.date, -7); e.pC = e.capital; e.pI = e.interet; e.payeLe = pd; const rb = { id: 'rb-demo' + p.id + e.n, pretId: p.id, adherentId: aid, date: pd, montant: e.capital + e.interet, compteId: 'k1', mode: 'especes', reference: '', rep: { pen: 0, int: e.interet, cap: e.capital }, avant: null, origine: '', userId: 'u2' }; db.remboursements.push(rb);
      op('k1', 'entree', e.capital, pd, 'Remboursement capital · ' + p.numero, 'pret_capital', { m: 'remb', id: rb.id }, aid); op('k1', 'entree', e.interet, pd, 'Intérêts · ' + p.numero, 'pret_interet', { m: 'remb', id: rb.id }, aid); });
  };
  mk('a4', 200000, 4, 76, 1); mk('a2', 100000, 3, 20, 0);
}
