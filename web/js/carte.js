// ===== Sections annuelles (ex. « Tontine alimentaire ») =====
// À côté du carnet journalier, la structure peut créer des sections annuelles :
// le client cotise le montant qu'il veut, quand il veut, jusqu'à la date de fin (31/12 par défaut).
// La structure garde « une semaine sur 52 » (ou 1 mois sur 12, ou un %) de ce qui est cotisé dans l'année.
// Cette part est prise au premier retrait (sur ce qui est cotisé jusque-là), puis le complément à la fin de l'année.
// Elle est partagée : un % pour l'agent (collecteur du client), le reste pour la structure.
// Les données sont dans DB.carte : { sectionId, sens: 'depot' | 'retrait', part: true pour la part gardée }.

const SEC_REGLES = { semaine: ['1 semaine sur 52', 52], mois: ['1 mois sur 12', 12], pct: ['Pourcentage', null], fixe: ['Montant fixe par an', null], aucune: ['Rien', null] };
const SEC_QUAND = { retrait: 'Au premier retrait (complétée en fin d’exercice)', debut: 'Au fil des cotisations', fin: 'À la fin de l’exercice seulement' };
function sections() { DB.settings.sections = DB.settings.sections || []; return DB.settings.sections; }
const sectionDe = id => sections().find(x => x.id === id);
function sectionNeuve(nom) { return { id: uid('sec'), nom: nom || 'Nouvelle tontine', actif: true, fin: '12-31', regle: 'semaine', pct: 2, montant: 0, quand: 'retrait', partAgent: 40 }; }
function sectionAlim() { let s = sections().find(x => normH(x.nom).includes('alimentaire')); if (!s) { s = sectionNeuve('Tontine alimentaire'); sections().push(s); } return s; }

// Exercice d'une date pour la section : du lendemain de la fin précédente jusqu'à la fin (ex. 01/01 → 31/12)
function exercice(sec, d) {
  const y = +d.slice(0, 4), fin = y + '-' + (sec.fin || '12-31'); if (d <= fin) return { du: addDays((y - 1) + '-' + (sec.fin || '12-31'), 1), au: fin, y };
  return { du: addDays(fin, 1), au: (y + 1) + '-' + (sec.fin || '12-31'), y: y + 1 };
}
const secLignes = (aid, sid) => (DB.carte || []).filter(x => x.adherentId === aid && (x.sectionId || sections()[0] && sections()[0].id) === sid).sort((a, b) => a.date.localeCompare(b.date) || (a.at || '').localeCompare(b.at || ''));
function secSolde(aid, sid) { return secLignes(aid, sid).reduce((s, x) => s + (x.sens === 'depot' ? x.montant : -x.montant), 0); }
// Part due sur l'exercice (sur les dépôts de l'exercice, hors soldes repris) et part déjà prise
function partDue(sec, aid, ex) {
  const cot = secLignes(aid, sec.id).filter(x => x.sens === 'depot' && !x.reprise && x.date >= ex.du && x.date <= ex.au).reduce((s, x) => s + x.montant, 0);
  const r = sec.regle || 'semaine'; return r === 'aucune' ? 0 : r === 'pct' ? Math.round(cot * (+sec.pct || 0) / 100) : r === 'fixe' ? Math.min(cot, +sec.montant || 0) : Math.round(cot / SEC_REGLES[r][1]);
}
const partPrise = (sec, aid, ex) => secLignes(aid, sec.id).filter(x => x.part && x.exercice === ex.y).reduce((s, x) => s + x.montant, 0);
function partAPrendre(sec, aid, d) { const ex = exercice(sec, d); return Math.max(0, partDue(sec, aid, ex) - partPrise(sec, aid, ex)); }

