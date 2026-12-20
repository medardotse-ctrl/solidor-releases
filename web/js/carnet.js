// SOLIDOR 0.9.2 · Fiche client : compte tontine (carnet de 31 cases par mois), compte épargne, cartes, carnets papier, badges

// Point envoyé au client : jamais la part de la structure
function textePoint(a) {
  const s = soldes(a.id), b = cycleDe(a, today()), P = casesPage(a, b.n), E = epOuvert(a) ? soldeEp(a.id) : null;
  const secs = (typeof sections === 'function' ? sections() : []).filter(sc => secSolde(a.id, sc.id));
  return DB.settings.nom + '\nPoint de vos comptes au ' + fdate(today()) + '\n' + a.prenom + ' ' + a.nom + ' (' + a.matricule + ')\n' +
    '\n📒 Compte tontine : ' + money(s.total) + (s.attente ? '\n   dont en attente (remise du collecteur au bureau) : ' + money(s.attente) : '') + '\n   Carnet de ' + nomPage(b.cle) + ' : ' + P.pleines + ' case(s) sur ' + CASES +
    (E ? '\n🏦 Compte épargne : ' + money(E.total) : '') + secs.map(sc => '\n🧺 ' + sc.nom + ' : ' + money(secSolde(a.id, sc.id))).join('') +
    '\n\nMerci de votre confiance.';
}