function secMouvement(a, sec, sens, montant, o) {
  o = o || {};
  const x = { id: uid('ca'), sectionId: sec.id, adherentId: a.id, date: o.date || today(), at: nowISO(), sens, montant, compteId: o.reprise || o.part ? null : (o.compteId || 'k1'), mode: o.mode || 'especes', reference: o.reference || '', reprise: !!o.reprise, part: !!o.part, exercice: o.exercice || null, motif: o.motif || '', userId: (me() || {}).id, collecteurId: o.collecteurId || null };
  DB.carte.push(x);
  const lib = sec.nom + ' · ' + a.prenom + ' ' + a.nom;
  if (o.part) { const k = o.caisse || 'k1'; addOp({ compteId: k, sens: 'entree', montant, date: x.date, libelle: 'Part de la structure (' + (SEC_REGLES[sec.regle] || [''])[0] + ') · ' + lib, categorie: 'carte_frais', origine: { m: 'carte', id: x.id }, tiers: a.id }); addOp({ compteId: k, sens: 'sortie', montant, date: x.date, libelle: 'Part prise sur l’épargne du client · ' + lib, categorie: 'carte_retrait', origine: { m: 'carte', id: x.id }, tiers: a.id }); }
  else if (!o.reprise) addOp({ compteId: x.compteId, sens: sens === 'depot' ? 'entree' : 'sortie', montant, date: x.date, libelle: (sens === 'depot' ? 'Cotisation · ' : 'Retrait · ') + lib, reference: x.reference, categorie: sens === 'depot' ? 'carte_depot' : 'carte_retrait', origine: { m: 'carte', id: x.id }, tiers: a.id });
  return x;
}
// Prend la part due (au retrait, ou à la fin de l'exercice)
function prendrePart(a, sec, d, caisse) { const ex = exercice(sec, d), m = Math.max(0, partDue(sec, a.id, ex) - partPrise(sec, a.id, ex)); if (m > 0) return secMouvement(a, sec, 'retrait', m, { date: d, part: true, exercice: ex.y, caisse, motif: 'Part de la structure' }); return null; }
// À l'ouverture : les exercices terminés prennent leur part restante (une fois)
function sectionsTick() {
  if (!DB || !DB.carte || !sections().length) return 0; let n = 0; const t = today();
  sections().forEach(sec => { const ex0 = exercice(sec, t), avant = addDays(ex0.du, -1);
    DB.adherents.forEach(a => { if (!secLignes(a.id, sec.id).some(x => x.date <= avant)) return; const ex = exercice(sec, avant); const m = Math.max(0, partDue(sec, a.id, ex) - partPrise(sec, a.id, ex)); if (m > 0 && secSolde(a.id, sec.id) >= m) { secMouvement(a, sec, 'retrait', m, { date: ex.au, part: true, exercice: ex.y, motif: 'Part de la structure (fin d’exercice)' }); n++; } }); });
  if (n) save(); return n;
}
// Gains d'un mois sur les sections, pour un client (base de la paie de l'agent)
function gainsSections(a, mois) { return (DB.carte || []).filter(x => x.adherentId === a.id && x.part && x.date.slice(0, 7) === mois).reduce((s, x) => s + x.montant, 0); }
function partAgentSections(a, mois) { return (DB.carte || []).filter(x => x.adherentId === a.id && x.part && x.date.slice(0, 7) === mois).reduce((s, x) => { const sec = sectionDe(x.sectionId) || {}; return s + Math.round(x.montant * (+sec.partAgent || 0) / 100); }, 0); }
// Compatibilité : total de l'argent des clients dans les sections
function totalCarte() { return (DB.carte || []).reduce((s, x) => s + (x.sens === 'depot' ? x.montant : -x.montant), 0); }
function soldeCarte(aid) { return (DB.carte || []).filter(x => x.adherentId === aid).reduce((s, x) => s + (x.sens === 'depot' ? x.montant : -x.montant), 0); }
const inscritSection = (a, sec) => (a.sections || []).includes(sec.id);
// Argent d'une section saisi par un collecteur et pas encore remis au caissier : en attente, comme pour la tontine journalière
const secAttente = (aid, sid) => secLignes(aid, sid).filter(x => x.sens === 'depot' && x.collecteurId && !x.encaisse && !x.reprise && !encaissees().has(x.id)).reduce((s, x) => s + x.montant, 0);
// Inscription : les clients qui ont déjà des mouvements dans une section y sont inscrits (une fois)
function inscrireExistants() { if (!DB || !DB.carte || DB.settings.inscriptionsFaites) return; DB.carte.forEach(x => { const a = adh(x.adherentId); if (a && !(a.sections || []).includes(x.sectionId)) a.sections = (a.sections || []).concat(x.sectionId); }); DB.settings.inscriptionsFaites = true; }

function recuSection(a, sec, x, part) {
  return { adhId: a.id, numero: x.id.slice(-6).toUpperCase(), date: x.date, titre: sec.nom + (x.sens === 'depot' ? ' · cotisation' : ' · retrait'), membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: x.montant, detail: '', solde: secSolde(a.id, sec.id), tel: a.telephone };
}

function sectionVue(a, sec) {
  const L = secLignes(a.id, sec.id), att = secAttente(a.id, sec.id), solde = secSolde(a.id, sec.id), ex = exercice(sec, today()), due = partDue(sec, a.id, ex), prise = partPrise(sec, a.id, ex), reste = Math.max(0, due - prise), possible = Math.max(0, solde - att - reste);
  const peut = typeof peutCotiser === 'function' ? peutCotiser() : can('cotisations', 'ajouter');
  const cotEx = L.filter(x => x.sens === 'depot' && !x.reprise && x.date >= ex.du && x.date <= ex.au).reduce((s, x) => s + x.montant, 0);
  let rs = 0; const rows = L.map(x => { rs += x.sens === 'depot' ? x.montant : -x.montant; return '<tr><td>' + fdate(x.date) + '</td><td>' + (x.hist ? (x.sens === 'depot' ? 'Cotisation' : 'Retrait') + ' <span class="small muted">(ancien logiciel' + (x.motif && x.motif.includes('·') ? ', ' + esc(x.motif.split('·')[1].trim()) : '') + ')</span>' : x.reprise ? 'Solde repris' + (x.motif ? ' · ' + esc(x.motif) : '') : x.part ? 'Part de la structure' + (x.exercice ? ' (' + x.exercice + ')' : '') : x.sens === 'depot' ? 'Cotisation' : 'Retrait') + '</td><td class="r">' + (x.sens === 'depot' ? money(x.montant) : '') + '</td><td class="r neg">' + (x.sens === 'retrait' ? money(x.montant) : '') + '</td><td class="r"><b>' + money(rs) + '</b></td><td class="small muted">' + esc(x.collecteurId ? userName(x.collecteurId) : (userName(x.userId) || '')) + '</td><td class="noprint">' + (x.reprise || x.hist ? '' : btnAnnuler('carte', x.id, x)) + '</td></tr>'; }).reverse().join('');
  return kpis([[money(possible), 'peut être retiré aujourd’hui' + (att ? ' · ' + money(att) + ' en attente (le collecteur doit le remettre à la caisse)' : ''), 'g'], [money(cotEx), 'cotisé du ' + fdate(ex.du).slice(0, 5) + ' au ' + fdate(ex.au)], [money(reste), 'part de la structure à prendre (' + (SEC_REGLES[sec.regle] || [''])[0] + ')'], [money(solde), 'solde total']]) +
    (peut ? '<div class="grid2"><form class="card stack" data-form="sec-mvt" data-id="' + a.id + '" data-sec="' + sec.id + '" data-sens="depot"><h2 style="margin:0">Cotiser</h2><div class="row">' + field('Montant', 'sdm', inp('sdm', 'montant', '', 'inputmode="numeric"')) + field('Caisse', 'sdc', '<select id="sdc" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>', 'grow') + '</div><div class="row">' + field('Mode', 'sdmo', '<select id="sdmo" name="mode">' + opt('especes', 'Espèces', 'especes') + opt('mobile', 'Mobile money', '') + opt('virement', 'Virement', '') + '</select>') + field('Référence', 'sdr', inp('sdr', 'reference', '', 'placeholder="si mobile money"'), 'grow') + '</div><button class="btn" type="submit">Enregistrer la cotisation</button></form>' +
      '<form class="card stack" data-form="sec-mvt" data-id="' + a.id + '" data-sec="' + sec.id + '" data-sens="retrait"><h2 style="margin:0">Retirer</h2><div class="row">' + field('Montant (possible : ' + money(possible) + ')', 'srm', inp('srm', 'montant', '', 'inputmode="numeric"')) + field('Caisse', 'src', '<select id="src" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>', 'grow') + '</div>' + (reste ? '<div class="small muted">La part de la structure (' + money(reste) + ') est prise au moment de ce retrait.</div>' : '') + '<button class="btn ghost" type="submit">Valider le retrait</button></form></div>' : '') +
    '<div class="tablebox"><table><thead><tr><th>Date</th><th>Opération</th><th class="r">Cotisation</th><th class="r">Retrait</th><th class="r">Solde</th><th>Par</th><th class="noprint"></th></tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="muted">Aucune opération pour le moment.</td></tr>') + '</tbody></table></div>' + annuleesClient(a.id, ['carte']);
}
function sectionsParamsVue() {
  const L = sections();
  return '<div class="card stack"><div class="row between"><h2 style="margin:0">Autres tontines</h2>' + btn('sec-new', '➕ Créer une tontine', 'ghost small') + '</div><div class="small muted">Tontines à montant libre (ex. tontine alimentaire, tontine de fin d’année) : le client cotise ce qu’il veut jusqu’à la fin de l’exercice. Vous choisissez la part gardée par la structure et quand elle est prise. Un client n’y participe que si c’est coché dans sa fiche. Le client ne voit jamais cette part sur ses reçus.</div>' +
    (L.length ? L.map(s => '<form class="card soft stack" data-form="sec-save" data-id="' + s.id + '"><div class="row">' + field('Nom de la tontine', 'sn' + s.id, inp('sn' + s.id, 'nom', s.nom), 'grow') + field('Fin d’exercice (jour/mois)', 'sf' + s.id, inp('sf' + s.id, 'fin', s.fin.slice(3, 5) + '/' + s.fin.slice(0, 2), 'placeholder="31/12" style="max-width:110px"')) + '<label class="check"><input type="checkbox" name="actif"' + (s.actif !== false ? ' checked' : '') + '> Active</label></div>' +
      '<div class="small muted">' + DB.adherents.filter(a => inscritSection(a, s)).length + ' client(s) inscrit(s) · solde total ' + money(DB.adherents.reduce((x, a) => x + secSolde(a.id, s.id), 0)) + '</div>' +
      '<div class="row">' + field('Part gardée par la structure', 'sr' + s.id, '<select id="sr' + s.id + '" name="regle">' + Object.keys(SEC_REGLES).map(k => opt(k, SEC_REGLES[k][0], s.regle)).join('') + '</select>') + field('Si pourcentage (%)', 'sp' + s.id, inp('sp' + s.id, 'pct', s.pct, 'inputmode="decimal" style="max-width:90px"')) + field('Si montant fixe (par an)', 'sm' + s.id, inp('sm' + s.id, 'montant', s.montant || 0, 'inputmode="numeric" style="max-width:120px"')) + field('Quand la part est prise', 'sq' + s.id, '<select id="sq' + s.id + '" name="quand">' + Object.keys(SEC_QUAND).map(k => opt(k, SEC_QUAND[k], s.quand || 'retrait')).join('') + '</select>', 'grow') + '</div>' +
      '<div class="row">' + field('Part de l’agent sur cette part (%)', 'sa' + s.id, inp('sa' + s.id, 'partAgent', s.partAgent, 'inputmode="decimal" style="max-width:90px"')) + '<div class="small muted" style="align-self:center">Structure : ' + (100 - (+s.partAgent || 0)) + ' %</div></div>' +
      '<div class="small muted">Exemple : 104 000 F cotisés dans l’année → la structure garde ' + money(s.regle === 'pct' ? Math.round(104000 * (+s.pct || 0) / 100) : s.regle === 'aucune' ? 0 : s.regle === 'fixe' ? Math.min(104000, +s.montant || 0) : Math.round(104000 / SEC_REGLES[s.regle][1])) + ', dont ' + (+s.partAgent || 0) + ' % pour l’agent.</div><button class="btn" type="submit" style="align-self:flex-start">Enregistrer</button></form>').join('') : '<div class="muted">Pas d’autre tontine pour le moment.</div>') + '</div>';
}
const carteParamsVue = sectionsParamsVue;