// ================= Fiche du client (page avec onglets) =================
function ficheAdhPage(a) {
  const t = curTab('fiche', 'carnet'), s = soldes(a.id), b = cycleDe(a, today()), car = carnetActif(a.id), P = casesPage(a, b.n), E = epOuvert(a) ? soldeEp(a.id) : null;
  const sous = a.matricule + ' · ' + (car ? 'carnet ' + libCarnet(car) + ' · ' : '') + a.categorie + (a.collecteurId ? ' · collecteur ' + userName(a.collecteurId) : ' · au guichet');
  const secs = sections().filter(sc => sc.actif !== false && (inscritSection(a, sc) || secSolde(a.id, sc.id)));
  const ong = [['carnet', '📒 Carnet'], ['retraits', '💸 Retraits et virements']].concat(E ? [['epargne', '🏦 Épargne']] : [], secs.map(sc => ['sec_' + sc.id, '🧺 ' + sc.nom]), moduleOn('prets') && can('prets', 'voir') ? [['prets', '🤝 Prêts']] : [], [['infos', '🪪 Infos']]);
  let body = '';
  if (t === 'carnet') body = carnetVue(a, s);
  else if (t === 'retraits') body = retraitsVue(a, s);
  else if (t === 'epargne' && E) body = epargneVue(a);
  else if (t === 'carnets') body = carnetsVue(a);
  else if (t === 'prets') body = pretsClientVue(a);
  else if (t.startsWith('sec_') && sectionDe(t.slice(4))) body = sectionVue(a, sectionDe(t.slice(4)));
  else body = infosVue(a) + '<h2>Carnets papier</h2>' + carnetsVue(a);
  const pe = moduleOn('prets') && can('prets', 'voir') ? (DB.prets || []).find(p => p.adherentId === a.id && p.statut !== 'solde') : null, EP = pe ? etatPret(pe) : null;
  const tuile = (titre, val, sous, cls, tab, act) => '<button class="tuile' + (t === tab ? ' on' : '') + '" ' + (act || 'data-act="tab" data-page="fiche" data-tab="' + tab + '"') + '><span>' + titre + '</span><b class="' + (cls || '') + '">' + val + '</b><small>' + sous + '</small></button>';
  const tuiles = '<div class="tuiles"><div class="tuile tot"><span>💼 Ce qu’il a chez nous</span><b>' + money(avoirClient(a.id)) + '</b><small>tous ses comptes</small></div>' +
    tuile('📒 Compte tontine', money(s.total), (s.attente ? money(s.attente) + ' en attente · ' : '') + 'carnet de ' + MOIS_P[+b.cle.slice(5, 7) - 1] + ' : ' + P.pleines + '/' + CASES + ' cases', 'okc', 'carnet') +
    (E ? tuile('🏦 Compte épargne', money(E.total), E.garantie ? money(E.garantie) + ' bloqués (garantie)' : 'retrait libre', '', 'epargne') : can('cotisations', 'ajouter') ? tuile('🏦 Compte épargne', '<span class="muted" style="font-size:15px">pas encore ouvert</span>', '➕ Ouvrir un compte épargne', '', '', 'data-act="ep-ouvrir" data-id="' + a.id + '"') : '') +
    secs.map(sc => tuile('🧺 ' + esc(sc.nom), money(secSolde(a.id, sc.id)), 'montant libre', '', 'sec_' + sc.id)).join('') +
    (pe ? tuile('🤝 Prêt ' + esc(pe.numero), money(EP.totalReste), EP.retard ? '<span class="neg">retard ' + money(EP.retard) + '</span>' : EP.prochaine ? 'prochaine : ' + fdate(EP.prochaine.date) : 'à jour', EP.retard ? 'neg' : '', 'prets') : '') + '</div>';
  const plus = '<details class="drop"><summary class="btn ghost">⋯</summary><div class="dropmenu">' + (can('adherents', 'modifier') ? btn('adh-edit', '✏️ Modifier la fiche', 'ghost', ' data-id="' + a.id + '"') : '') + (!E && can('cotisations', 'ajouter') ? btn('ep-ouvrir', '🏦 Ouvrir un compte épargne', 'ghost', ' data-id="' + a.id + '"') : '') + btn('exp', '📄 Relevé PDF', 'ghost', ' data-k="releve" data-f="pdf" data-id="' + a.id + '"') + btn('exp', '📊 Relevé Excel', 'ghost', ' data-k="releve" data-f="xlsx" data-id="' + a.id + '"') + btn('car-imprimer', '🖨 Imprimer son carnet', 'ghost', ' data-id="' + a.id + '"') + btn('adh-ecrire', '✉️ Écrire', 'ghost', ' data-id="' + a.id + '"') + '</div></details>';
  return head(esc(a.nom + ' ' + a.prenom), btn('adh-retour', '← Clients', 'ghost') + btn('car-point', '📲 Envoyer son point', 'ghost', ' data-id="' + a.id + '"') + plus, sous, PHOTOS[a.id] ? '<img src="' + PHOTOS[a.id] + '" alt="" style="width:54px;height:54px;border-radius:50%;object-fit:cover">' : esc(((a.prenom || '')[0] || '') + ((a.nom || '')[0] || ''))) +
    tuiles + tabs('fiche', ong) + body;
}
const peutCotiser = () => can('cotisations', 'ajouter') || (moduleOn('collecte') && can('collecte', 'ajouter'));
// Page du carnet affichée pour un client (par défaut : le mois en cours)
function pageAffichee(a) { const cur = cycleDe(a, today()).n; S.pageCar = S.pageCar || {}; const n = S.pageCar[a.id]; return n == null ? cur : n; }
function pagesExistantes(a) { const ns = new Set(epargneLignes(a.id).filter(c => !c.reprise).map(c => nLigne(a, c))); ns.add(cycleDe(a, today()).n); return [...ns].sort((x, y) => x - y); }
function carnetVue(a, s) {
  const cur = cycleDe(a, today()).n, n = pageAffichee(a), P = casesPage(a, n), b = P.b, mise = P.mise, t = today();
  const L = pagesExistantes(a), min = Math.min(L[0], cur), max = Math.max(L[L.length - 1], cur + 1);
  const cells = P.cases.map(c => { const plein = mise && c.montant >= mise, part = c.montant > 0 && !plein;
    return '<div class="cj ' + (plein ? 'ok' : part ? 'part' : 'vide') + '" title="' + (c.date ? 'Payé le ' + fdate(c.date) : 'Case vide') + '"><i>' + c.k + '</i><b>' + (plein ? fdate(c.date).slice(0, 5) : part ? nf(c.montant) : '') + '</b></div>'; }).join('');
  const peut = peutCotiser() && (!seulementSiens(me()) || a.collecteurId === me().id), arret = n === cur && cartesArretees(a, cur), E = epOuvert(a) ? soldeEp(a.id) : null;
  const nav = '<div class="row nowrap" style="gap:6px;align-items:center">' + '<button class="btn ghost small" data-act="car-page" data-id="' + a.id + '" data-n="' + (n - 1) + '"' + (n <= min ? ' disabled' : '') + ' aria-label="Page précédente">◀</button>' +
    '<select data-change="car-page" data-id="' + a.id + '" aria-label="Page du carnet">' + Array.from({ length: max - min + 1 }, (_, i) => min + i).reverse().map(k => opt(k, 'Page de ' + nomPage(cycleBornes(a, k).cle) + (k === cur ? ' (ce mois)' : ''), n)).join('') + '</select>' +
    '<button class="btn ghost small" data-act="car-page" data-id="' + a.id + '" data-n="' + (n + 1) + '"' + (n >= max ? ' disabled' : '') + ' aria-label="Page suivante">▶</button>' + (n !== cur ? btn('car-page', 'Ce mois', 'ghost small', ' data-id="' + a.id + '" data-n="' + cur + '"') : '') + '</div>';
  const cartesTxt = cartesCycle(a.id, n).map(k => esc(k.numero) + (k.stop ? ' (arrêtée)' : '')).join(', ');
  const coti = peut ? (arret ? '<div class="note row between"><span>⏹ Carte arrêtée : l’argent reste sur son compte tontine. Il peut le retirer ou le virer sur son épargne.</span><span class="row nowrap">' + (can('cotisations', 'ajouter') ? btn('tab', '💸 Retirer', 'ghost small', ' data-page="fiche" data-tab="retraits"') + btn('car-virer', '⇄ Virer vers l’épargne', 'ghost small', ' data-id="' + a.id + '"') : '') + cartesCycle(a.id, cur).filter(k => k.stop).slice(0, 1).map(k => btn('carte-stop', '▶ Reprendre ' + esc(k.numero), 'ghost small', ' data-id="' + k.id + '"')).join('') + btn('carte-new', '➕ Nouvelle carte', 'small', ' data-id="' + a.id + '"') + '</span></div>' :
    '<form class="row barreenc" data-form="car-cotiser" data-id="' + a.id + '"><input type="hidden" name="page" value="' + b.cle + '">' + inp('ccm', 'montant', mise || '', 'inputmode="numeric" aria-label="Montant reçu" style="max-width:140px"') +
    (E ? '<select name="source" aria-label="Payé avec">' + opt('especes', 'En espèces', '') + opt('epargne', 'Avec son épargne (' + money(E.dispo) + ')', '') + '</select>' : '') +
    (me().modele === 'collecteur' ? '' : '<select id="ccc" name="compteId" aria-label="Caisse" class="grow">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>') +
    '<button class="btn" type="submit">💰 ' + (n < cur ? 'Compléter cette page' : 'Encaisser') + '</button>' +
    (can('cotisations', 'ajouter') ? btn('tab', '💸 Retirer', 'ghost', ' data-page="fiche" data-tab="retraits"') + btn('car-virer', '⇄ Virer vers l’épargne', 'ghost', ' data-id="' + a.id + '"') : '') +
    '<details class="drop"><summary class="btn ghost">⋯</summary><div class="dropmenu">' + btn('carte-new', '➕ Nouveau carnet pour ce client', 'ghost', ' data-id="' + a.id + '"') + (can('cotisations', 'modifier') ? btn('car-mise', '✏️ Changer la mise', 'ghost', ' data-id="' + a.id + '"') : '') + cartesCycle(a.id, cur).filter(k => !k.stop).map(k => btn('carte-stop', '⏹ Arrêter la carte ' + esc(k.numero), 'ghost', ' data-id="' + k.id + '"')).join('') + (n === cur && cartesCycle(a.id, cur).length > 1 ? cartesCycle(a.id, cur).filter(k => !cotisCycle(a, b).length).map(k => btn('carte-annuler', '✕ Annuler la carte ' + esc(k.numero), 'ghost', ' data-id="' + k.id + '"')).join('') : '') + '</div></details></form>') : '';
  return '<div class="card stack"><div class="row between"><h2 style="margin:0">📒 Carnet · page de ' + nomPage(b.cle) + '</h2>' + nav + '</div>' +
    '<div class="small muted">Mise : <b>' + money(mise) + '</b> par jour' + (cartesTxt ? ' · carte' + (cartesCycle(a.id, n).length > 1 ? 's ' : ' ') + cartesTxt : '') + (can('cotisations', 'modifier') && peut ? ' · <button class="linkbtn" data-act="car-mise" data-id="' + a.id + '">changer</button>' : '') + '</div>' +
    carnetsBandeau(a, n) + '<div class="carnet c31">' + cells + '</div>' +
    '<div class="row between small"><span><b>' + P.pleines + '</b> case(s) remplie(s) sur ' + CASES + ' · versé sur cette page : <b>' + money(P.total) + '</b></span>' + (n < cur && P.pleines < CASES ? '<span class="muted">Les cases vides peuvent être complétées : le versement est daté du jour où il est payé.</span>' : '') + '</div>' +
    (P.surplus ? '<div class="small muted">' + money(P.surplus) + ' versés en plus des 31 cases sur cette page (ancien logiciel).</div>' : '') + coti + '</div>' + versementsPage(a, b) + annuleesClient(a.id, ['cotisation']);
}
// Carnets du client sur cette page (un client peut tenir plusieurs carnets : les mises s'additionnent)
function carnetsBandeau(a, n) {
  const L = cartesCycle(a.id, n), anciens = (DB.cartes || []).filter(k => k.adherentId === a.id && k.n === -1 && !k.annulee);
  if (L.length < 2 && !anciens.length) return '';
  return '<div class="carnets-bandeau">' + L.map((k, i) => '<span class="cpill' + (k.stop ? ' off' : '') + '"><b>Carnet ' + (i + 1) + '</b> n° ' + esc(k.numero) + ' · ' + money(k.mise) + '/jour' + (k.stop ? ' · arrêté' : '') + '</span>').join('') +
    (anciens.length ? '<span class="cpill soft" title="' + esc(anciens.map(k => 'n° ' + k.numero + ' · ' + money(k.mise) + '/jour').join(' — ')) + '">📁 ' + anciens.length + ' carnet(s) repris de l’ancien logiciel</span>' : '') +
    (peutCotiser() ? btn('carte-new', '➕ Nouveau carnet', 'ghost small', ' data-id="' + a.id + '"') : '') + '</div>';
}
// Versements d'une page : reçu, correction, suppression
function versementsPage(a, b) {
  const L = cotisCycle(a, b).slice().sort((x, y) => y.date.localeCompare(x.date) || (y.id > x.id ? 1 : -1)); if (!L.length) return '';
  return '<h2>Versements de cette page</h2><div class="tablebox"><table class="tmob"><thead><tr><th>Payé le</th><th class="r">Montant</th><th>Par</th><th class="noprint"></th></tr></thead><tbody>' +
    L.map(c => '<tr><td>' + fdate(c.date) + (c.viaEpargne ? ' ' + tag('avec l’épargne') : '') + (c.collecteurId && !cotEncaissee(c) ? ' ' + tag('chez le collecteur', 'o') : '') + '</td><td class="r"><b>' + money(c.montant) + '</b></td><td>' + esc(userName(c.userId)) + '</td><td class="noprint"><div class="row nowrap">' + btn('cot-recu', '🧾 Reçu', 'ghost small', ' data-id="' + c.id + '"') + (can('cotisations', 'modifier') && !c.viaEpargne ? btn('cot-edit', 'Corriger', 'ghost small', ' data-id="' + c.id + '"') : '') + btnAnnuler('cotisation', c.id, c) + '</div></td></tr>').join('') + '</tbody></table></div>';
}
const ETAT_CARTE = { encours: ['en cours', ''], pleine: ['pleine', 'g'], terminee: ['mois terminé', ''], arretee: ['arrêtée', 'o'] };
const TYPE_RETRAIT = { dispo: 'Retrait en espèces', anticipe: 'Retrait en espèces', virement: 'Viré sur le compte épargne', frais: 'Frais d’ouverture du compte épargne', pret: 'Remboursement du prêt', garantie: 'Garantie du prêt', interets: 'Intérêts (ancien)', pretTontine: 'Retiré avec le prêt sur tontine' };
function retraitsVue(a, s) {
  const pays = DB.paiements.filter(p => p.adherentId === a.id).sort((x, y) => y.date.localeCompare(x.date)), E = epOuvert(a);
  const form = can('cotisations', 'ajouter') ? '<form class="card stack" data-form="retrait" data-id="' + a.id + '"><h2 style="margin:0">Sortir de l’argent du compte tontine</h2><div class="small muted">Le client présente son carnet. Disponible : <b>' + money(s.dispo) + '</b>' + (s.attente ? ' · ' + money(s.attente) + ' attendent la remise du collecteur' : '') + (s.garantie ? ' · ' + money(s.garantie) + ' bloqués pour un prêt' : '') + '</div>' +
    '<div class="row">' + field('Montant', 'rmt', inp('rmt', 'montant', s.dispo || '', 'inputmode="numeric"')) + field('Date', 'rdt', '<input id="rdt" name="date" type="date" value="' + today() + '">') +
    field('Que faire de l’argent ?', 'rmo', '<select id="rmo" name="vers">' + opt('especes', 'Le remettre en espèces', '') + (E ? opt('epargne', 'Le virer sur son compte épargne', '') : '') + '</select>', 'grow') + field('Caisse (si espèces)', 'rcp', '<select id="rcp" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>', 'grow') + '</div>' +
    (E ? '' : '<div class="small muted">Pour garder son argent chez nous, il peut ouvrir un compte épargne : ' + btn('ep-ouvrir', '🏦 Ouvrir un compte épargne', 'ghost small', ' data-id="' + a.id + '"') + '</div>') +
    '<button class="btn" type="submit" style="align-self:flex-start">Valider</button></form>' : '';
  return form + '<h2>Déjà sorti du compte tontine</h2><div class="tablebox"><table><thead><tr><th>Date</th><th>Type</th><th class="r">Montant</th><th class="noprint"></th></tr></thead><tbody>' +
    (pays.map(p => '<tr><td>' + fdate(p.date) + '</td><td>' + esc(TYPE_RETRAIT[p.mode] || 'Retrait') + (p.motif && !['virement', 'frais'].includes(p.mode) ? '<div class="small muted">' + esc(p.motif) + '</div>' : '') + '</td><td class="r"><b>' + money(p.total) + '</b></td><td class="noprint"><div class="row nowrap">' + btn('pay-recu', 'Reçu', 'ghost small', ' data-id="' + p.id + '"') + (['dispo', 'virement', 'anticipe'].includes(p.mode) ? btnAnnuler('paiement', p.id, p) : '') + '</div></td></tr>').join('') || '<tr><td colspan="4" class="muted">Rien pour le moment.</td></tr>') + '</tbody></table></div>' + annuleesClient(a.id, ['paiement']);
}
const MOTIF_EP = { especes: 'Dépôt en espèces', virement: 'Venu du compte tontine', cotisation: 'Cotisations payées avec l’épargne', reprise: 'Solde repris de l’ancien logiciel', frais: 'Frais', garantie: 'Garantie du prêt', retenue: 'Garantie rendue', retrait: 'Retrait en espèces', mobile: 'Mobile money' };
function epargneVue(a) {
  const E = soldeEp(a.id), L = epLignes(a.id), M = can('cotisations', 'ajouter');
  let run = 0; const rows = L.map(x => { run += x.sens === 'depot' ? x.montant : -x.montant; return [x, run]; }).reverse().map(([x, r]) => '<tr><td>' + fdate(x.date) + '</td><td>' + esc(x.libelle || (x.sens === 'retrait' && x.motif === 'especes' ? 'Retrait en espèces' : MOTIF_EP[x.motif] || '')) + (x.collecteurId && !cotEncaissee(x) ? ' ' + tag('en attente', 'o') : '') + '</td><td class="r okc">' + (x.sens === 'depot' ? money(x.montant) : '') + '</td><td class="r neg">' + (x.sens === 'retrait' ? money(x.montant) : '') + '</td><td class="r"><b>' + money(r) + '</b></td><td class="noprint"><div class="row nowrap">' + btn('ep-recu', 'Reçu', 'ghost small', ' data-id="' + x.id + '"') + (x.motif === 'reprise' || x.pretId || ['garantie', 'retenue', 'frais'].includes(x.motif) ? '' : btnAnnuler('epargne', x.id, x)) + '</div></td></tr>').join('');
  const caisse = id => '<select id="' + id + '" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>';
  return kpis([[money(E.total), 'sur le compte épargne' + (a.numeroEpargne ? ' n° ' + esc(a.numeroEpargne) : ''), 'g'], [money(E.dispo), 'peut être retiré tout de suite'], E.garantie ? [money(E.garantie), 'bloqués en garantie d’un prêt', 'o'] : [fdate(a.epargneOuvert), 'ouvert le']]) +
    (M ? '<div class="grid2"><form class="card stack" data-form="ep-depot" data-id="' + a.id + '"><h2 style="margin:0">Déposer</h2><div class="row">' + field('Montant', 'edm', inp('edm', 'montant', '', 'inputmode="numeric"')) + field('Caisse', 'edc', caisse('edc'), 'grow') + '</div><button class="btn" type="submit" style="align-self:flex-start">💰 Déposer</button></form>' +
      '<form class="card stack" data-form="ep-retrait" data-id="' + a.id + '"><h2 style="margin:0">Retirer</h2><div class="row">' + field('Montant (dispo : ' + money(E.dispo) + ')', 'erm', inp('erm', 'montant', '', 'inputmode="numeric"')) + field('Caisse', 'erc', caisse('erc'), 'grow') + '</div><button class="btn ghost" type="submit" style="align-self:flex-start">💸 Retirer</button></form></div>' : '') +
    '<h2>Mouvements</h2><div class="tablebox"><table><thead><tr><th>Date</th><th>Opération</th><th class="r">Entrée</th><th class="r">Sortie</th><th class="r">Solde</th><th class="noprint"></th></tr></thead><tbody>' + (rows || '<tr><td colspan="6" class="muted">Aucun mouvement.</td></tr>') + '</tbody></table></div>' + annuleesClient(a.id, ['epargne']);
}
const MOTIFS = { vol: ['Volé', 'duplicata', 'Récépissé de plainte (commissariat ou gendarmerie)'], perte: ['Perdu', 'duplicata', 'Déclaration de perte ou déclaration sur l’honneur'], destruction: ['Détruit (incendie, inondation…)', 'duplicata', 'Déclaration du client'], deterioration: ['Abîmé (rapporté au bureau)', 'remplacement', 'Ancien carnet rapporté'], plein: ['Plein (toutes les pages utilisées)', 'renouvellement', 'Ancien carnet rapporté'] };
function carnetsVue(a) {
  const L = carnetsDe(a.id), dem = (DB.demandes || []).filter(d => d.adherentId === a.id && d.etat === 'attente');
  const etat = c => c.etat === 'actif' ? tag('En service', 'g') : c.etat === 'bloque' ? tag('Bloqué (vol déclaré)', 'r') : c.etat === 'archive' ? tag('Récupéré · archivé') : tag('Annulé le ' + fdate(c.annuleLe), 'r');
  const rows = L.map(c => '<tr><td><b>' + libCarnet(c) + '</b> <span class="small muted">(' + (c.type === 'origine' ? 'origine' : c.type === 'duplicata' ? 'duplicata n° ' + c.rang : c.type === 'remplacement' ? 'remplacement' : 'renouvellement') + ')</span></td><td>' + fdate(c.remis) + '</td><td>' + etat(c) + '</td><td>' + esc(c.motif ? (MOTIFS[c.motif] || [c.motif])[0] : c.type === 'origine' ? '—' : '') + '</td><td class="noprint">' + (c.etat === 'actif' ? btn('car-imprimer', '🖨 Imprimer', 'ghost small', ' data-id="' + a.id + '"') + btn('car-page1', 'Réimprimer la page 1', 'ghost small', ' data-id="' + a.id + '"') : '') + '</td></tr>').join('');
  return (dem.length ? '<div class="card" style="border-color:#F0CDBE;background:#FBF2EE">⏳ Demande en attente de la direction : ' + dem.map(d => esc(MOTIFS[d.motif][0]) + ' (le ' + fdate(d.date) + ', par ' + esc(userName(d.par)) + ')').join(', ') + (estDirecteur() ? ' ' + btn('dem-voir', 'Décider', 'small', ' data-id="' + dem[0].id + '"') : '') + '</div>' : '') +
    '<div class="row noprint" style="justify-content:flex-end">' + (can('adherents', 'modifier') && !dem.length ? btn('car-demande', '🧾 Carnet perdu, volé ou abîmé : demander un nouveau carnet', 'danger', ' data-id="' + a.id + '"') : '') + '</div>' +
    '<div class="tablebox"><table><thead><tr><th>Carnet</th><th>Remis le</th><th>État</th><th>Motif</th><th class="noprint">Actions</th></tr></thead><tbody>' + (rows || '<tr><td colspan="5" class="muted">Aucun carnet.</td></tr>') + '</tbody></table></div>' +
    '<div class="small muted">Le carnet virtuel fait foi : un carnet annulé ne permet plus aucune saisie. Si quelqu’un présente un carnet annulé, le scan de son QR code l’affiche en rouge.</div>';
}
function infosVue(a) {
  const tons = DB.tontines.filter(t => t.membres.includes(a.id));
  return '<div class="grid2"><div class="card"><h2>Identité</h2><div class="kv" style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:14px">' +
    [['Civilité', a.civilite], ['Nom et prénom', a.nom + ' ' + a.prenom], ['Matricule', a.matricule + (a.numeroAncien ? ' (anciens n° : ' + a.numeroAncien + ')' : '')], ['Comptes', epOuvert(a) ? 'Compte tontine + compte épargne (ouvert le ' + fdate(a.epargneOuvert) + ')' : 'Compte tontine seul'], ['Profession', a.profession || '—'], ['Catégorie', a.categorie], ['Téléphone', a.telephone], ['Personne à prévenir', a.prevenirNom ? a.prevenirNom + (a.prevenirLien ? ' (' + a.prevenirLien + ')' : '') + (a.prevenirTel ? ' · ' + a.prevenirTel : '') : '—'], ['E-mail', a.email || '—'], ['Adresse', a.adresse || '—'], ['Adhésion', fdate(a.dateAdhesion)], ['Ouverture du carnet', fdate(ouvertureDe(a))], ['N° compte épargne', a.numeroEpargne || '—'], ['Collecteur', a.collecteurId ? userName(a.collecteurId) : 'Au guichet'], ['Reçus envoyés par', (CANAUX.find(c => c[0] === (a.canal || 'whatsapp')) || [, ''])[1]]].map(([k, v]) => '<span class="muted">' + k + '</span><b>' + esc(v || '') + '</b>').join('') + '</div></div>' +
    '<div class="card"><h2>Tontines tournantes</h2>' + (tons.map(t => '<div class="li"><span>' + esc(t.nom) + '</span><span>cotisé ' + money(tontineCotise(t.id, a.id)) + ' · reçu ' + money(tontineRecu(t.id, a.id)) + '</span></div>').join('') || '<div class="muted">Aucune.</div>') + '</div></div>';
}

// ================= Fenêtres =================
function carnetModal(m) {
  const a = m.id ? adh(m.id) : null;
  if (m.type === 'carte-new') {
    const b = cycleDe(a, today()), nb = cartesCycle(a.id, b.n).filter(k => !k.stop).length;
    return '<form class="stack" data-form="carte-new" data-id="' + a.id + '"><h2>Nouveau carnet pour ' + esc(a.prenom + ' ' + a.nom) + '</h2><div class="small muted">' + (nb ? esc(a.prenom) + ' a déjà ' + nb + ' carnet(s) ce mois-ci (mise totale ' + money(miseDe(a, b.n)) + ' par jour). Le nouveau carnet reste sur la même fiche : sa mise s’ajoute à la mise du jour, sans créer de doublon.' : 'Le client commence (ou reprend) sa tontine journalière.') + '</div>' +
      '<div class="row">' + field('Mise par jour de ce carnet', 'kcm', inp('kcm', 'mise', miseStd(a, b.n), 'inputmode="numeric"')) + field('Commence', 'kcq', '<select id="kcq" name="quand"><option value="actuel">ce mois-ci (page de ' + nomPage(b.cle) + ')</option><option value="suivant">le mois prochain (page de ' + nomPage(cycleBornes(a, b.n + 1).cle) + ')</option></select>') + '</div>' +
      '<div class="row"><button class="btn" type="submit">Créer le carnet</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'car-mise') {
    const b = cycleDe(a, today());
    return '<form class="stack" data-form="car-mise" data-id="' + a.id + '"><h2>Changer la mise de ' + esc(a.prenom) + '</h2><div class="small muted">Mise actuelle : ' + money(miseDe(a, b.n)) + ' par jour.</div>' +
      '<div class="row">' + field('Nouvelle mise par jour', 'nmm', inp('nmm', 'mise', '', 'inputmode="numeric" placeholder="1 000"')) + field('À partir', 'nmq', '<select id="nmq" name="quand"><option value="suivant">de la page de ' + nomPage(cycleBornes(a, b.n + 1).cle) + '</option><option value="actuel">de cette page (' + nomPage(b.cle) + ')</option></select>', 'grow') + '</div>' +
      '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'ep-ouvrir') {
    const s = soldes(a.id), fr = ep().fraisEpargne || 0;
    return '<form class="stack" data-form="ep-ouvrir" data-id="' + a.id + '"><h2>Ouvrir un compte épargne · ' + esc(a.prenom + ' ' + a.nom) + '</h2><div class="small muted">Sur son compte épargne, le client dépose et retire quand il veut. Il peut aussi y virer l’argent de son carnet, et payer ses cotisations avec.</div>' +
      '<div class="row">' + field('Frais d’ouverture', 'eof', inp('eof', 'frais', fr, 'inputmode="numeric"')) + field('Frais payés', 'eop', '<select id="eop" name="paye">' + opt('especes', 'En espèces', '') + (s.dispo >= fr && fr > 0 ? opt('tontine', 'Pris sur son compte tontine (' + money(s.dispo) + ')', '') : '') + '</select>', 'grow') + field('Caisse', 'eoc', '<select id="eoc" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>', 'grow') + '</div>' +
      '<div class="row">' + field('Premier dépôt (facultatif)', 'eod', inp('eod', 'depot', '', 'inputmode="numeric" placeholder="0"')) + field('N° de compte (facultatif)', 'eon', inp('eon', 'numero', a.numeroEpargne || '')) + '</div>' +
      '<div class="row"><button class="btn" type="submit">Ouvrir le compte</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'car-virer') {
    const s = soldes(a.id);
    if (!epOuvert(a)) return '<div class="stack"><h2>Virer vers l’épargne</h2><div>' + esc(a.prenom) + ' n’a pas encore de compte épargne.</div><div class="row">' + (can('cotisations', 'ajouter') ? btn('ep-ouvrir', '🏦 Ouvrir un compte épargne', '', ' data-id="' + a.id + '"') : '') + btn('modal-close', 'Fermer', 'ghost') + '</div></div>';
    return '<form class="stack" data-form="retrait" data-id="' + a.id + '"><input type="hidden" name="vers" value="epargne"><h2>Virer du compte tontine vers le compte épargne</h2><div class="small muted">Disponible sur le compte tontine : <b>' + money(s.dispo) + '</b>. L’argent reste chez nous, sur son compte épargne.</div>' +
      '<div class="row">' + field('Montant', 'vrm', inp('vrm', 'montant', s.dispo || '', 'inputmode="numeric"')) + '</div><div class="row"><button class="btn" type="submit">Virer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'car-demande') {
    const mo = m.motif || 'perte', dupli = MOTIFS[mo][1] === 'duplicata';
    return '<form class="stack" data-form="car-demande" data-id="' + a.id + '"><h2>Nouveau carnet pour ' + esc(a.prenom + ' ' + a.nom) + '</h2>' +
      '<div class="row">' + field('Que s’est-il passé ?', 'dmo', '<select id="dmo" name="motif" data-change="dem-motif">' + Object.keys(MOTIFS).map(k => opt(k, MOTIFS[k][0], mo)).join('') + '</select>', 'grow') + field('Déclaré le', 'ddt', '<input id="ddt" name="date" type="date" value="' + today() + '">') + '</div>' +
      field('Ce que dit le client', 'dtx', '<textarea id="dtx" name="declaration" rows="2" style="height:auto;padding:8px" placeholder="Ex. : perdu au marché samedi"></textarea>') +
      '<label class="check"><input type="checkbox" name="piece"> Pièce d’identité présentée</label><label class="check"><input type="checkbox" name="justif"> ' + esc(MOTIFS[mo][2]) + '</label>' +
      (mo === 'vol' ? '<div class="note">Vol : le carnet actuel est <b>bloqué tout de suite</b>, avant même la décision du directeur. Personne ne peut plus encaisser dessus.</div>' : '') +
      '<div class="row">' + field(dupli ? 'Frais de duplicata' : 'Frais', 'dfr', inp('dfr', 'frais', mo === 'plein' ? 0 : ep().fraisDuplicata, 'inputmode="numeric"')) + field('Encaissés dans', 'dcp', '<select id="dcp" name="compteId">' + compteOptions('k1', c => !c.terrain) + '</select>', 'grow') + '</div>' +
      '<div class="small muted">On remettra : <b>' + (dupli ? 'un duplicata (filigrane rouge DUPLICATA)' : mo === 'plein' ? 'un nouveau carnet (renouvellement)' : 'un carnet de remplacement (l’ancien est récupéré)') + '</b>.' + (estDirecteur() ? ' Vous êtes directeur : le nouveau carnet est accordé tout de suite.' : ' La demande part au directeur.') + '</div>' +
      '<div class="row"><button class="btn" type="submit">' + (estDirecteur() ? 'Accorder et préparer le carnet' : 'Envoyer la demande au directeur') + '</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'dem-voir') {
    const d = DB.demandes.find(x => x.id === m.dem), c = adh(d.adherentId), s = soldes(c.id), b = cycleDe(c, today());
    const der = epargneLignes(c.id).slice(-1)[0], nbDup = carnetsDe(c.id).filter(x => x.type === 'duplicata').length, jrs = Math.round((new Date(b.au) - new Date(today())) / 864e5) + 1;
    const alertes = [nbDup ? nbDup + ' duplicata(s) déjà fait(s)' : '', d.par && DB.users.find(u => u.id === d.par && u.modele === 'collecteur') ? 'demande faite par un collecteur' : '', !d.piece ? 'pièce d’identité non présentée' : '', !d.justif ? 'justificatif non fourni' : ''].filter(Boolean);
    return '<div class="stack"><h2>Demande de nouveau carnet</h2><div class="kv" style="display:grid;grid-template-columns:auto 1fr;gap:5px 14px;font-size:14px"><span class="muted">Client</span><b>' + esc(c.nom + ' ' + c.prenom) + ' · ' + esc(c.matricule) + '</b><span class="muted">Motif</span><b>' + esc(MOTIFS[d.motif][0]) + '</b><span class="muted">Déclaré le</span><b>' + fdate(d.date) + '</b><span class="muted">Ce que dit le client</span><b>' + esc(d.declaration || '—') + '</b><span class="muted">Demandé par</span><b>' + esc(userName(d.par)) + '</b><span class="muted">Dernière cotisation</span><b>' + (der ? fdate(der.date) + ' · ' + money(der.montant) : '—') + '</b><span class="muted">Compte tontine</span><b>' + money(s.total) + '</b><span class="muted">Frais</span><b>' + money(d.frais) + '</b></div>' +
      (alertes.length ? '<div class="note">⚠️ À vérifier : ' + alertes.join(' · ') + '.</div>' : '<div class="small muted">Aucun signe d’alerte.</div>') +
      '<div class="row">' + btn('dem-accorder', '✔ Accorder', '', ' data-id="' + d.id + '"') + btn('dem-refuser', 'Refuser', 'ghost', ' data-id="' + d.id + '"') + btn('modal-close', 'Plus tard', 'ghost') + '</div></div>';
  }
  if (m.type === 'car-print') {
    const c = DB.carnets.find(x => x.id === m.car);
    return '<div class="stack"><h2>Imprimer le carnet ' + libCarnet(c) + '</h2><div class="small muted">Pages intérieures sur papier normal (A5) : la page 1 du titulaire avec son QR code, les pages de tontine, puis l’épargne et le prêt selon les réglages (Paramètres › Épargne et carnets), et la page des contacts. La couverture rigide est la même pour tous.</div>' +
      '<div class="row">' + field('Pages de tontine', 'cpn', '<select id="cpn">' + [12, 6, 3, 1, 0].map(n => opt(n, n ? n + ' page(s)' : 'Aucune (page 1 seule)', m.pages != null ? m.pages : 12)).join('') + '</select>') + '</div>' +
      '<div class="row">' + btn('car-pdf', '🖨 Créer le PDF', '', ' data-car="' + c.id + '"') + btn('modal-close', 'Fermer', 'ghost') + '</div></div>';
  }
  if (m.type === 'scan-res') return scanResultat(m);
  return '';
}
function scanResultat(m) {
  if (m.carnet) {
    const c = DB.carnets.find(x => x.id === m.carnet), a = adh(c.adherentId), rempl = carnetActif(a.id);
    const quoi = c.etat === 'bloque' ? 'déclaré volé : ne rien encaisser, prévenir le directeur' : c.etat === 'archive' ? 'récupéré par la structure' : 'déclaré ' + (MOTIFS[c.motif] ? MOTIFS[c.motif][0].toLowerCase() : 'annulé') + ' le ' + fdate(c.annuleLe);
    return '<div class="stack" style="text-align:center;border:2px solid #A33A0F;background:#FBF2EE;border-radius:14px;padding:18px"><div style="font-size:40px">⛔</div><b style="color:#8A2E0A;font-size:19px">Carnet ' + (c.etat === 'bloque' ? 'BLOQUÉ' : 'ANNULÉ') + '</b><div>' + libCarnet(c) + ' · ' + esc(a.nom + ' ' + a.prenom) + '</div><div class="small">Carnet ' + esc(quoi) + '.' + (rempl ? ' Remplacé par <b>' + libCarnet(rempl) + '</b>.' : '') + '</div><div class="small muted">Aucune cotisation ne peut être saisie sur ce carnet.</div>' +
      '<div class="row" style="justify-content:center">' + (rempl ? btn('scan-ouvrir', 'Ouvrir le carnet valable', '', ' data-id="' + a.id + '"') : '') + btn('scan-signaler', 'Signaler au directeur', 'ghost', ' data-car="' + c.id + '"') + btn('modal-close', 'Fermer', 'ghost') + '</div></div>';
  }
  if (m.autre) { const a = adh(m.autre);
    return '<div class="stack"><h2>⚠️ Ce client n’est pas sur votre liste</h2><div>' + esc(a.nom + ' ' + a.prenom) + ' (' + esc(a.matricule) + ') est suivi par ' + esc(a.collecteurId ? userName(a.collecteurId) : 'le guichet') + '.</div><div class="small muted">Vous ne pouvez pas encaisser pour lui. Prévenez le bureau si c’est une erreur.</div><div class="row">' + btn('modal-close', 'Fermer', 'ghost') + '</div></div>'; }
  if (m.badge) { const u = DB.users.find(x => x.id === m.badge), c = persCat(u.categorieId) || {};
    const r = u.modele === 'collecteur' ? collecteJour(u.id, today()) : null;
    return '<div class="stack" style="text-align:center"><div style="margin:0 auto">' + photoTag(u.id, initiales(u), 'big') + '</div><h2 style="margin:0">' + esc(u.prenom + ' ' + u.nom) + '</h2><div><span style="color:' + esc(c.couleur || '#333') + ';font-weight:700">' + esc(u.titre || u.poste || c.nom || '') + '</span> · ' + esc(u.matricule) + '</div>' +
      (u.actif ? '<div class="ok">✔ En service à ' + esc(DB.settings.nom) + '</div>' : '<div class="err">⛔ N’est plus en service : ne lui remettez pas d’argent.</div>') +
      (r ? '<div class="small">Aujourd’hui : collecté <b>' + money(r.collecte) + '</b> · versé <b>' + money(r.verse) + '</b> · reste à verser <b>' + money(Math.max(0, r.collecte - r.verse)) + '</b></div>' : '') +
      '<div class="row" style="justify-content:center">' + (r && u.actif && can('tresorerie', 'ajouter') ? btn('col-verser', 'Enregistrer son versement', '', ' data-id="' + u.id + '" data-m="' + Math.max(0, r.collecte - r.verse) + '"') : '') + btn('modal-close', 'Fermer', 'ghost') + '</div></div>'; }
  return '<div class="stack"><h2>Code non reconnu</h2><div class="small muted">' + esc(m.texte || '') + '</div><div class="row">' + btn('modal-close', 'Fermer', 'ghost') + '</div></div>';
}