Object.assign(Click, {
  'sec-new': () => { if (!guard('parametres', 'modifier')) return; sections().push(sectionNeuve('Nouvelle tontine')); audit('Type de tontine créé'); done('Type de tontine ajouté : donnez-lui un nom, réglez-le puis enregistrez.'); }
});
Object.assign(Submit, {
  'sec-mvt': (f, form) => {
    const a = adh(form.dataset.id), sec = sectionDe(form.dataset.sec), sens = form.dataset.sens, m = num(f.montant);
    if (!(typeof peutCotiser === 'function' ? peutCotiser() : can('cotisations', 'ajouter'))) return fail(DENIED);
    if (m <= 0) return fail('Saisissez le montant.');
    let part = 0;
    if (sens === 'retrait') { part = partAPrendre(sec, a.id, f.date || today()); const att = secAttente(a.id, sec.id); if (m + part + att > secSolde(a.id, sec.id)) return fail('Solde insuffisant : ' + money(Math.max(0, secSolde(a.id, sec.id) - part - att)) + ' peuvent être retirés' + (att ? ' (' + money(att) + ' attendent que le collecteur remette l’argent à la caisse)' : '') + (part ? ' (la part de la structure, ' + money(part) + ', est prise en même temps)' : '') + '.'); if (part && (sec.quand || 'retrait') === 'retrait') prendrePart(a, sec, f.date || today(), f.compteId); }
    const x = secMouvement(a, sec, sens, m, { compteId: f.compteId, mode: f.mode, reference: (f.reference || '').trim() });
    if (sens === 'depot' && !(a.sections || []).includes(sec.id)) a.sections = (a.sections || []).concat(sec.id);
    if (sens === 'depot' && sec.quand === 'debut') prendrePart(a, sec, x.date, f.compteId);
    audit(sec.nom + ' · ' + (sens === 'depot' ? 'cotisation' : 'retrait') + ' : ' + a.prenom + ' ' + a.nom + ' ' + money(m) + (part ? ' (part prise : ' + money(part) + ')' : ''));
    openRecu(recuSection(a, sec, x, part)); done(sens === 'depot' ? 'Cotisation enregistrée.' : 'Retrait enregistré.'); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'sec-save': (f, form) => {
    if (!guard('parametres', 'modifier')) return; const s = sectionDe(form.dataset.id), m = /^(\d{1,2})\/(\d{1,2})$/.exec((f.fin || '').trim());
    if (!(f.nom || '').trim()) return fail('Donnez un nom à cette tontine.'); if (!m) return fail('Fin d’exercice au format jour/mois, par exemple 31/12.');
    Object.assign(s, { nom: f.nom.trim(), actif: !!f.actif, fin: m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'), regle: f.regle || 'semaine', pct: parseFloat(String(f.pct || '0').replace(',', '.')) || 0, montant: num(f.montant), quand: f.quand || 'retrait', partAgent: Math.min(100, Math.max(0, parseFloat(String(f.partAgent || '0').replace(',', '.')) || 0)) });
    audit('Section « ' + s.nom + ' » : ' + SEC_REGLES[s.regle][0] + ', agent ' + s.partAgent + ' %'); done('Section enregistrée.');
  }
});