// ================= Scanner (caméra du téléphone ou webcam), comme AcademiaGO =================
const Scanner = {
  ouvrir() {
    this.fermer(); const o = document.createElement('div'); o.id = 'scanov'; o.className = 'scanov';
    o.innerHTML = '<div class="scanbox"><div class="row between"><b style="font-size:17px">📷 Scanner un carnet ou un badge</b><button class="btn ghost small" id="scanx">Fermer</button></div><div class="scanvid"><video id="scanv" playsinline muted></video><div class="scancadre"></div></div><div class="small muted" id="scanmsg">Placez le QR code dans le cadre.</div><form id="scanf" class="row nowrap"><input id="scani" placeholder="ou tapez le n° du carnet (C-0001) ou le matricule (COL-001)" autocomplete="off"><button class="btn" type="submit">OK</button></form></div>';
    document.body.appendChild(o);
    o.querySelector('#scanx').onclick = () => this.fermer();
    o.querySelector('#scanf').onsubmit = e => { e.preventDefault(); const v = o.querySelector('#scani').value.trim(); if (v) { this.fermer(); traiterCode(v); } };
    const v = o.querySelector('#scanv'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { o.querySelector('#scanmsg').textContent = 'Caméra indisponible ici : tapez le numéro du carnet.'; return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(st => {
      this.st = st; v.srcObject = st; v.play();
      const boucle = () => {
        if (!this.st) return;
        if (v.readyState >= 2 && window.jsQR) { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' }); if (r && r.data) { this.fermer(); traiterCode(r.data); return; } }
        this.raf = requestAnimationFrame(boucle);
      }; boucle();
    }).catch(() => { o.querySelector('#scanmsg').textContent = 'Accès à la caméra refusé : autorisez-le, ou tapez le numéro du carnet.'; });
  },
  fermer() { if (this.st) this.st.getTracks().forEach(t => t.stop()); this.st = null; cancelAnimationFrame(this.raf); const o = document.getElementById('scanov'); if (o) o.remove(); }
};
function traiterCode(txt) {
  let t = String(txt).trim();
  if (/^SOLIDOR-B:/i.test(t) || /^[A-Z]{2,4}-\d{3}$/i.test(t)) { const mat = t.replace(/^SOLIDOR-B:/i, '').toUpperCase(); const u = DB.users.find(x => (x.matricule || '').toUpperCase() === mat); if (u) { audit('Badge scanné : ' + u.prenom + ' ' + u.nom); save(); return go({ modal: { type: 'scan-res', badge: u.id } }); } }
  t = t.replace(/^SOLIDOR:/i, '').toUpperCase();
  const c = (DB.carnets || []).find(x => x.code.toUpperCase() === t) || (/^C-\d+$/.test(t) ? (DB.carnets || []).find(x => x.numero === t && x.etat === 'actif') : null);
  if (!c) return go({ modal: { type: 'scan-res', texte: 'Ce code ne correspond à aucun carnet ni badge de ' + DB.settings.nom + ' : ' + txt } });
  if (c.etat !== 'actif') return go({ modal: { type: 'scan-res', carnet: c.id } });
  const a = adh(c.adherentId);
  if (seulementSiens(me()) && a.collecteurId !== me().id) return go({ modal: { type: 'scan-res', autre: a.id } });
  ouvrirFiche(a.id, 'carnet');
}
function ouvrirFiche(id, onglet) { if (S.page !== 'adherents') S.hist = (S.hist || []).concat([S.page]).slice(-20); S.tab.fiche = onglet || 'carnet'; S.tab.adherents = 'liste'; go({ page: 'adherents', ficheAdh: id, editAdh: null, modal: null }); }

// Résumé d'une journée (exports)
function miseStructureJour(d) { return DB.adherents.reduce((x, a) => x + commissionsDe(a, false).filter(p => p.date === d).reduce((y, p) => y + p.montant, 0), 0); }
function resumeJour(d) { const L = DB.cotisations.filter(c => !c.tontineId && !c.reprise && c.date === d), tot = L.reduce((x, c) => x + c.montant, 0), mise = miseStructureJour(d); return { nb: L.length, clients: new Set(L.map(c => c.adherentId)).size, tot, mise, net: tot - mise }; }

// ================= Carnets de tontine (impression groupée, couverture) =================
function carnetsTontineVue() {
  const cols = collecteurs(), q = S.f.cq || 'tous';
  return '<div class="card stack"><h2 style="margin:0">Imprimer des carnets</h2><div class="small muted">Pages intérieures (A5, papier normal) : page 1 du titulaire avec photo et QR code, puis les pages des cycles. Filigrane au nom de la structure dans le fond de chaque page.</div>' +
    '<div class="row" style="align-items:flex-end">' + field('Quels carnets ?', 'cqq', '<select id="cqq" data-change="cq">' + opt('tous', 'Tous les adhérents', q) + opt('nouveaux', 'Les nouveaux du mois', q) + cols.map(c => opt('col:' + c.id, 'Les clients de ' + c.prenom + ' ' + c.nom, q)).join('') + opt('guichet', 'Les clients du guichet', q) + '</select>', 'grow') +
    field('Pages de tontine', 'cqp', '<select id="cqp">' + [12, 6, 3, 1].map(n => opt(n, n + ' page(s)', 12)).join('') + '</select>') + btn('car-lot', '🖨 Créer le PDF des carnets') + '</div></div>' +
    '<div class="card row" style="align-items:center;gap:18px"><div class="covmini">' + couvertureSvg(true, 120) + '</div><div class="stack" style="gap:6px;flex:1"><b style="font-size:16px">Couverture rigide, la même pour tous</b><div class="small muted">Aucune information du client dessus : faites-la imprimer en série chez un imprimeur (carton 250 à 300 g, pelliculage mat), aux couleurs et au nom de la structure.</div><div class="row">' + btn('car-couv', '🖨 PDF de la couverture (recto et verso)', 'ghost') + '</div></div></div>';
}
function listeCarnetsLot() {
  const q = S.f.cq || 'tous', m = today().slice(0, 7);
  return DB.adherents.filter(a => q === 'tous' || (q === 'nouveaux' && (a.dateAdhesion || '').slice(0, 7) === m) || (q === 'guichet' && !a.collecteurId) || (q.startsWith('col:') && a.collecteurId === q.slice(4))).map(a => carnetActif(a.id)).filter(Boolean);
}

// ================= PDF : pages intérieures du carnet =================
function qrPdf(doc, txt, x, y, taille) {
  const q = qrcode(0, 'Q'); q.addData(txt); q.make(); const n = q.getModuleCount(), s = taille / n;
  doc.setFillColor(255, 255, 255); doc.rect(x - 1, y - 1, taille + 2, taille + 2, 'F'); doc.setFillColor(22, 33, 28);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) doc.rect(x + c * s, y + r * s, s + 0.02, s + 0.02, 'F');
}
function filigranePdf(doc, W, H, texte, rgb, taille, opacite, pasX, pasY) {
  doc.saveGraphicsState(); try { doc.setGState(new doc.GState({ opacity: opacite })); } catch (e) {}
  doc.setTextColor(...rgb); doc.setFont('helvetica', 'bold'); doc.setFontSize(taille);
  for (let y = -10; y < H + 40; y += pasY) for (let x = -40 + ((y / pasY) % 2) * pasX / 2; x < W + 20; x += pasX) doc.text(pdfTxt(texte), x, y, { angle: 28 });
  doc.restoreGraphicsState();
}
function fondCarnet(doc, c) {
  const W = 148, H = 210, s = DB.settings, f = (ep().filigrane || s.sigle || s.nom || '').toUpperCase();
  filigranePdf(doc, W, H, f, hexRgb(s.couleur), 13, 0.07, 62, 24);
  filigranePdf(doc, W, H, s.nom + ' · ' + libCarnet(c), hexRgb(s.couleur), 5, 0.14, 62, 24);
  if (c.type === 'duplicata') filigranePdf(doc, W, H, 'DUPLICATA', [163, 58, 15], 30, 0.11, 95, 46);
}
function enteteCarnet(doc, x, y) {
  const s = DB.settings, coul = hexRgb(s.couleur);
  if (PHOTOS.logo) { try { doc.addImage(PHOTOS.logo, 'PNG', x, y, 11, 11); } catch (e) {} } else { doc.setFillColor(...coul); doc.circle(x + 5.5, y + 5.5, 5.5, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.text(pdfTxt(s.sigle || ''), x + 5.5, y + 6.8, { align: 'center' }); }
  doc.setTextColor(22, 33, 28); doc.setFont('times', 'bold'); doc.setFontSize(12); doc.text(pdfTxt(s.nom), x + 14, y + 5);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(100); doc.text(pdfTxt(s.contacts || ''), x + 14, y + 9.5);
  doc.setDrawColor(201, 162, 39); doc.setLineWidth(0.6); doc.line(x, y + 13.5, 148 - x, y + 13.5);
}
function page1Carnet(doc, c) {
  const a = adh(c.adherentId), x = 12;
  fondCarnet(doc, c); enteteCarnet(doc, x, 12);
  doc.setTextColor(138, 109, 18); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(pdfTxt('I N F O R M A T I O N S   D U   T I T U L A I R E'), 74, 34, { align: 'center' });
  doc.setTextColor(18, 59, 44); doc.setFont('times', 'bold'); doc.setFontSize(19); doc.text(pdfTxt('Carnet N° ' + c.numero), 74, 44, { align: 'center' });
  let y = 48;
  if (c.type !== 'origine') { const lab = c.type === 'duplicata' ? 'DUPLICATA N° ' + c.rang + ' · DU ' + fdate(c.remis) : c.type === 'remplacement' ? 'REMPLACEMENT N° ' + c.rang + ' · DU ' + fdate(c.remis) : 'CARNET N° ' + (c.rang + 1) + ' · DU ' + fdate(c.remis);
    doc.setFillColor(...(c.type === 'duplicata' ? [163, 58, 15] : hexRgb(DB.settings.couleur))); doc.roundedRect(34, y, 80, 7, 3.5, 3.5, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(pdfTxt(lab), 74, y + 4.8, { align: 'center' }); y += 10; }
  y += 3;
  doc.setDrawColor(201, 162, 39); doc.setLineWidth(0.5); doc.roundedRect(x, y, 36, 44, 3, 3);
  if (PHOTOS[a.id]) { try { doc.addImage(PHOTOS[a.id], 'JPEG', x + 1.5, y + 1.5, 33, 41); } catch (e) {} } else { doc.setFillColor(230, 224, 210); doc.roundedRect(x + 1.5, y + 1.5, 33, 41, 2, 2, 'F'); doc.setTextColor(138, 130, 112); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(pdfTxt(((a.prenom || '')[0] || '') + ((a.nom || '')[0] || '')), x + 18, y + 26, { align: 'center' }); }
  qrPdf(doc, 'SOLIDOR:' + c.code, 82, y + 2, 34); doc.setTextColor(110); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(pdfTxt('Code du carnet, à scanner par le collecteur'), 99, y + 41, { align: 'center' });
  y += 52; doc.setFontSize(9);
  const tel = t => t ? '+' + (t.length === 8 ? '228 ' : '') + t : '';
  [['Nom et prénoms', a.nom + ' ' + a.prenom], ['Matricule', a.matricule], ['Profession', a.profession || ''], ['Téléphone', tel(a.telephone)], ['Quartier / adresse', a.adresse || ''], ['Personne à prévenir', a.prevenirNom ? a.prevenirNom + (a.prevenirLien ? ' (' + a.prevenirLien + ')' : '') + (a.prevenirTel ? ' · ' + tel(a.prevenirTel) : '') : ''], ['Date d’ouverture', fdate(ouvertureDe(a))], ['Collecteur', a.collecteurId ? userName(a.collecteurId) + ' · ' + ((DB.users.find(u => u.id === a.collecteurId) || {}).matricule || '') : 'Au guichet']].forEach(([k, v]) => {
    doc.setTextColor(106, 116, 110); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(k), x, y); doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.text(pdfTxt(v), x + 38, y);
    doc.setDrawColor(185, 178, 162); doc.setLineDashPattern([0.6, 0.8], 0); doc.line(x + 38, y + 1.5, 136, y + 1.5); doc.setLineDashPattern([], 0); y += 7.6; });
  if (c.type === 'duplicata' || c.type === 'remplacement') { const anc = DB.carnets.find(k => k.remplacePar === c.id);
    doc.setFillColor(251, 242, 238); doc.setDrawColor(240, 205, 190); doc.roundedRect(x, y, 124, 10, 2, 2, 'FD'); doc.setTextColor(138, 46, 10); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.text(pdfTxt('Remplace le carnet ' + (anc ? libCarnet(anc) : c.numero) + ', annulé le ' + fdate(c.remis) + '. ' + (c.type === 'duplicata' ? 'Duplicata accordé par la direction.' : 'Ancien carnet récupéré par la structure.')), x + 3, y + 6); y += 13; }
  doc.setDrawColor(150); doc.setLineWidth(0.3); doc.line(x, 192, 48, 192); doc.line(55, 192, 93, 192); doc.line(100, 192, 136, 192);
  doc.setTextColor(106, 116, 110); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(pdfTxt('Signature du titulaire'), 30, 197, { align: 'center' }); doc.text(pdfTxt('Signature du collecteur'), 74, 197, { align: 'center' }); doc.text(pdfTxt('Cachet et signature du DG'), 118, 197, { align: 'center' });
}
function pageCycle(doc, c) {
  const a = adh(c.adherentId), x = 12; fondCarnet(doc, c);
  doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Cycle n° ______', x, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(106, 116, 110); doc.text(pdfTxt(libCarnet(c) + ' · ' + a.nom + ' ' + a.prenom), 136, 16, { align: 'right' });
  doc.setTextColor(22, 33, 28); doc.setFontSize(9.5); doc.text('Du ____/____/________   au   ____/____/________', x, 24);
  doc.setFillColor(243, 237, 224); doc.roundedRect(x, 28, 124, 8, 2, 2, 'F'); doc.text(pdfTxt('Mise de ce cycle : ________________ ' + (DB.settings.devise || 'FCFA') + ' par jour'), x + 3, 33.4);
  const cw = 124 / 8, ch = 22, y0 = 40; doc.setLineWidth(0.25); doc.setDrawColor(150, 160, 155);
  for (let i = 0; i < 32; i++) { const cx = x + (i % 8) * cw, cy = y0 + Math.floor(i / 8) * ch;
    if (i === 31) { doc.setFillColor(243, 237, 224); doc.rect(cx, cy, cw, ch, 'FD'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(22, 33, 28); doc.text('Total', cx + 1.5, cy + 4); continue; }
    doc.rect(cx, cy, cw, ch); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(22, 33, 28); doc.text(String(i + 1), cx + 1.5, cy + 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(160); doc.text('__/__', cx + 1.5, cy + 9); doc.text('visa', cx + cw - 1.5, cy + ch - 1.5, { align: 'right' }); }
  doc.setDrawColor(22, 33, 28); doc.setLineWidth(0.6); doc.rect(x, y0, 124, ch * 4);
  doc.setTextColor(22, 33, 28); doc.setFontSize(9.5); doc.setFont('helvetica', 'bold'); doc.text(pdfTxt('Total cotisation :'), x, y0 + ch * 4 + 9); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt('________ × ________ = ______________ ' + (DB.settings.devise || 'FCFA')), x + 32, y0 + ch * 4 + 9);
  doc.text(pdfTxt('Retenue : ____________'), x, y0 + ch * 4 + 17); doc.text(pdfTxt('Placé sur l’épargne : ______________'), 136, y0 + ch * 4 + 17, { align: 'right' });
  doc.setDrawColor(150); doc.setLineWidth(0.3); doc.line(x, 192, 66, 192); doc.line(82, 192, 136, 192); doc.setTextColor(106, 116, 110); doc.setFontSize(8); doc.text(pdfTxt('Signature du membre'), 39, 197, { align: 'center' }); doc.text(pdfTxt('Signature du collecteur'), 109, 197, { align: 'center' });
}
// Section « Épargne » : mouvements écrits à la main
function pageEpargne(doc, c) {
  const a = adh(c.adherentId), x = 12; fondCarnet(doc, c);
  doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(pdfTxt('ÉPARGNE · MOUVEMENTS'), x, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(106, 116, 110); doc.text(pdfTxt(libCarnet(c) + ' · ' + a.nom + ' ' + a.prenom), 136, 16, { align: 'right' });
  doc.autoTable({ head: [['Date', 'Dépôt', 'Retrait', 'Solde', 'Visa']], body: Array.from({ length: 18 }, () => ['', '', '', '', '']), startY: 22, margin: { left: x, right: 12 }, theme: 'grid', styles: { fontSize: 8.5, minCellHeight: 8.2, lineColor: [150, 160, 155] }, headStyles: { fillColor: hexRgb(DB.settings.couleur) } });
  doc.setFontSize(8); doc.setTextColor(106, 116, 110); doc.text(pdfTxt('Ce qui vient de la tontine en fin de cycle est inscrit ici par le collecteur.'), x, 197);
}
// Dernière page : contacts et compte sur téléphone
function pageContacts(doc, c) {
  const s = DB.settings, x = 12; fondCarnet(doc, c); enteteCarnet(doc, x, 12);
  doc.setTextColor(22, 33, 28); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(pdfTxt('Nous contacter'), x, 40);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); let y = 48; [s.nom, s.contacts || '', s.email ? 'E-mail : ' + s.email : ''].filter(Boolean).forEach(l => { doc.text(doc.splitTextToSize(pdfTxt(l), 124), x, y); y += 7; });
  const lien = s.lienClient || '';
  if (lien) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(pdfTxt('Votre compte sur téléphone'), x, y + 10); qrPdf(doc, lien, x, y + 15, 36); doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    doc.text(doc.splitTextToSize(pdfTxt('Scannez ce code pour voir vos cotisations, vos soldes, votre prêt et vos reçus. Lien : ' + lien), 78), x + 42, y + 20); y += 58; }
  doc.setFillColor(255, 248, 230); doc.setDrawColor(240, 223, 176); doc.roundedRect(x, y + 6, 124, 22, 3, 3, 'FD'); doc.setTextColor(107, 74, 14); doc.setFontSize(9.5);
  doc.text(doc.splitTextToSize(pdfTxt('Conseil de sécurité : ne remettez votre argent qu’à un collecteur qui porte son badge, et demandez toujours votre reçu.'), 116), x + 4, y + 14);
}
const carSet = () => Object.assign({}, CARNET0, DB.settings.carnet || {});
// Carnet en sections : tontine, épargne, prêt (selon le client ou toutes, au choix de la structure)
function carnetsPdf(liste, pages, nom, page1Seule) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a5' }); let first = true; const K = carSet();
  liste.forEach(c => { if (!first) doc.addPage(); first = false; page1Carnet(doc, c); if (page1Seule) return;
    const a = adh(c.adherentId) || {}, complet = K.mode === 'complet';
    for (let i = 0; i < (pages != null ? pages : K.pagesTontine); i++) { doc.addPage(); pageCycle(doc, c); }
    if (complet || a.typeCompte !== 'tontine') for (let i = 0; i < (+K.pagesEpargne || 0); i++) { doc.addPage(); pageEpargne(doc, c); }
    const pr = (DB.prets || []).filter(p => p.adherentId === a.id && p.statut !== 'solde');
    if (pr.length) pr.forEach(p => { for (let i = 0; i < Math.max(1, Math.ceil(p.echeances.length / 14)); i++) { doc.addPage(); pagePret(doc, c, p, p.echeances.slice(i * 14, (i + 1) * 14), i === 0); } });
    else if (complet) for (let i = 0; i < (+K.pagesPret || 0); i++) { doc.addPage(); pagePret(doc, c, null, [], i === 0); }
    doc.addPage(); pageContacts(doc, c); });
  doc.save(nom + '_' + today() + '.pdf');
}
function carnetParamsVue() {
  const K = carSet(), R = (k, v, t, d) => '<label class="opt' + (K[k] === v ? ' on' : '') + '"><input type="radio" name="car_' + k + '" value="' + v + '" data-change="car-param" data-k="' + k + '"' + (K[k] === v ? ' checked' : '') + '><span><b>' + t + '</b>' + (d ? '<div class="small muted">' + d + '</div>' : '') + '</span></label>';
  const N = (k, l) => field(l, 'cp' + k, '<input id="cp' + k + '" value="' + esc(K[k]) + '" data-change="car-param" data-k="' + k + '" inputmode="numeric">');
  return '<h3>Sections du carnet</h3>' + R('mode', 'carte', 'Carnet à la carte', 'On imprime seulement ce dont le client a besoin : tontine (+ épargne pour un compte complet). S’il demande un prêt, on imprime un feuillet Prêt à ajouter (même numéro, même QR code).') + R('mode', 'complet', 'Carnet complet', 'Les 3 sections (tontine, épargne, prêt) dans tous les carnets.') +
    '<div class="row">' + N('pagesTontine', 'Pages de tontine') + N('pagesEpargne', 'Pages d’épargne') + N('pagesPret', 'Pages de prêt') + '</div>' +
    '<h3>Couverture</h3>' + R('couverture', 'vierge', 'Couverture vierge', 'Rien du client sur la couverture.') + R('couverture', 'lignes', 'Couverture avec lignes à remplir', 'N° carnet, nom, prénoms et quartier, écrits à la main.') +
    '<div class="small muted">La case « Mise » des pages de tontine est laissée vide : le collecteur l’écrit à la main à chaque cycle.</div>';
}

// ================= Couverture rigide (SVG, puis PDF) =================
function guillocheSvg(cx, cy, R, r, d, n, col, op, w) {
  let p = ''; const st = 1400; for (let i = 0; i <= st; i++) { const t = 2 * Math.PI * n * i / st; p += (cx + (R - r) * Math.cos(t) + d * Math.cos((R - r) / r * t)).toFixed(1) + ',' + (cy + (R - r) * Math.sin(t) - d * Math.sin((R - r) / r * t)).toFixed(1) + ' '; }
  return '<polyline points="' + p + '" fill="none" stroke="' + col + '" stroke-opacity="' + op + '" stroke-width="' + (w || 0.6) + '"/>';
}
function vaguesSvg(W, H, col, op, k) { let o = ''; for (let j = 0; j < k; j++) { const y0 = j * H / k; let p = ''; for (let i = 0; i <= W; i += 4) p += i + ',' + (y0 + 6 * Math.sin(i / 22 + j * .5) + 4 * Math.sin(i / 9 + j)).toFixed(1) + ' '; o += '<polyline points="' + p + '" fill="none" stroke="' + col + '" stroke-opacity="' + op + '" stroke-width=".6"/>'; } return o; }
function fonceDe(hex) { const [r, g, b] = hexRgb(hex); return 'rgb(' + Math.round(r * .55) + ',' + Math.round(g * .55) + ',' + Math.round(b * .55) + ')'; }
function couvertureSvg(recto, largeur) {
  const W = 444, H = 630, s = DB.settings, fond = fonceDe(s.couleur), or = '#C9A227', micro = (s.nom + ' · CARNET DE TONTINE · ').toUpperCase().repeat(12), e = x => esc(String(x || ''));
  const logo = PHOTOS.logo ? '<image href="' + PHOTOS.logo + '" x="-46" y="-46" width="92" height="92" preserveAspectRatio="xMidYMid meet"/>' : '<text x="0" y="11" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="32" fill="' + fond + '">' + e(s.sigle) + '</text>';
  let g = '<rect width="' + W + '" height="' + H + '" fill="' + fond + '"/>' + vaguesSvg(W, H, or, recto ? .18 : .14, 40);
  g += recto ? guillocheSvg(W / 2, 265, 140, 43, 72, 43, or, .55) + guillocheSvg(W / 2, 265, 106, 27, 46, 27, '#E9D58C', .45, .5) : guillocheSvg(W / 2, H / 2 - 30, 120, 37, 62, 37, or, .22);
  g += '<rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="8" fill="none" stroke="' + or + '" stroke-width="2"/><rect x="18" y="18" width="' + (W - 36) + '" height="' + (H - 36) + '" rx="6" fill="none" stroke="' + or + '" stroke-opacity=".5"/>';
  g += '<defs><path id="fr' + (recto ? 1 : 0) + '" d="M14,14 H' + (W - 14) + ' V' + (H - 14) + ' H14 Z"/></defs><text font-family="Arial" font-size="5.2" fill="' + or + '" letter-spacing=".6"><textPath href="#fr' + (recto ? 1 : 0) + '">' + e(micro + micro) + '</textPath></text>';
  if (recto) g += '<text x="' + W / 2 + '" y="78" text-anchor="middle" font-family="Arial" font-weight="600" font-size="11" letter-spacing="4" fill="#F3E6B3">ÉPARGNE · TONTINE · COLLECTE</text><text x="' + W / 2 + '" y="112" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="' + (s.nom.length > 26 ? 19 : 24) + '" fill="#fff">' + e(s.nom) + '</text>' +
    '<g transform="translate(' + W / 2 + ',265)"><circle r="60" fill="#FBF6E6" stroke="' + or + '" stroke-width="3"/><clipPath id="cl1"><circle r="56"/></clipPath><g clip-path="url(#cl1)">' + logo + '</g></g>' +
    '<text x="' + W / 2 + '" y="458" text-anchor="middle" font-family="Arial" font-weight="700" font-size="13" letter-spacing="7" fill="' + or + '">CARNET DE</text><text x="' + W / 2 + '" y="508" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="46" letter-spacing="2" fill="#fff">TONTINE</text><rect x="' + (W / 2 - 60) + '" y="524" width="120" height="2" fill="' + or + '"/>' +
    (carSet().couverture === 'lignes' ? ['N° Carnet', 'Nom', 'Prénoms', 'Quartier'].map((l, i) => '<text x="56" y="' + (552 + i * 17) + '" font-family="Arial" font-size="11" fill="#F3E6B3">' + l + ' :</text><line x1="' + (l.length > 6 ? 128 : 102) + '" x2="388" y1="' + (552 + i * 17) + '" y2="' + (552 + i * 17) + '" stroke="' + or + '" stroke-dasharray="2 3"/>').join('') :
    '<text x="' + W / 2 + '" y="592" text-anchor="middle" font-family="Arial" font-weight="600" font-size="11" letter-spacing="3" fill="' + or + '">' + e((s.contacts || '').toUpperCase()) + '</text>');
  else g += '<g transform="translate(' + W / 2 + ',257)"><circle r="37" fill="#FBF6E6" stroke="' + or + '" stroke-width="2"/><g transform="scale(.6)"><clipPath id="cl0"><circle r="58"/></clipPath><g clip-path="url(#cl0)">' + logo + '</g></g></g>' +
    '<text x="' + W / 2 + '" y="488" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="15" fill="#fff">Carnet personnel</text><text x="' + W / 2 + '" y="514" text-anchor="middle" font-family="Arial" font-size="13" fill="#EFE6C6">En cas de perte, merci de le rapporter ou d’appeler</text>' +
    '<text x="' + W / 2 + '" y="536" text-anchor="middle" font-family="Arial" font-weight="700" font-size="13" fill="#F3E6B3">' + e(s.nom) + '</text><text x="' + W / 2 + '" y="556" text-anchor="middle" font-family="Arial" font-size="12" fill="#EFE6C6">' + e(s.contacts || '') + '</text>' +
    '<text x="' + W / 2 + '" y="586" text-anchor="middle" font-family="Arial" font-size="10" letter-spacing="2" fill="' + or + '">ÉPARGNER AUJOURD’HUI · RÉUSSIR DEMAIN</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '"' + (largeur ? ' width="' + largeur + '"' : '') + '>' + g + '</svg>';
}
function svgVersImage(svg, w, h) {
  return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/jpeg', 0.95)); }; im.onerror = ko; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}
async function couverturePdf() {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  doc.addImage(await svgVersImage(couvertureSvg(true), 1748, 2480), 'JPEG', 0, 0, 148, 210); doc.addPage();
  doc.addImage(await svgVersImage(couvertureSvg(false), 1748, 2480), 'JPEG', 0, 0, 148, 210);
  doc.save('couverture_carnet_' + today() + '.pdf');
}

// ================= Badges du personnel (comme AcademiaGO : A4, 9 par page) =================
const BADGE_CSS = `.bd{width:260px;height:410px;border-radius:16px;background:#fcf8f0;box-shadow:0 5px 16px rgba(58,44,38,.22);position:relative;overflow:hidden;border:1px solid #d9c9ad;text-align:center;font:14px 'Segoe UI',Arial,sans-serif;color:#2b211c;box-sizing:border-box;flex:none}
.bd *{box-sizing:border-box}.bd .hole{position:absolute;top:8px;left:50%;margin-left:-22px;width:44px;height:9px;border-radius:9px;background:#efe6d6;box-shadow:inset 0 1px 3px rgba(0,0,0,.3);z-index:2}
.bd .tp{background:var(--c1);color:#fff;height:88px;padding:26px 14px 0;display:flex;align-items:center;gap:8px;text-align:left}.bd .tp b{display:block;font-size:13px;line-height:1.15}.bd .tp small{font-size:10px;opacity:.85}
.bd .lg{width:34px;height:34px;border-radius:9px;background:#fff;display:grid;place-items:center;font-weight:800;color:var(--c1);overflow:hidden;flex:none;font-size:11px}.bd .lg img{max-width:100%;max-height:100%}
.bd .ph{width:112px;height:136px;margin:16px auto 10px;border-radius:12px;border:3px solid #fff;box-shadow:0 0 0 1px #d9c9ad;background:#e9dfc9 center 20%/cover;display:grid;place-items:center;font-weight:800;font-size:30px;color:#8a7a62}
.bd .nm{font-weight:800;font-size:16px;line-height:1.15;padding:0 12px}.bd .ft{color:#6b5d50;font-size:12.5px;margin-top:3px;padding:0 10px}
.bd .ct{position:absolute;left:0;right:0;bottom:0;height:34px;background:var(--c2);color:#fff;font-weight:800;letter-spacing:.14em;font-size:13px;display:grid;place-items:center;text-transform:uppercase}
.bd .qr{position:absolute;left:14px;bottom:46px;width:66px;height:66px;background:#fff;padding:3px;border-radius:8px;border:1px solid #d9c9ad}.bd .qr svg{width:100%;height:100%}
.bd .mt{position:absolute;right:14px;bottom:70px;font-size:12px;font-weight:700;color:#4a3d34}
.bd.vs .top{height:10px;background:var(--c1)}.bd.vs .vl{padding:8px 16px 0;font-size:12px;text-align:left}.bd.vs .vl b{color:#7d6e5f;font-size:10px;text-transform:uppercase;display:block;margin-top:5px}
.bd.vs .free{margin:12px 16px 0;border:2px dashed #d9c9ad;border-radius:10px;min-height:140px;padding:10px 12px;font-size:12px;line-height:1.45;white-space:pre-wrap;color:#4a3d34;text-align:left}
.bd.vs .sd{position:absolute;left:60px;right:12px;bottom:12px;text-align:center}.bd.vs .sd small{display:block;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#7d6e5f}.bd.vs .sd .zn{height:96px}.bd.vs .sd b{font-size:12.5px}`;
const qrSvgTxt = t => { try { const q = qrcode(0, 'Q'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) { return ''; } };
const directeurNom = () => { const d = DB.users.find(u => u.modele === 'directeur' && u.actif); return d ? d.prenom + ' ' + d.nom : ''; };
function badgeRecto(u) {
  const c = persCat(u.categorieId) || { couleur: '#16211C', nom: '' }, s = DB.settings, chef = u.modele === 'directeur', ph = PHOTOS[u.id];
  return '<div class="bd" style="--c1:' + c.couleur + ';--c2:' + c.couleur + '"><div class="hole"></div><div class="tp"><div class="lg">' + (PHOTOS.logo ? '<img src="' + PHOTOS.logo + '">' : esc(s.sigle || '')) + '</div><div style="flex:1"><b>' + esc(s.nom) + '</b><small>Valable jusqu’au ' + fdate(S.f.bval || ((+today().slice(0, 4) + 1) + '-12-31')) + '</small></div></div>' +
    '<div class="ph" style="' + (ph ? 'background-image:url(' + ph + ')' : '') + '">' + (ph ? '' : esc(initiales(u).toUpperCase())) + '</div><div class="nm">' + esc(u.nom + ' ' + u.prenom) + '</div><div class="ft">' + esc(u.titre || u.poste || '') + '</div>' +
    '<div class="qr">' + qrSvgTxt('SOLIDOR-B:' + u.matricule) + '</div><div class="mt">N° ' + esc(u.matricule) + '</div>' + (chef ? '<div class="ct" style="background:#c9971c;font-size:10.5px;letter-spacing:.06em">★ DIRECTION · ' + esc((u.titre || 'Directeur').toUpperCase()) + ' ★</div>' : '<div class="ct">' + esc(c.nom) + '</div>') + '</div>';
}
function badgeVerso(u) {
  const c = persCat(u.categorieId) || { couleur: '#16211C' }, s = DB.settings, chef = u.modele === 'directeur';
  const texte = (u.modele === 'collecteur' ? s.badgeTexteCol : s.badgeTexte) || (u.modele === 'collecteur' ? 'Ce collecteur est autorisé à recevoir vos cotisations. Exigez toujours votre reçu.\nScannez le QR code au recto : vous verrez s’il est bien en service.' : 'Badge personnel, à porter de façon visible.\nEn cas de perte, prévenir la direction : ' + (s.contacts || ''));
  return '<div class="bd vs" style="--c1:' + c.couleur + ';--c2:' + c.couleur + '"><div class="top"></div>' + (u.telephone ? '<div class="vl"><b>Téléphone</b>' + esc(telAffiche(u.telephone)) + '</div>' : '') + '<div class="free"' + (chef ? ' style="min-height:240px"' : '') + '>' + esc(texte) + '</div>' +
    (chef ? '<div style="position:absolute;left:16px;right:16px;bottom:14px;text-align:center;font-size:12.5px;color:#4a3d34;border-top:1.5px solid #c9971c;padding-top:10px"><b>' + esc(u.titre || 'Directeur') + '</b><br>' + esc(s.nom) + '</div>' : '<div class="sd"><small>Le Directeur</small><div class="zn"></div><b>' + esc(directeurNom()) + '</b></div>') + '</div>';
}
function badgesVue() {
  const C = persCats(), cat = S.f.bcat || '', L = DB.users.filter(u => u.actif && (!cat || u.categorieId === cat)).sort((a, b) => (a.matricule || '').localeCompare(b.matricule || ''));
  const sel = S.bsel && S.bselCat === cat ? S.bsel : Object.fromEntries(L.map(u => [u.id, 1]));
  const d1 = L[0];
  return '<div class="card stack"><div class="row" style="align-items:flex-end">' + field('Qui ?', 'bcat', '<select id="bcat" data-change="bcat">' + opt('', 'Tout le personnel', cat) + C.map(c => opt(c.id, c.nom, cat)).join('') + '</select>', 'grow') +
    field('Valable jusqu’au', 'bval', '<input id="bval" type="date" data-change="bval" value="' + (S.f.bval || ((+today().slice(0, 4) + 1) + '-12-31')) + '">') + btn('badges-imprimer', '🖨 Imprimer la sélection (A4, 9 badges par page)') + '</div></div>' +
    (estDirecteur() ? '<div class="card stack"><h2 style="margin:0">Couleur du badge par catégorie</h2><div class="row">' + C.map(c => '<div class="field" style="min-width:110px"><label>' + esc(c.nom) + '</label><input type="color" data-change="bcoul" data-id="' + c.id + '" value="' + esc(c.couleur) + '" style="width:54px;height:34px;padding:1px"></div>').join('') + '</div>' +
      '<div class="row"><div class="field grow"><label>Texte au verso (collecteurs)</label><textarea rows="2" data-change="btexte" data-k="badgeTexteCol" style="height:auto;padding:8px" placeholder="Ce collecteur est autorisé à recevoir vos cotisations…">' + esc(DB.settings.badgeTexteCol || '') + '</textarea></div><div class="field grow"><label>Texte au verso (autres)</label><textarea rows="2" data-change="btexte" data-k="badgeTexte" style="height:auto;padding:8px" placeholder="Badge personnel, à porter de façon visible…">' + esc(DB.settings.badgeTexte || '') + '</textarea></div></div></div>' : '') +
    '<style>' + BADGE_CSS + '</style><div class="row" style="gap:18px;align-items:flex-start;overflow-x:auto;padding-bottom:6px">' + (d1 ? badgeRecto(d1) + badgeVerso(d1) + L.slice(1, 3).map(badgeRecto).join('') : '<div class="muted">Personne dans cette catégorie.</div>') + '</div>' +
    (L.length ? '<div class="tablebox"><table><thead><tr><th><input type="checkbox" data-change="bsel-tout" ' + (L.every(u => sel[u.id]) ? 'checked' : '') + '></th><th>Nom</th><th>Catégorie · matricule</th><th class="noprint"></th></tr></thead><tbody>' +
      L.map(u => '<tr><td><input type="checkbox" data-change="bsel" data-id="' + u.id + '" ' + (sel[u.id] ? 'checked' : '') + '></td><td><b>' + esc(u.nom + ' ' + u.prenom) + '</b></td><td>' + esc((persCat(u.categorieId) || {}).nom || '') + ' · ' + esc(u.matricule || '') + '</td><td class="noprint">' + btn('badge-un', 'Imprimer son badge', 'ghost small', ' data-id="' + u.id + '"') + '</td></tr>').join('') + '</tbody></table></div>' : '');
}
function imprimerBadges(gens) {
  const W = 260, H = 410, z = 0.785, par = 9, pages = [];
  for (let i = 0; i < gens.length; i += par) { const g = gens.slice(i, i + par); pages.push(g.map(badgeRecto)); pages.push(g.map(badgeVerso).reduce((acc, v, k) => { const ligne = Math.floor(k / 3), col = k % 3; acc[ligne * 3 + (2 - col)] = v; return acc; }, []).map(v => v || '<div class="bd" style="visibility:hidden"></div>')); }
  const f = window.open('', '_blank'); if (!f) return fail('La fenêtre d’impression a été bloquée par le navigateur.');
  f.document.write('<html><head><meta charset="UTF-8"><title>Badges · ' + esc(DB.settings.nom) + '</title><style>' + BADGE_CSS + '@page{size:A4;margin:8mm}body{margin:0;font-family:Arial}.pg{display:grid;grid-template-columns:repeat(3,' + W * z + 'px);gap:6mm 5mm;justify-content:center;page-break-after:always;padding-top:4mm}.cell{width:' + W * z + 'px;height:' + H * z + 'px;outline:1px dashed #bbb;outline-offset:2px}.cell>.bd{transform:scale(' + z + ');transform-origin:0 0;box-shadow:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' +
    pages.map(p => '<div class="pg">' + p.map(x => '<div class="cell">' + x + '</div>').join('') + '</div>').join('') + '<script>setTimeout(()=>print(),400)<\/script></body></html>');
  f.document.close();
}

// ================= Actions =================
const adhParId = el => adh(el.dataset.id);
// Encaisse des cotisations : parts = [[page, montant]]. Avec l'épargne : rien n'entre en caisse (l'argent y est déjà).
function encaisserJours(a, parts, montant0, compteId, opts) {
  opts = opts || {}; const u = me(), col = u.modele === 'collecteur', terrain = DB.comptes.find(c => c.terrain && c.actif);
  const viaEp = !!opts.viaEpargne, cpt = viaEp ? null : col ? (terrain || DB.comptes[0]).id : (compteId || caissePrincipale()); const ids = [], cur = moisCle(today());
  parts.forEach(jj => { const k = Array.isArray(jj) ? jj[0] : moisCle(jj), montant = Array.isArray(jj) ? jj[1] : montant0; const c = Object.assign({ id: uid('c'), adherentId: a.id, montant, paye: 0, date: today(), page: k, compteId: cpt, tontineId: null, collecteurId: col && !viaEp ? u.id : null, userId: u.id }, opts);
    DB.cotisations.push(c); ids.push(c.id);
    if (cpt) addOp({ compteId: cpt, sens: 'entree', montant, date: c.date, libelle: 'Cotisation · ' + adhName(a.id) + (k !== cur ? ' (carnet de ' + nomPage(k) + ')' : ''), categorie: 'cotisation', origine: { m: 'cotisation', id: c.id }, tiers: a.id }); });
  return ids.map(id => DB.cotisations.find(c => c.id === id));
}
// Reçu de cotisation : pages et cases remplies, solde du compte tontine (jamais la part de la structure)
function recuJours(a, L, titre) {
  const tot = L.reduce((x, c) => x + c.montant, 0), s = soldes(a.id), pages = [...new Set(L.map(pageCle))];
  const detail = pages.map(k => { const P = casesPage(a, pageDe(a, k).n); return 'Carnet de ' + nomPage(k) + ' : ' + P.pleines + ' case(s) sur ' + CASES; }).join(' · ') + (L.some(c => c.viaEpargne) ? ' · payé avec le compte épargne' : '');
  return { adhId: a.id, numero: L[0].id.slice(-6).toUpperCase(), date: today(), titre, membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: tot, detail, solde: s.total, bloque: s.bloque, dispo: s.dispo, tel: a.telephone };
}
function recuEp(a, x) { const E = soldeEp(a.id); return { adhId: a.id, numero: x.id.slice(-6).toUpperCase(), date: x.date, titre: x.sens === 'depot' ? 'Compte épargne · ' + (MOTIF_EP[x.motif] || 'Dépôt') : 'Compte épargne · retrait', membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: x.montant, detail: x.libelle || '', solde: E.total, tel: a.telephone }; }
Object.assign(Click, {
  'adh-retour': () => go({ ficheAdh: null }),

  'car-mise': el => go({ modal: { type: 'car-mise', id: el.dataset.id } }),
  'carte-new': el => go({ modal: { type: 'carte-new', id: el.dataset.id } }),
  'carte-stop': el => { if (!peutCotiser()) return fail(DENIED); const k = DB.cartes.find(x => x.id === el.dataset.id); k.stop = !k.stop; k.stopLe = k.stop ? today() : null; audit('Carte ' + k.numero + (k.stop ? ' arrêtée' : ' reprise') + ' · ' + adhName(k.adherentId)); done(k.stop ? 'Carte ' + k.numero + ' arrêtée. L’argent reste sur le compte tontine : retrait ou virement possible tout de suite.' : 'La carte ' + k.numero + ' reprend.'); },
  'car-page': el => { const a = adhParId(el); S.pageCar = S.pageCar || {}; S.pageCar[a.id] = +el.dataset.n; if (el.dataset.go) S.tab.fiche = 'carnet'; render(); },
  'ep-ouvrir': el => { if (!guard('cotisations', 'ajouter')) return; go({ modal: { type: 'ep-ouvrir', id: el.dataset.id } }); },
  'car-virer': el => go({ modal: { type: 'car-virer', id: el.dataset.id } }),
  'ep-recu': el => { const x = (DB.epargnes || []).find(y => y.id === el.dataset.id); if (x) { openRecu(recuEp(adh(x.adherentId), x)); go(); } },
  'carte-annuler': el => { if (!peutCotiser()) return fail(DENIED); const k = DB.cartes.find(x => x.id === el.dataset.id); confirmOr('Annuler la carte ' + k.numero + ' ?', () => { k.annulee = true; audit('Carte ' + k.numero + ' annulée'); done('Carte annulée.'); }); },
  'car-point': async el => { const a = adhParId(el); const t = textePoint(a);
    if (MSG.waPret() || (MSG.emailPossible() && a.email)) { toast('Envoi en cours…', true); const r = await MSG.versMembre(a, 'Point de votre épargne · ' + DB.settings.nom, t); toast(r.ok ? 'Point envoyé : ' + r.texte : 'Non envoyé : ' + r.texte, r.ok); audit('Point envoyé à ' + a.prenom + ' ' + a.nom); save(); }
    else if (a.telephone) window.open(waLink(a.telephone, t), '_blank'); else fail('Pas de téléphone pour ce client.'); },
  'car-imprimer': el => { const c = carnetActif(el.dataset.id); if (!c) return fail('Aucun carnet en service pour ce client.'); go({ modal: { type: 'car-print', car: c.id } }); },
  'car-page1': el => { const c = carnetActif(el.dataset.id); try { carnetsPdf([c], 0, 'carnet_' + c.code + '_page1', true); audit('Page 1 du carnet réimprimée : ' + libCarnet(c)); save(); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'car-pdf': el => { const c = DB.carnets.find(x => x.id === el.dataset.car), n = +(document.getElementById('cpn') || {}).value || 0; try { carnetsPdf([c], n, 'carnet_' + c.code, false); audit('Carnet imprimé : ' + libCarnet(c)); done('PDF du carnet créé.', { modal: null }); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'car-lot': () => { const L = listeCarnetsLot(), n = +(document.getElementById('cqp') || {}).value || 12; if (!L.length) return fail('Aucun carnet dans cette sélection.'); try { carnetsPdf(L, n, 'carnets', false); audit(L.length + ' carnet(s) imprimé(s)'); done(L.length + ' carnet(s) dans le PDF.'); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'car-couv': () => { couverturePdf().then(() => { audit('Couverture des carnets imprimée'); save(); }).catch(e => fail('PDF impossible : ' + (e && e.message || e))); },
  'car-demande': el => go({ modal: { type: 'car-demande', id: el.dataset.id } }),
  'dem-voir': el => go({ modal: { type: 'dem-voir', dem: el.dataset.id } }),
  'dem-accorder': el => { if (!estDirecteur()) return fail(DENIED); accorderDemande(DB.demandes.find(d => d.id === el.dataset.id)); },
  'dem-refuser': el => { if (!estDirecteur()) return fail(DENIED); const d = DB.demandes.find(x => x.id === el.dataset.id); d.etat = 'refuse'; d.decidePar = me().id; d.decideLe = today();
    DB.carnets.filter(c => c.adherentId === d.adherentId && c.etat === 'bloque').forEach(c => { c.etat = 'actif'; }); audit('Demande de nouveau carnet refusée : ' + adhName(d.adherentId)); done('Demande refusée.', { modal: null }); },
  scan: () => Scanner.ouvrir(),
  'scan-ouvrir': el => ouvrirFiche(el.dataset.id, 'carnet'),
  'scan-signaler': el => { const c = DB.carnets.find(x => x.id === el.dataset.car); audit('⚠️ Carnet annulé présenté : ' + libCarnet(c) + ' (' + adhName(c.adherentId) + ')'); done('Le directeur verra l’alerte dans le journal et sur le tableau de bord.', { modal: null }); DB.settings.alertes = (DB.settings.alertes || []).concat([{ id: uid('al'), at: nowISO(), texte: 'Carnet annulé présenté : ' + libCarnet(c) + ' · ' + adhName(c.adherentId), par: me().id }]); save(); },
  'alerte-vue': el => { DB.settings.alertes = (DB.settings.alertes || []).filter(x => x.id !== el.dataset.id); done(''); },
  'badges-imprimer': () => { const cat = S.f.bcat || '', L = DB.users.filter(u => u.actif && (!cat || u.categorieId === cat)); const sel = S.bsel && S.bselCat === cat ? S.bsel : Object.fromEntries(L.map(u => [u.id, 1])); const g = L.filter(u => sel[u.id]); if (!g.length) return fail('Cochez au moins une personne.'); imprimerBadges(g); audit(g.length + ' badge(s) imprimé(s)'); save(); },
  'badge-un': el => { imprimerBadges([DB.users.find(u => u.id === el.dataset.id)]); }
});
Object.assign(Change, {
  'dem-motif': el => { S.modal.motif = el.value; keepInputs = true; render(); },
  'car-page': el => { S.pageCar = S.pageCar || {}; S.pageCar[el.dataset.id] = +el.value; render(); },
  fmois: el => { S.f.fmois = el.value; render(); },
  cq: el => { S.f.cq = el.value; render(); },
  bcat: el => { S.f.bcat = el.value; render(); },
  bval: el => { S.f.bval = el.value; render(); },
  bcoul: el => { if (!estDirecteur()) return; const C = persCats().map(c => Object.assign({}, c)); const c = C.find(x => x.id === el.dataset.id); if (c) c.couleur = el.value; DB.settings.equipe = C; done(''); },
  btexte: el => { if (!estDirecteur()) return; DB.settings[el.dataset.k] = el.value.trim(); done('Texte du verso enregistré.'); },
  bsel: el => { const cat = S.f.bcat || ''; const L = DB.users.filter(u => u.actif && (!cat || u.categorieId === cat)); const sel = S.bsel && S.bselCat === cat ? S.bsel : Object.fromEntries(L.map(u => [u.id, 1])); if (el.checked) sel[el.dataset.id] = 1; else delete sel[el.dataset.id]; S.bsel = sel; S.bselCat = cat; },
  'bsel-tout': el => { const cat = S.f.bcat || ''; S.bsel = el.checked ? Object.fromEntries(DB.users.filter(u => u.actif && (!cat || u.categorieId === cat)).map(u => [u.id, 1])) : {}; S.bselCat = cat; render(); },
  'car-param': el => { if (!guard('parametres', 'modifier')) return; const K = carSet(), k = el.dataset.k; K[k] = ['pagesTontine', 'pagesEpargne', 'pagesPret'].includes(k) ? Math.max(0, Math.min(24, num(el.value))) : el.value; DB.settings.carnet = K; audit('Réglage du carnet modifié : ' + k); done('Réglage enregistré.'); },
  'ep-param': el => { if (!guard('parametres', 'modifier')) return; const e = ep(); const k = el.dataset.k; e[k] = el.type === 'checkbox' ? el.checked : (['pct', 'nbMises', 'miseDefaut', 'fraisDuplicata', 'fraisEpargne'].includes(k) ? (parseFloat(String(el.value).replace(',', '.')) || 0) : el.value); DB.settings.epargne = e; audit('Réglage épargne modifié : ' + k); done('Réglage enregistré.'); }
});
Object.assign(Submit, {
  fmois: f => { S.f.fmois = f.mois; render(); },
  'car-cotiser': (f, form) => {
    const a = adh(form.dataset.id), m = num(f.montant); if (!peutCotiser()) return fail(DENIED); if (m <= 0) return fail('Saisissez un montant.');
    const car = carnetActif(a.id); if (!car) return fail('Le carnet de ce client est bloqué ou annulé : aucune cotisation possible.');
    const page = f.page || moisCle(today()), cur = cycleDe(a, today()).n;
    if (pageDe(a, page).n >= cur && cartesArretees(a, cur)) return fail('La carte de ' + a.prenom + ' est arrêtée : ouvrez une nouvelle carte pour cotiser.');
    const viaEp = f.source === 'epargne';
    if (viaEp) { const E = soldeEp(a.id); if (m > E.dispo) return fail('L’épargne disponible de ' + a.prenom + ' n’est que de ' + money(E.dispo) + '.'); }
    const parts = repartirMontant(a, page, m), L = encaisserJours(a, parts, m, f.compteId, viaEp ? { viaEpargne: true } : null);
    if (viaEp) { const ex = epMouvement(a, 'retrait', m, { motif: 'cotisation', libelle: 'Cotisations du carnet (' + [...new Set(parts.map(x => nomPage(x[0])))].join(', ') + ')' }); L.forEach(c => c.epId = ex.id); }
    audit('Cotisation : ' + a.prenom + ' ' + a.nom + ' ' + money(m) + (viaEp ? ' (payée avec l’épargne)' : '')); openRecu(recuJours(a, L, 'Cotisation · tontine journalière'));
    done(parts.length > 1 ? 'Cotisation enregistrée : ' + parts.map(x => nomPage(x[0]) + ' ' + money(x[1])).join(' · ') + '.' : 'Cotisation enregistrée.'); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'carte-new': (f, form) => {
    if (!peutCotiser()) return fail(DENIED); const a = adh(form.dataset.id), m = num(f.mise); if (m <= 0) return fail('Saisissez la mise de la carte.');
    const b = cycleDe(a, today()), n = f.quand === 'suivant' ? b.n + 1 : b.n, bb = cycleBornes(a, n);
    if (!cartesCycle(a.id, n).length && n > b.n) { const prev = cartesCycle(a.id, b.n).filter(k => !k.stop); prev.forEach((k, i) => nouvelleCarte(a, n, k.mise, { date: bb.du, id: 'kt-' + a.id + '-' + n + '-' + i })); }
    const k = nouvelleCarte(a, n, m, { date: n === b.n ? today() : bb.du });
    audit('Nouvelle carte ' + k.numero + ' pour ' + a.prenom + ' ' + a.nom + ' : ' + money(m) + ' par jour, page de ' + nomPage(bb.cle));
    done('Carte ' + k.numero + ' créée : mise du jour ' + money(miseDe(a, n)) + ' sur la page de ' + nomPage(bb.cle) + '.', { modal: null });
  },
  'car-mise': (f, form) => {
    if (!guard('cotisations', 'modifier')) return; const a = adh(form.dataset.id), m = num(f.mise); if (m <= 0) return fail('Saisissez la nouvelle mise.');
    const b = cycleDe(a, today()), n = f.quand === 'actuel' ? b.n : b.n + 1, depuis = cycleBornes(a, n).du;
    a.mises = (a.mises || []).filter(x => x.depuis !== depuis).concat([{ depuis, montant: m }]);
    (DB.cartes || []).forEach(k => { if (k.adherentId === a.id && !k.annulee && k.n >= n && cartesCycle(a.id, k.n).length === 1) k.mise = m; }); audit('Mise de ' + a.prenom + ' ' + a.nom + ' : ' + money(m) + ' à partir de la page de ' + nomPage(cycleBornes(a, n).cle)); done('Nouvelle mise enregistrée.', { modal: null });
  },
  retrait: (f, form) => {
    if (!guard('cotisations', 'ajouter')) return; const a = adh(form.dataset.id), s = soldes(a.id), m = num(f.montant), vers = f.vers === 'epargne' ? 'epargne' : 'especes';
    if (m <= 0) return fail('Saisissez le montant.');
    if (m > s.dispo) return fail('Le disponible du compte tontine de ' + a.prenom + ' n’est que de ' + money(s.dispo) + '.' + (s.attente ? ' ' + money(s.attente) + ' attendent la remise du collecteur au bureau.' : '') + (s.garantie ? ' ' + money(s.garantie) + ' sont bloqués pour un prêt.' : ''));
    if (vers === 'epargne' && !epOuvert(a)) return fail(a.prenom + ' n’a pas de compte épargne : ouvrez-le d’abord.');
    const cpt = vers === 'especes' ? (f.compteId || caissePrincipale()) : null;
    if (cpt && m > soldeCompte(cpt)) return fail('Solde insuffisant dans « ' + compte(cpt).nom + ' » (' + money(soldeCompte(cpt)) + ').');
    const p = { id: uid('p'), adherentId: a.id, date: f.date || today(), total: m, interet: 0, net: m, mode: vers === 'epargne' ? 'virement' : 'dispo', motif: '', compteId: cpt, lignes: [], userId: me().id }; DB.paiements.push(p);
    if (cpt) addOp({ compteId: cpt, sens: 'sortie', montant: m, date: p.date, libelle: 'Retrait compte tontine · ' + a.prenom + ' ' + a.nom, categorie: 'remboursement', origine: { m: 'paiement', id: p.id }, tiers: a.id });
    else { const x = epMouvement(a, 'depot', m, { date: p.date, motif: 'virement', libelle: 'Venu du compte tontine' }); p.epId = x.id; }
    audit((vers === 'epargne' ? 'Virement compte tontine → épargne : ' : 'Retrait compte tontine : ') + a.prenom + ' ' + a.nom + ' ' + money(m));
    const s2 = soldes(a.id); openRecu({ adhId: a.id, numero: p.id.slice(-6).toUpperCase(), date: p.date, titre: vers === 'epargne' ? 'Virement vers le compte épargne' : 'Retrait du compte tontine', membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: m, detail: vers === 'epargne' ? 'Compte épargne après virement : ' + money(soldeEp(a.id).total) : '', solde: s2.total, bloque: s2.bloque, dispo: s2.dispo, tel: a.telephone });
    done(vers === 'epargne' ? money(m) + ' virés sur le compte épargne.' : 'Retrait validé : ' + money(m) + ' remis au client.', { modal: null }); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'ep-ouvrir': (f, form) => {
    if (!guard('cotisations', 'ajouter')) return; const a = adh(form.dataset.id), fr = num(f.frais), dep = num(f.depot), cpt = f.compteId || caissePrincipale(), d = today();
    if (epOuvert(a)) return fail('Le compte épargne est déjà ouvert.');
    if (f.paye === 'tontine' && fr > soldes(a.id).dispo) return fail('Le compte tontine ne suffit pas pour les frais.');
    a.epargneOuvert = d; a.typeCompte = 'compte'; if ((f.numero || '').trim()) a.numeroEpargne = f.numero.trim();
    if (fr > 0) {
      const o = { m: 'ouverture', id: uid('ou') };
      if (f.paye === 'tontine') { const p = { id: uid('p'), adherentId: a.id, date: d, total: fr, interet: 0, net: fr, mode: 'frais', motif: 'Frais d’ouverture du compte épargne', compteId: cpt, lignes: [], userId: me().id }; DB.paiements.push(p);
        addOp({ compteId: cpt, sens: 'sortie', montant: fr, date: d, libelle: 'Frais d’ouverture pris sur le compte tontine · ' + a.prenom + ' ' + a.nom, categorie: 'remboursement', origine: { m: 'paiement', id: p.id }, tiers: a.id }); }
      addOp({ compteId: cpt, sens: 'entree', montant: fr, date: d, libelle: 'Frais d’ouverture du compte épargne · ' + a.prenom + ' ' + a.nom, categorie: 'frais', origine: o, tiers: a.id });
    }
    if (dep > 0) epMouvement(a, 'depot', dep, { compteId: cpt, motif: 'especes', libelle: 'Premier dépôt' });
    audit('Compte épargne ouvert : ' + a.prenom + ' ' + a.nom + (fr ? ' · frais ' + money(fr) : ''));
    S.tab.fiche = 'epargne'; done('Compte épargne ouvert' + (fr ? ' (frais ' + money(fr) + ')' : '') + '.', { modal: null });
  },
  'ep-depot': (f, form) => {
    if (!guard('cotisations', 'ajouter')) return; const a = adh(form.dataset.id), m = num(f.montant); if (m <= 0) return fail('Saisissez le montant.');
    const x = epMouvement(a, 'depot', m, { compteId: f.compteId || caissePrincipale(), motif: 'especes' });
    audit('Dépôt épargne : ' + a.prenom + ' ' + a.nom + ' ' + money(m)); openRecu(recuEp(a, x)); done('Dépôt de ' + money(m) + ' enregistré.'); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'ep-retrait': (f, form) => {
    if (!guard('cotisations', 'ajouter')) return; const a = adh(form.dataset.id), m = num(f.montant), E = soldeEp(a.id), cpt = f.compteId || caissePrincipale(); if (m <= 0) return fail('Saisissez le montant.');
    if (m > E.dispo) return fail('Disponible sur le compte épargne : ' + money(E.dispo) + (E.garantie ? ' (' + money(E.garantie) + ' bloqués en garantie)' : '') + '.');
    if (m > soldeCompte(cpt)) return fail('Solde insuffisant dans « ' + compte(cpt).nom + ' » (' + money(soldeCompte(cpt)) + ').');
    const x = epMouvement(a, 'retrait', m, { compteId: cpt, motif: 'especes' });
    audit('Retrait épargne : ' + a.prenom + ' ' + a.nom + ' ' + money(m)); openRecu(recuEp(a, x)); done('Retrait de ' + money(m) + ' validé.'); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'car-demande': (f, form) => {
    if (!guard('adherents', 'modifier')) return; const a = adh(form.dataset.id), mo = f.motif;
    if (DB.demandes.some(d => d.adherentId === a.id && d.etat === 'attente')) return fail('Une demande est déjà en attente pour ce client.');
    const d = { id: uid('dem'), type: 'carnet', adherentId: a.id, motif: mo, date: f.date || today(), declaration: (f.declaration || '').trim(), piece: !!f.piece, justif: !!f.justif, frais: num(f.frais), compteId: f.compteId, par: me().id, etat: 'attente', decidePar: '', decideLe: '' };
    DB.demandes.push(d);
    if (mo === 'vol') { const c = carnetActif(a.id); if (c) { c.etat = 'bloque'; c.motif = 'vol'; } }
    audit('Demande de nouveau carnet (' + MOTIFS[mo][0] + ') : ' + a.prenom + ' ' + a.nom);
    if (estDirecteur()) return accorderDemande(d);
    done('Demande envoyée au directeur.' + (mo === 'vol' ? ' Le carnet volé est déjà bloqué.' : ''), { modal: null });
  }
});
function accorderDemande(d) {
  const a = adh(d.adherentId), type = MOTIFS[d.motif][1], tous = carnetsDe(a.id), ancien = tous.filter(c => c.etat === 'actif' || c.etat === 'bloque').pop();
  const rang = type === 'renouvellement' ? tous.filter(c => c.type === 'renouvellement').length + 1 : tous.filter(c => c.type === type).length + 1;
  const suf = type === 'duplicata' ? '-D' + rang : type === 'remplacement' ? '-R' + rang : '-N' + (rang + 1);
  const n = { id: 'car-' + a.id + suf.toLowerCase(), adherentId: a.id, numero: numCarnet(a), type, rang, code: numCarnet(a) + suf, etat: 'actif', remis: today(), motif: d.motif, annuleLe: '', remplacePar: '' };
  if (ancien) { ancien.etat = type === 'duplicata' ? 'annule' : 'archive'; ancien.annuleLe = today(); ancien.motif = d.motif; ancien.remplacePar = n.id; }
  DB.carnets.push(n); d.etat = 'accorde'; d.decidePar = me().id; d.decideLe = today(); d.carnet = n.id;
  if (d.frais > 0) addOp({ compteId: d.compteId || 'k1', sens: 'entree', montant: d.frais, date: today(), libelle: (type === 'duplicata' ? 'Frais de duplicata · ' : 'Frais de carnet · ') + a.prenom + ' ' + a.nom, categorie: 'frais', origine: { m: 'demande', id: d.id }, tiers: a.id });
  audit('Nouveau carnet accordé (' + MOTIFS[d.motif][0] + ') : ' + a.prenom + ' ' + a.nom + ' · ' + libCarnet(n) + (ancien ? ' remplace ' + libCarnet(ancien) : ''));
  done((type === 'duplicata' ? 'Duplicata ' : 'Nouveau carnet ') + libCarnet(n) + ' accordé. Imprimez-le maintenant.', { modal: { type: 'car-print', car: n.id, pages: type === 'renouvellement' ? 12 : 3 } });
}
