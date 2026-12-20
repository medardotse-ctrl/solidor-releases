// Confirmation dans la page (les fenêtres du navigateur sont bloquées dans certains contextes)
let CONFIRMED = false;
function confirmOr(text, retry) { if (CONFIRMED) { CONFIRMED = false; return true; } S.modal = { type: 'confirm', text, retry }; render(); return false; }
// ===== Actions =====
function go(extra) { Object.assign(S, { err: '', msg: '' }, extra || {}); render(); }
function fail(text) { keepInputs = true; S.err = text; S.msg = ''; render(); return false; }
function guard(m, a) { if (!can(m, a)) { fail(DENIED); return false; } return true; }
function done(text, extra) { const ok = save(); go(Object.assign({ msg: ok ? text : '' }, extra || {}, ok ? {} : { err: 'Attention : l’enregistrement a échoué (mémoire de l’appareil pleine). Téléchargez une sauvegarde dans Paramétrage.' })); }
function sumBy(list, f) { return list.reduce((s, x) => s + (f(x) || 0), 0); }

// ---- Exports : chaque liste donne ses colonnes et ses lignes (ce qui est affiché à l’écran) ----
const EXPORTS = {
  adherents: () => ({ m: 'adherents', name: 'adherents', titre: 'Liste des adhérents', money: [10], total: true,
    cols: ['Matricule', 'Civilité', 'Nom', 'Prénom', 'Catégorie', 'Téléphone', 'E-mail', 'Adresse', 'Date d’adhésion', 'Collecteur', 'Solde épargne'],
    rows: adherentsList().map(a => [a.matricule, a.civilite, a.nom, a.prenom, a.categorie, a.telephone, a.email, a.adresse, fdate(a.dateAdhesion), a.collecteurId ? userName(a.collecteurId) : '', epargneSolde(a.id)]) }),
  cotisations: () => ({ m: 'cotisations', name: 'cotisations', titre: 'Cotisations' + (S.f.ldu || S.f.lau ? ' du ' + (fdate(S.f.ldu) || '…') + ' au ' + (fdate(S.f.lau) || '…') : ''), money: [4, 5], total: true,
    cols: ['Date', 'Matricule', 'Membre', 'Type', 'Montant', 'Déjà rendu', 'Compte', 'Saisi par'],
    rows: cotisationsList().map(c => [fdate(c.date), (adh(c.adherentId) || {}).matricule, adhName(c.adherentId), cotType(c), c.montant, c.paye, c.compteId ? (compte(c.compteId) || {}).nom : 'sans caisse', userName(c.userId)]) }),
  tontine: () => { const t = DB.tontines.find(x => x.id === S.tontineId); return { m: 'tontines', name: 'tontine', titre: nomTontine(t) + ' · part ' + money(t.part) + ' · ' + t.membres.length + ' membres', money: [3, 5, 6, 7],
    cols: ['Tour', 'Bénéficiaire', 'Date prévue', 'Cagnotte', 'Versé le', 'Cotisé', 'Reçu', 'Solde', 'En retard'],
    rows: tontineTours(t).map(x => [x.numero, adhName(x.beneficiaireId), fdate(x.date), x.montant, x.remise ? fdate(x.remise.date) : '', tontineCotise(t.id, x.beneficiaireId), tontineRecu(t.id, x.beneficiaireId), tontineCotise(t.id, x.beneficiaireId) - tontineRecu(t.id, x.beneficiaireId), x.enRetard.map(adhName).join(', ')]) }; },
  tresorerie: () => ({ m: 'tresorerie', name: 'tresorerie', titre: 'Journal de trésorerie' + (S.f.jcpt ? ' · ' + compte(S.f.jcpt).nom : '') + ((S.f.jmois || today().slice(0, 7)) === 'tout' ? '' : ' · ' + nomPage(S.f.jmois || today().slice(0, 7))), money: [6, 7], total: true, landscape: true,
    cols: ['Date', 'Compte', 'Catégorie', 'Libellé', 'Tiers', 'Référence', 'Entrée', 'Sortie'],
    rows: journalOps().map(o => [fdate(o.date), (compte(o.compteId) || {}).nom, CATS[o.categorie], o.libelle, adh(o.tiers) ? adhName(o.tiers) : o.tiers, o.reference, o.sens === 'entree' ? o.montant : '', o.sens === 'sortie' ? o.montant : '']) }),
  ecarts: () => ({ m: 'collecte', name: 'collecte_ecarts', titre: 'Collecte terrain : collecté et versé (14 derniers jours)', money: [2, 3, 4], total: true,
    cols: ['Date', 'Collecteur', 'Collecté', 'Versé au bureau', 'Écart'], rows: collecteEcarts().map(x => [fdate(x.d), x.c.prenom + ' ' + x.c.nom, x.r.collecte, x.r.verse, x.r.collecte - x.r.verse]) }),
  bilan: () => { const mois = S.f.bmois || today().slice(0, 7), B = bilanData(mois);
    return { m: 'tresorerie', name: 'bilan_' + mois, titre: 'Bilan du mois ' + MOIS[+mois.slice(5, 7) - 1] + ' ' + mois.slice(0, 4), money: [1, 2, 3],
      cols: ['Poste ou compte', 'Entrées / début', 'Sorties / mouvement', 'Fin du mois'],
      rows: B.lignes.map(l => [CATS[l[0]], l[1], l[2], '']).concat([['RÉSULTAT DU MOIS', sumBy(B.lignes, l => l[1]), sumBy(B.lignes, l => l[2]), sumBy(B.lignes, l => l[1] - l[2])]], B.comptes.map(c => ['Compte · ' + c[0], c[1], c[2], c[3]])) }; },
  fins: () => { const L = []; for (let i = 0; i < 31; i++) { const d = daysAgo(i), x = resumeJour(d), k = (DB.clotures || []).find(y => y.date === d); if (x.nb) L.push([fdate(d), x.nb, x.tot, x.mise, x.net]); }
    return { m: 'cotisations', name: 'journees', titre: 'Cotisations par jour · 31 derniers jours', money: [2, 3, 4], total: true, cols: ['Jour', 'Cotisations', 'Cotisé', 'Part de la structure', 'Pour les clients'], rows: L }; },
  releve: el => {
    // Relevé remis au client : une ligne par page du carnet (ce qui lui revient), les sorties, et son compte épargne. Jamais la part de la structure.
    const a = adh(el.dataset.id); let solde = 0;
    const net = {}; commissionsDe(a, false).forEach(p => { net[p.n] = (net[p.n] || 0) + p.cotise - p.montant; });
    const lines = Object.keys(net).map(Number).map(n => { const P = casesPage(a, n); return { d: P.b.au < today() ? P.b.au : today(), l: 'Carnet de ' + nomPage(P.b.cle) + ' · ' + P.pleines + ' case(s) sur ' + CASES, e: net[n], s: 0 }; })
      .concat(epargneLignes(a.id).filter(c => c.reprise).map(c => ({ d: c.date, l: 'Solde repris', e: c.montant, s: 0 })))
      .concat(DB.paiements.filter(p => p.adherentId === a.id).map(p => ({ d: p.date, l: TYPE_RETRAIT[p.mode] || 'Retrait', e: 0, s: p.total })))
      .sort((x, y) => x.d.localeCompare(y.d));
    const so = soldes(a.id); lines.push({ l: 'Compte tontine · disponible : ' + money(so.dispo), info: true });
    if (epOuvert(a)) lines.push({ l: 'Compte épargne : ' + money(soldeEp(a.id).total), info: true, v: soldeEp(a.id).total });
    return { m: 'adherents', name: 'releve_' + a.matricule, titre: 'Relevé de compte · ' + a.civilite + ' ' + a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', money: [2, 3, 4],
      cols: ['Date', 'Opération', 'Entré', 'Sorti', 'Solde'], rows: lines.map(x => { if (x.info) return [fdate(today()), x.l, '', '', x.v != null ? x.v : solde]; solde += x.e - x.s; return [fdate(x.d), x.l, x.e || '', x.s || '', solde]; }) };
  }
};
function openRecu(r) { S.modal = { type: 'recu', recu: r }; }

const Click = {
  guide: el => go({ modal: { type: 'guide', s: el.dataset.s || '' }, menuMob: false }),
  'menu-mob': () => go({ menuMob: !S.menuMob }),
  nav: el => { S.menuMob = false; if (el.dataset.page !== S.page) S.hist = (S.hist || []).concat([S.page]).slice(-20); go({ page: el.dataset.page, editAdh: null, ficheAdh: null, editUser: null, pretId: null, tontineId: el.dataset.ton || (S.page === el.dataset.page ? S.tontineId : null), modal: null, lastTour: null }); if (el.dataset.tab) { S.tab[el.dataset.page] = el.dataset.tab; render(); } },
  periode: el => go({ periode: el.dataset.p }),
  'demarrage-masquer': () => { DB.settings.demarrageMasque = true; done(''); },
  back: () => { const h = S.hist || []; const p = h.pop(); go({ page: p || 'tableau', editAdh: null, modal: null, lastTour: null }); },
  tab: el => { S.tab[el.dataset.page] = el.dataset.tab; go({ lastTour: null }); },
  logout: () => { audit('Déconnexion'); save(); SESSION.del('mf_user'); go({ page: null, modal: null, tab: {}, f: {}, payAdh: '', colId: '', tontineId: null, lastTour: null, hist: [], dq: '', periode: null, q: { cat: '', col: '', val: '' } }); },
  print: () => window.print(),
  'op-type': el => { S.f.opType = el.dataset.v; render(); },
  'bil-type': el => { S.f.bilType = el.dataset.v; S.tab.tresorerie = 'bilan'; render(); },
  'caisse-filtre': el => { S.f.jcpt = S.f.jcpt === el.dataset.id ? '' : el.dataset.id; S.tab.tresorerie = 'journal'; render(); },
  'op-caisse': el => go({ modal: { type: 'op-caisse', id: el.dataset.id } }),
  'imp-etape': el => { if (el.disabled) return; S.imp.etape = +el.dataset.n; render(); },
  'imp-detail': el => { S.imp.detail = el.dataset.filtre ? true : !S.imp.detail; if (el.dataset.filtre) S.imp.filtre = true; render(); },
  'imp-prets': () => { S.imp.pretsVus = null; go({ modal: { type: 'imp-prets' } }); },
  'imp-prets-tard': () => { S.imp.pretsPlusTard = true; go({ modal: null }); },
  'imp-voir-clients': () => { S.impFini = null; S.tab.adherents = 'liste'; go({ page: 'adherents' }); },
  'imp-encore': () => go({ impFini: null, imp: null }),
  'dash-stats': () => go({ dashStats: !S.dashStats }),
  'dash-print': () => { S.dashStats = true; render(); setTimeout(() => window.print(), 400); },
  eye: el => { const i = document.getElementById(el.dataset.for); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.classList.toggle('on', show); el.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'); el.title = el.getAttribute('aria-label'); i.focus(); },
  exp: el => {
    const spec = EXPORTS[el.dataset.k](el); if (!guard(spec.m, 'editer')) return;
    if (!spec.rows.length) return fail('Rien à exporter.');
    try { (el.dataset.f === 'pdf' ? exportPdf : exportXlsx)(spec); audit('Export ' + (el.dataset.f === 'pdf' ? 'PDF' : 'Excel') + ' : ' + spec.titre); save(); }
    catch (e) { fail('L’export a échoué : ' + e.message); }
  },
  'recu-wa': async () => {
    const r = S.modal && S.modal.recu; if (!r) return;
    toast('Envoi du reçu par WhatsApp…', true);
    const res = await MSG.wa(r.tel, recuTexte(r), { nom: 'recu_' + r.numero + '.pdf', base64: recuPdf(r, true) });
    toast(res.ok ? 'Reçu envoyé par WhatsApp.' : 'Échec : ' + res.raison, res.ok); if (res.ok) { audit('Reçu ' + r.numero + ' envoyé par WhatsApp'); save(); }
  },
  'recu-mail': async () => {
    const r = S.modal && S.modal.recu; if (!r) return; const a = adh(r.adhId);
    toast('Envoi du reçu par e-mail…', true);
    const res = await MSG.email(a.email, r.titre + ' · ' + DB.settings.nom, recuTexte(r), { nom: 'recu_' + r.numero + '.pdf', base64: recuPdf(r, true) });
    toast(res.ok ? 'Reçu envoyé à ' + a.email + '.' : 'Échec : ' + res.raison, res.ok); if (res.ok) { audit('Reçu ' + r.numero + ' envoyé par e-mail à ' + a.email); save(); }
  },
  'releve-send': async el => {
    const a = adh(el.dataset.id); const spec = EXPORTS.releve(el);
    if (!spec.rows.length) return toast('Aucune opération d’épargne pour ce membre.', false);
    const texte = DB.settings.nom + '\nRelevé d’épargne de ' + a.prenom + ' ' + a.nom + ' au ' + fdate(today()) + '\nSolde : ' + money(epargneSolde(a.id)) + '\nLe détail est dans le PDF joint.';
    toast('Envoi du relevé…', true);
    const canal = a.canal && a.canal !== 'aucun' ? a.canal : (MSG.waPret() && a.telephone ? 'whatsapp' : 'email');
    const res = await MSG.versMembre(a, 'Relevé d’épargne · ' + DB.settings.nom, texte, { nom: spec.name + '.pdf', base64: exportPdf(spec, true) }, canal);
    toast('Relevé de ' + a.prenom + ' ' + a.nom + ' : ' + res.texte, res.ok); if (res.ok) { audit('Relevé envoyé à ' + a.prenom + ' ' + a.nom + ' (' + res.texte + ')'); save(); }
  },
  'recu-pdf': () => { if (S.modal && S.modal.recu) { try { recuPdf(S.modal.recu); } catch (e) { fail('Le PDF n’a pas pu être créé : ' + e.message); } } },
  'go-import': () => { S.tab.parametres = 'import'; go({ page: 'parametres', impType: 'adherents' }); },
  'photo-clear': () => { S.pendingPhoto = ''; keepInputs = true; render(); },
  'logo-clear': () => { if (!guard('parametres', 'modifier')) return; setPhoto('logo', null); audit('Logo retiré'); done('Logo retiré.'); },
  'imp-modele': () => downloadModele(S.impType || 'adherents'),
  'imp-cancel': () => go({ imp: null }),
  'imp-excl': el => { const i = +el.dataset.i, ex = S.imp.exclus; const k = ex.indexOf(i); if (k >= 0) ex.splice(k, 1); else ex.push(i); impRecheck(); keepInputs = true; render(); },
  'modal-close': () => go({ modal: null }),
  'confirm-yes': () => { const r = S.modal && S.modal.retry; S.modal = null; CONFIRMED = true; if (r) r(); CONFIRMED = false; },
  // Adhérents
  'adh-new': () => guard('adherents', 'ajouter') && go({ editAdh: 'new', pendingPhoto: undefined }),
  'adh-edit': el => guard('adherents', 'modifier') && go({ editAdh: el.dataset.id, pendingPhoto: undefined }),
  'adh-cancel': () => go({ editAdh: null, pendingPhoto: undefined }),
  'adh-reset': () => go({ q: { cat: '', col: '', val: '' } }),
  'adh-fiche': el => ouvrirFiche(el.dataset.id, 'carnet'),
  'adh-del': el => {
    if (!guard('adherents', 'supprimer')) return;
    const a = adh(el.dataset.id);
    if (hasOps(a.id)) return fail('Impossible de supprimer ' + a.prenom + ' ' + a.nom + ' : ce membre a des cotisations ou fait partie d’une tontine.');
    if (!confirmOr('Supprimer ' + a.prenom + ' ' + a.nom + ' ?', () => Click['adh-del'](el))) return;
    removeOpsOf('adherent', a.id);
    DB.adherents = DB.adherents.filter(x => x.id !== a.id); setPhoto(a.id, null); audit('Adhérent supprimé : ' + a.prenom + ' ' + a.nom); done('Adhérent supprimé.');
  },
  // Cotisations
  'cot-recu': el => { const c = DB.cotisations.find(x => x.id === el.dataset.id); openRecu(recuCot(c)); go(); },
  'cot-edit': el => { if (!guard('cotisations', 'modifier')) return; go({ modal: { type: 'cot-edit', id: el.dataset.id } }); },
  'cot-del': el => {
    if (!guard('cotisations', 'supprimer')) return;
    const c = DB.cotisations.find(x => x.id === el.dataset.id);
    if (c.paye > 0) return fail('Cette cotisation a déjà été (en partie) rendue au membre. Annulez d’abord le paiement.');
    if (!c.tontineId && cotClose(c) && !c.reprise && !estDirecteur()) return fail('La journée de cette cotisation est clôturée : seul le directeur peut la modifier.');
    if (c.tontineId && DB.remises.some(r => r.tontineId === c.tontineId)) return fail('Des cagnottes ont déjà été versées dans cette tontine : supprimer une cotisation fausserait les soldes des membres. Corrigez plutôt la date ou le compte.');
    if (!confirmOr('Supprimer cette cotisation de ' + money(c.montant) + ' ?', () => Click['cot-del'](el))) return;
    removeOpsOf('cotisation', c.id); DB.cotisations = DB.cotisations.filter(x => x.id !== c.id);
    audit('Cotisation supprimée : ' + adhName(c.adherentId) + ' ' + money(c.montant) + ' du ' + fdate(c.date)); done('Cotisation supprimée, trésorerie recalculée.');
  },
  'pay-recu': el => { const p = DB.paiements.find(x => x.id === el.dataset.id); const a = adh(p.adherentId); openRecu({ adhId: a.id, numero: p.id.slice(-6).toUpperCase(), date: p.date, titre: 'Compte tontine · ' + (TYPE_RETRAIT[p.mode] || 'Retrait'), membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: p.total, detail: p.motif || '', solde: epargneSolde(a.id), tel: a.telephone }); go(); },
  'pay-cancel': el => {
    if (!guard('cotisations', 'supprimer')) return;
    const p = DB.paiements.find(x => x.id === el.dataset.id);
    if (!confirmOr('Annuler ce paiement ? Le solde du membre sera rétabli.', () => Click['pay-cancel'](el))) return;
    (p.lignes || []).forEach(l => { const c = DB.cotisations.find(x => x.id === l.id); if (c) c.paye -= l.montant; });
    if (p.epId) { const a = adh(p.adherentId); if (soldeEp(a.id).dispo < p.total) return fail('L’argent viré a déjà été utilisé sur le compte épargne : annulation impossible.'); DB.epargnes = DB.epargnes.filter(x => x.id !== p.epId); }
    removeOpsOf('paiement', p.id); DB.paiements = DB.paiements.filter(x => x.id !== p.id);
    audit('Paiement annulé : ' + adhName(p.adherentId) + ' ' + money(p.total)); done('Paiement annulé.');
  },
  // Tontines
  'ton-new': () => guard('tontines', 'ajouter') && go({ tontineId: 'new' }),
  'ton-open': el => go({ tontineId: el.dataset.id }),
  'ton-back': () => go({ tontineId: null }),

  // Trésorerie
  'cpt-rename': el => guard('tresorerie', 'modifier') && go({ modal: { type: 'rename', id: el.dataset.id } }),
  'cpt-toggle': el => {
    if (!guard('tresorerie', 'modifier')) return;
    const c = compte(el.dataset.id);
    if (c.actif && soldeCompte(c.id) !== 0) return fail('Videz d’abord le compte « ' + c.nom + ' » (transfert) avant de le fermer.');
    c.actif = !c.actif; audit('Compte ' + (c.actif ? 'rouvert' : 'fermé') + ' : ' + c.nom); done('Compte ' + (c.actif ? 'rouvert' : 'fermé') + '.');
  },
  'cpt-banque': el => { if (!guard('tresorerie', 'modifier')) return; const c = compte(el.dataset.id); c.banque = !c.banque; audit(c.nom + (c.banque ? ' : banque' : ' : caisse du bureau')); done(c.nom + (c.banque ? ' est une banque : elle n’apparaît plus pour l’argent des clients.' : ' est une caisse du bureau.')); },
  // Utilisateurs
  // Paramètres
  backup: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(Object.assign({}, DB, { photos: PHOTOS }))], { type: 'application/json' }));
    a.download = 'sauvegarde_' + DB.settings.sigle + '_' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove();
    audit('Sauvegarde téléchargée'); save();
  },
  reset: () => {
    if (!guard('parametres', 'supprimer')) return;
    if (LIC.etat() !== 'demo') return fail('Réservé au mode démonstration.');
    if (!confirmOr('Effacer toutes les données et remettre la démonstration ?', () => Click.reset())) return;
    DB = seed(); migrate(); clearPhotos(); save(); SESSION.del('mf_user'); go({ page: null, msg: 'Données de démonstration remises.' });
  }
};

const Change = {
  'j-mois': el => { S.f.jmois = el.value; render(); },
  'pay-pick': el => go({ payAdh: el.value }),
  'photo-pick': el => {
    readImage(el.files[0], 'photo').then(d => { S.pendingPhoto = d; keepInputs = true; S.err = ''; render(); }).catch(() => fail('Image illisible. Choisissez une photo JPG ou PNG.'));
  },
  'logo-pick': el => {
    if (!guard('parametres', 'modifier')) return;
    readImage(el.files[0], 'logo').then(d => { setPhoto('logo', d); audit('Logo modifié'); done('Logo enregistré.'); }).catch(() => fail('Image illisible. Choisissez un logo JPG ou PNG.'));
  },
  'imp-type': el => go({ impType: el.value, imp: null }),
  'imp-cat': el => go({ impCat: el.value }),
  'imp-pret': el => { const x = impPretDef(+el.dataset.i); x[el.dataset.f] = el.dataset.f === 'nb' ? (num(el.value) || '') : el.value; if (el.dataset.f === 'nb') x.devine = false; keepInputs = true; render(); },
  'imp-cell': el => { if (S.imp) impEdit(+el.dataset.i, el.dataset.f, el.value); },
  'imp-filtre': el => { S.imp.filtre = el.checked; keepInputs = true; render(); },
  'imp-choix': el => { S.imp.choix = S.imp.choix || {}; S.imp.choix[el.dataset.i] = el.value; keepInputs = true; render(); },
  'imp-hc': el => { S.imp.histCible = el.value; keepInputs = true; render(); },
  'imp-tcat': el => { S.imp.treso[+el.dataset.i].categorie = el.value; },
  'imp-file': el => {
    if (!guard('import', 'modifier')) return;
    const fs = Array.from(el.files || []), type = S.impType || 'adherents'; if (!fs.length) return;
    S.msg = 'Lecture de ' + fs.length + ' fichier(s)…'; render();
    Promise.all(fs.map(f => readImportFile(f, type).then(r => Object.assign(r, { nom: f.name })).catch(e => ({ err: e.message, nom: f.name })))).then(L => {
      const bons = L.filter(r => !r.err && (r.rows.length || (r.treso && r.treso.length))), mauvais = L.filter(r => r.err || !(r.rows.length || (r.treso && r.treso.length)));
      if (!bons.length) return fail(mauvais.some(r => r.err === 'entetes') ? 'Titres de colonnes non reconnus. Téléchargez le modèle Excel pour voir les titres attendus (par exemple : Nom, Prénom, Téléphone…), ou importez des fiches clients.' : 'Fichier illisible : enregistrez-le en Excel (.xlsx) ou en CSV puis réessayez.');
      const rows0 = [].concat(...bons.map(r => r.rows)), rows = type === 'adherents' ? fusionRows(rows0) : rows0, fiches = bons.filter(r => r.fiche).length, lignes = checkImport(type, rows);
      const rec = [...new Set([].concat(...bons.map(r => r.recognized)))], ign = [...new Set([].concat(...bons.map(r => r.ignored)))];
      const fichiers = impCartesFichiers(bons, mauvais);
      go({ msg: '', impFini: null, imp: { fichiers, etape: 2, type, fichier: bons.length > 1 ? bons.length + ' fichiers' + (fiches ? ' (' + fiches + ' fiche(s) client)' : '') : bons[0].nom, feuille: bons.length > 1 ? '—' : bons[0].sheet, reconnues: rec, ignorees: ign, raw: rows, treso: [].concat(...bons.map(r => r.treso || [])), exclus: lignes.map((l, i) => l.d.autoExclu ? i : -1).filter(i => i >= 0), filtre: false, maj: true, prets: {}, lignes } });
    });
  },
  'col-pick': el => go({ colId: el.value, lastTour: null }),
  'col-date': el => { S.f.tdate = el.value; go({ lastTour: null }); },
  'op-reaffect': el => {
    if (!guard('tresorerie', 'modifier')) return;
    const o = DB.ops.find(x => x.id === el.dataset.id); const from = (compte(o.compteId) || {}).nom;
    o.compteId = el.value;
    if (o.origine && o.origine.m === 'cotisation') { const c = DB.cotisations.find(x => x.id === o.origine.id); if (c) c.compteId = el.value; }
    audit('Opération réaffectée de ' + from + ' vers ' + compte(el.value).nom + ' : ' + o.libelle); done('Opération réaffectée, soldes recalculés.');
  },
  restore: el => {
    const f = el.files[0]; if (!f) return;
    if (!guard('parametres', 'modifier')) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { const d = JSON.parse(rd.result); if (!d.settings || !d.adherents || !d.ops) throw 0; const apply = () => { const ph = d.photos || {}; delete d.photos; DB = d; migrate(); clearPhotos(); Object.keys(ph).forEach(k => setPhoto(k, ph[k])); if (!me()) SESSION.del('mf_user'); audit('Sauvegarde restaurée'); done('Sauvegarde restaurée.', { modal: null }); }; if (confirmOr('Remplacer toutes les données actuelles par cette sauvegarde ?', apply)) apply(); }
      catch (e) { fail('Fichier de sauvegarde invalide.'); }
    };
    rd.readAsText(f);
  }
};

const Submit = {
  login: f => {
    const u = DB.users.find(x => x.login === (f.login || '').trim() && checkPass(x, f.pass || ''));
    if (!u) return fail('Identifiant ou mot de passe incorrect.');
    if (!u.actif) return fail('Ce compte est désactivé. Contactez l’administrateur.');
    SESSION.set('mf_user', u.id); audit('Connexion'); save(); go({ page: null });
  },
  'dash-search': f => go({ dq: (f.q || '').trim() }),
  'periode-dates': f => go({ periode: 'dates', pdu: f.du, pau: f.au }),
  'adh-search': f => go({ q: { crit: f.crit, val: f.val || '' } }),
  'adh-save': f => {
    const isNew = S.editAdh === 'new';
    if (!guard('adherents', isNew ? 'ajouter' : 'modifier')) return;
    if (!f.nom.trim() || !f.prenom.trim()) return fail('Nom et prénom obligatoires.');
    const tel = String(f.telephone || '').replace(/\D/g, '');
    if (tel && tel.length !== 8 && tel.length !== 11) return fail('Téléphone : 8 chiffres (ex. 90 12 34 56).');
    const data = { civilite: f.civilite, nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), categorie: f.categorie, telephone: tel, email: (f.email || '').trim(), adresse: (f.adresse || '').trim(), dateAdhesion: f.dateAdhesion || today(), collecteurId: f.collecteurId || null, canal: f.canal || 'whatsapp', profession: (f.profession || '').trim(), prevenirNom: (f.prevenirNom || '').trim(), prevenirTel: String(f.prevenirTel || '').replace(/\D/g, ''), prevenirLien: (f.prevenirLien || '').trim() };
    const secs = sections().filter(sc => sc.actif !== false), avant = isNew ? [] : (adh(S.editAdh).sections || []);
    const garde = secs.filter(sc => !f['sec_' + sc.id] && avant.includes(sc.id) && !isNew && secSolde(S.editAdh, sc.id) > 0);
    if (garde.length) return fail('Impossible de retirer ' + garde.map(sc => '« ' + sc.nom + ' »').join(', ') + ' : le client a encore de l’argent dessus. Faites d’abord le retrait.');
    data.sections = avant.filter(id => !secs.some(sc => sc.id === id)).concat(secs.filter(sc => f['sec_' + sc.id]).map(sc => sc.id));
    if (isNew) { data.ouverture = f.ouverture || data.dateAdhesion; data.mises = [{ depuis: data.ouverture, montant: num(f.mise) || ep().miseDefaut }]; }
    if (isNew) {
      const a = Object.assign({ id: uid('a'), matricule: nextMatricule() }, data); DB.adherents.push(a); assurerCarnet(a);
      if (S.pendingPhoto) setPhoto(a.id, S.pendingPhoto);
      a.typeCompte = 'tontine';
      if (f.frais && num(f.fraisMontant) > 0) addOp({ compteId: f.fraisCompte || caissePrincipale(), sens: 'entree', montant: num(f.fraisMontant), date: a.dateAdhesion, libelle: 'Frais d’adhésion (carnet) · ' + a.prenom + ' ' + a.nom, categorie: 'frais', origine: { m: 'adherent', id: a.id }, tiers: a.id });
      if (f.epargne) { a.epargneOuvert = a.dateAdhesion; a.typeCompte = 'compte'; const fr = num(f.epFrais); if (fr > 0) addOp({ compteId: f.fraisCompte || caissePrincipale(), sens: 'entree', montant: fr, date: a.dateAdhesion, libelle: 'Frais d’ouverture du compte épargne · ' + a.prenom + ' ' + a.nom, categorie: 'frais', origine: { m: 'ouverture', id: a.id }, tiers: a.id }); }
      audit('Adhérent ajouté : ' + a.matricule + ' ' + a.prenom + ' ' + a.nom);
      done('Adhérent ' + a.matricule + ' enregistré.', { editAdh: null, pendingPhoto: undefined });
    } else {
      const a = adh(S.editAdh); Object.assign(a, data); if (S.pendingPhoto !== undefined) setPhoto(a.id, S.pendingPhoto || null);
      audit('Adhérent modifié : ' + a.matricule); done('Adhérent modifié.', { editAdh: null, pendingPhoto: undefined });
    }
  },
  'cot-save': f => {
    if (!guard('cotisations', 'ajouter')) return;
    const m = num(f.montant);
    if (!f.adherentId) return fail('Choisissez un adhérent.');
    if (m <= 0) return fail('Saisissez un montant.');
    if (f.tontineId) { const t = DB.tontines.find(x => x.id === f.tontineId); if (!t.membres.includes(f.adherentId)) return fail('Ce membre ne fait pas partie de la tontine « ' + t.nom + ' ».'); }
    if (!f.tontineId && !carnetActif(f.adherentId)) return fail('Le carnet de ce client est bloqué ou annulé : aucune cotisation possible.');
    const d0 = f.date || today(), parts = f.tontineId ? [[null, m]] : repartirMontant(adh(f.adherentId), d0, m), L = [];
    parts.forEach(([j, mm]) => {
      const c = { id: uid('c'), adherentId: f.adherentId, montant: mm, paye: 0, date: d0, page: j || undefined, compteId: f.compteId, tontineId: f.tontineId || null, collecteurId: null, userId: me().id, mode: f.mode || 'especes', reference: (f.reference || '').trim() };
      DB.cotisations.push(c); L.push(c);
      addOp({ compteId: c.compteId, sens: 'entree', montant: mm, date: c.date, libelle: (c.tontineId ? 'Tontine · ' : 'Cotisation · ') + adhName(c.adherentId) + (j && j !== moisCle(d0) ? ' (carnet de ' + nomPage(j) + ')' : '') + (c.mode !== 'especes' ? ' (' + (c.mode === 'virement' ? 'virement' : 'mobile money') + ')' : ''), reference: c.reference, categorie: 'cotisation', origine: { m: 'cotisation', id: c.id }, tiers: c.adherentId });
    });
    audit('Cotisation : ' + adhName(f.adherentId) + ' ' + money(m) + (L.length > 1 ? ' (sur ' + L.length + ' pages)' : ''));
    openRecu(L[0].tontineId ? recuCot(L[0]) : recuJours(adh(f.adherentId), L, 'Cotisation · tontine journalière')); S.f.cadh = ''; done(L.length > 1 ? 'Cotisation enregistrée sur ' + L.length + ' pages du carnet.' : 'Cotisation enregistrée.'); envoiAutoRecu(S.modal && S.modal.recu);
  },
  'cot-filter': f => { Object.assign(S.f, { ladh: f.ladh, ldu: f.ldu, lau: f.lau }); go(); },
  'cot-edit': (f, form) => {
    if (!guard('cotisations', 'modifier')) return;
    const c = DB.cotisations.find(x => x.id === form.dataset.id); const m = num(f.montant);
    if (m <= 0) return fail('Montant invalide.');
    if (!c.tontineId && !c.reprise && cotClose(c) && !estDirecteur()) return fail('Cette journée est clôturée : seul le directeur peut corriger cette cotisation.');
    if (m < c.paye) return fail('Le montant ne peut pas être inférieur à ce qui a déjà été rendu (' + money(c.paye) + ').');
    if (m !== c.montant && c.tontineId && DB.remises.some(r => r.tontineId === c.tontineId)) return fail('Des cagnottes ont déjà été versées dans cette tontine : le montant ne peut plus être changé (seuls la date et le compte).');
    const cpt = c.compteId ? f.compteId : null;
    const mt = String(f.client || '').match(/\(([^()]+)\)\s*$/), nouv = mt ? DB.adherents.find(x => x.matricule === mt[1].trim()) : null;
    if (f.client && !nouv) return fail('Client introuvable : choisissez-le dans la liste (nom et matricule).');
    if (nouv && nouv.id !== c.adherentId) { if (c.paye > 0 || c.tontineId) return fail('Ce versement a déjà été retiré ou appartient à une tontine tournante : annulez-le, puis saisissez-le sur le bon client.'); const av = adhName(c.adherentId); c.adherentId = nouv.id; DB.ops.filter(o => o.origine && o.origine.m === 'cotisation' && o.origine.id === c.id).forEach(o => { o.tiers = nouv.id; o.libelle = o.libelle.replace(av, adhName(nouv.id)); }); audit('Versement de ' + money(c.montant) + ' du ' + fdate(c.date) + ' déplacé de ' + av + ' vers ' + adhName(nouv.id)); }
    const old = c.montant; Object.assign(c, { montant: m, date: f.date, compteId: cpt });
    DB.ops.filter(o => o.origine && o.origine.m === 'cotisation' && o.origine.id === c.id).forEach(o => Object.assign(o, { montant: m, date: f.date, compteId: cpt }));
    audit('Cotisation corrigée : ' + adhName(c.adherentId) + ' ' + money(old) + ' → ' + money(m)); done('Cotisation corrigée, soldes recalculés.', { modal: null });
  },

  'ton-save': f => {
    if (!guard('tontines', 'ajouter')) return;
    const part = num(f.part);
    if (!f.nom.trim()) return fail('Donnez un nom à la tontine.');
    if (part <= 0) return fail('Saisissez la part par membre.');
    const chosen = DB.adherents.filter(a => f['m_' + a.id]).map((a, i) => ({ id: a.id, o: num(f['o_' + a.id]) || 1000 + i })).sort((x, y) => x.o - y.o).map(x => x.id);
    if (chosen.length < 2) return fail('Choisissez au moins 2 membres.');
    const t = { id: uid('t'), nom: f.nom.trim(), part, frequence: num(f.frequence) || 7, debut: f.debut || today(), membres: chosen, statut: 'active' };
    DB.tontines.push(t); audit('Tontine créée : ' + t.nom + ' (' + chosen.length + ' membres)'); done('Tontine créée.', { tontineId: t.id });
  },
  'ton-collect': (f, form) => {
    if (!guard('tontines', 'ajouter')) return;
    const t = DB.tontines.find(x => x.id === form.dataset.id);
    const ids = t.membres.filter(m => f['p_' + m]);
    if (!ids.length) return fail('Cochez au moins un membre.');
    ids.forEach(m => {
      const c = { id: uid('c'), adherentId: m, montant: t.part, paye: 0, date: f.date || today(), compteId: f.compteId, tontineId: t.id, collecteurId: null, userId: me().id };
      DB.cotisations.push(c);
      addOp({ compteId: c.compteId, sens: 'entree', montant: t.part, date: c.date, libelle: nomTontine(t) + ' · ' + adhName(m), categorie: 'cotisation', origine: { m: 'cotisation', id: c.id }, tiers: m });
    });
    DB.cotisations.slice(-ids.length).forEach(c => envoiAutoRecu(recuCot(c)));
    audit(nomTontine(t) + ' : ' + ids.length + ' cotisation(s) encaissée(s)'); done(ids.length + ' cotisation(s) encaissée(s).');
  },
  'ton-remise': (f, form) => {
    if (!guard('tontines', 'ajouter')) return;
    const t = DB.tontines.find(x => x.id === form.dataset.id); const next = tontineTours(t).find(x => !x.remise);
    const m = num(f.montant); if (m <= 0) return fail('Montant invalide.');
    const cotise = tontineCotise(t.id, next.beneficiaireId) - tontineRecu(t.id, next.beneficiaireId);
    if (m > cotise && !confirmOr('Attention : ' + adhName(next.beneficiaireId) + ' a cotisé ' + money(cotise) + ' et va recevoir ' + money(m) + '. Son solde deviendra négatif (' + money(cotise - m) + ') et diminuera à chaque cotisation. Confirmer pour une tontine ?', () => Submit['ton-remise'](f, form))) return;
    if (m > soldeCompte(f.compteId)) return fail('Solde insuffisant dans « ' + compte(f.compteId).nom + ' ».');
    const r = { id: uid('r'), tontineId: t.id, tour: next.numero, adherentId: next.beneficiaireId, montant: m, date: f.date || today(), compteId: f.compteId };
    DB.remises.push(r);
    addOp({ compteId: f.compteId, sens: 'sortie', montant: m, date: r.date, libelle: 'Cagnotte tour ' + r.tour + ' · ' + adhName(r.adherentId) + ' (' + t.nom + ')', categorie: 'remise', origine: { m: 'remise', id: r.id }, tiers: r.adherentId });
    audit('Cagnotte versée : tour ' + r.tour + ' de ' + t.nom + ' à ' + adhName(r.adherentId) + ' ' + money(m));
    const a = adh(r.adherentId);
    openRecu({ adhId: a.id, numero: r.id.slice(-6).toUpperCase(), date: r.date, titre: 'Cagnotte de tontine, tour ' + r.tour + ' (' + t.nom + ')', membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: m, solde: tontineCotise(t.id, a.id) - tontineRecu(t.id, a.id), tel: a.telephone });
    envoiAutoRecu(S.modal && S.modal.recu);
    done('Cagnotte versée à ' + adhName(r.adherentId) + '.');
  },
  'col-save': (f, form) => {
    if (!guard('collecte', 'ajouter')) return;
    const colId = form.dataset.col; const terrain = DB.comptes.find(c => c.terrain && c.actif) || DB.comptes[0];
    const ids = [], groupes = [], erreursPret = []; let nbPret = 0, totPret = 0, nbSec = 0, totSec = 0;
    DB.adherents.filter(a => a.collecteurId === colId).forEach(a => {
      const mp = num(f['p_' + a.id]), mpen = num(f['pen_' + a.id] || 0), pr = mp + mpen > 0 ? (DB.prets || []).find(x => x.adherentId === a.id && x.statut !== 'solde') : null;
      if (pr) { const res = encaisserPret(pr, mp, f.date || today(), terrain.id, 'especes', '', 'collecte:' + colId, mpen); if (res.err) erreursPret.push(a.prenom + ' : ' + res.err); else { nbPret++; totPret += mp + mpen; envoiAutoRecu(pretRecu(res.r)); } }
      (typeof sections === 'function' ? sections() : []).forEach(sc => { const ms = num(f['s_' + sc.id + '_' + a.id]); if (ms > 0) { const x = secMouvement(a, sc, 'depot', ms, { date: f.date || today(), compteId: terrain.id, collecteurId: colId }); nbSec++; totSec += ms; envoiAutoRecu(recuSection(a, sc, x, 0)); } });
      const m = num(f['a_' + a.id]); if (m <= 0) return;
      if (!carnetActif(a.id)) return;
      const d0 = f.date || today(), grp = [];
      repartirMontant(a, d0, m).forEach(([j, mm]) => {
        const c = { id: uid('c'), adherentId: a.id, montant: mm, paye: 0, date: d0, page: j, compteId: terrain.id, tontineId: null, collecteurId: colId, userId: me().id };
        DB.cotisations.push(c); ids.push(c.id); grp.push(c);
        addOp({ compteId: terrain.id, sens: 'entree', montant: mm, date: c.date, libelle: 'Collecte · ' + a.prenom + ' ' + a.nom + (j !== moisCle(d0) ? ' (carnet de ' + nomPage(j) + ')' : ''), categorie: 'cotisation', origine: { m: 'cotisation', id: c.id }, tiers: a.id });
      });
      groupes.push([a, grp]);
    });
    if (!ids.length && !nbPret && !nbSec) return fail(erreursPret.length ? erreursPret.join(' · ') : 'Saisissez au moins un montant.');
    const tot = ids.reduce((s, id) => s + DB.cotisations.find(c => c.id === id).montant, 0);
    groupes.forEach(([a, grp]) => envoiAutoRecu(recuJours(a, grp, 'Cotisation · tontine journalière')));
    audit('Tournée de ' + userName(colId) + ' : ' + ids.length + ' cotisation(s), ' + money(tot)); done('Tournée enregistrée : ' + ids.length + ' cotisation(s), ' + money(tot) + (nbPret ? ' · ' + nbPret + ' remboursement(s) de prêt, ' + money(totPret) : '') + (nbSec ? ' · ' + nbSec + ' cotisation(s) de section, ' + money(totSec) : '') + '.' + (erreursPret.length ? ' Non enregistré : ' + erreursPret.join(' · ') : ''), { lastTour: ids });
  },
  'col-verse': f => {
    if (!guard('tresorerie', 'ajouter')) return;
    const m = num(f.montant); if (m <= 0) return fail('Saisissez le montant remis.');
    const terrain = DB.comptes.find(c => c.terrain && c.actif); if (!terrain) return fail('Aucune caisse terrain active.');
    const lib = 'Versement collecteur ' + userName(f.col);
    addOp({ compteId: terrain.id, sens: 'sortie', montant: m, date: f.date || today(), libelle: lib, categorie: 'transfert', origine: { m: 'versement', id: f.col } });
    addOp({ compteId: f.compteId, sens: 'entree', montant: m, date: f.date || today(), libelle: lib, categorie: 'transfert', origine: { m: 'versement', id: f.col } });
    const r = collecteJour(f.col, f.date || today());
    audit(lib + ' : ' + money(m)); done('Versement enregistré. Écart du jour : ' + money(r.collecte - r.verse) + '.', { modal: null });
  },
  'j-filter': f => { Object.assign(S.f, { jcpt: f.jcpt, jmois: f.jmois }); go(); },
  'op-save': f => {
    if (!guard('tresorerie', 'ajouter')) return;
    const m = num(f.montant); if (m <= 0) return fail('Saisissez un montant.');
    if (!(f.libelle || '').trim()) return fail('Saisissez un libellé.');
    if (f.sens === 'sortie' && m > soldeCompte(f.compteId)) return fail('Solde insuffisant dans « ' + compte(f.compteId).nom + ' ».');
    addOp({ compteId: f.compteId, sens: f.sens, montant: m, date: f.date || today(), libelle: f.libelle.trim(), reference: (f.reference || '').trim(), tiers: f.tiersAdh || (f.tiersTxt || '').trim(), categorie: f.apport ? 'apport' : (f.sens === 'entree' ? 'autre_entree' : 'autre_sortie'), poste: (f.poste || '').trim(), mode: f.mode || 'especes' });
    audit('Opération de trésorerie : ' + f.libelle + ' ' + money(m)); done('Opération enregistrée.');
  },
  'tr-save': f => {
    if (!guard('tresorerie', 'ajouter')) return;
    const m = num(f.montant), fr = num(f.frais);
    if (f.src === f.dst) return fail('Choisissez deux comptes différents.');
    if (m <= 0) return fail('Saisissez un montant.');
    if (fr < 0 || fr >= m) return fail('Les frais bancaires doivent être inférieurs au montant.');
    if (m > soldeCompte(f.src)) return fail('Solde insuffisant dans « ' + compte(f.src).nom + ' » (' + money(soldeCompte(f.src)) + ').');
    const id = uid('x'); const lib = 'Transfert ' + compte(f.src).nom + ' → ' + compte(f.dst).nom;
    addOp({ compteId: f.src, sens: 'sortie', montant: m, date: f.date || today(), libelle: lib, reference: f.reference || '', categorie: 'transfert', origine: { m: 'transfert', id } });
    addOp({ compteId: f.dst, sens: 'entree', montant: m, date: f.date || today(), libelle: lib, reference: f.reference || '', categorie: 'transfert', origine: { m: 'transfert', id } });
    if (fr) addOp({ compteId: f.dst, sens: 'sortie', montant: fr, date: f.date || today(), libelle: 'Frais bancaires · ' + lib, reference: f.reference || '', categorie: 'frais_bancaires', origine: { m: 'transfert', id } });
    audit(lib + ' : ' + money(m) + (fr ? ' (frais ' + money(fr) + ')' : '')); done('Transfert effectué' + (fr ? ' : ' + money(m - fr) + ' crédités, ' + money(fr) + ' de frais bancaires.' : '.'));
  },
  'cpt-add': f => {
    if (!guard('tresorerie', 'ajouter')) return;
    if (!(f.nom || '').trim()) return fail('Donnez un nom au compte.');
    DB.comptes.push({ id: uid('k'), nom: f.nom.trim(), actif: true, terrain: f.genre === 'terrain', banque: f.genre === 'banque' }); audit('Compte ajouté : ' + f.nom); done('Compte ajouté.');
  },
  'cpt-rename': (f, form) => {
    if (!guard('tresorerie', 'modifier')) return;
    const c = compte(form.dataset.id); if (!(f.nom || '').trim()) return fail('Nom vide.');
    audit('Compte renommé : ' + c.nom + ' → ' + f.nom); c.nom = f.nom.trim(); done('Compte renommé.', { modal: null });
  },

  'op-caisse': f => { const el = { dataset: { id: S.modal.id }, value: f.compteId }; S.modal = null; Change['op-reaffect'](el); },
  'imp-go': f => {
    if (!guard('import', 'modifier') || !S.imp) return;
    if (S.imp.type === 'adherents') { S.imp.maj = !!f.maj; S.imp.miseDef = f.miseDef || ''; S.imp.colDef = f.colDef || ''; S.imp.dateReprise = f.dateReprise || today(); const av = avantImport(), text = applyImport(); apresImport(av, S.imp, text); return done('', { imp: null, impFini: { texte: text } }); }
    S.imp.maj = !!f.maj; S.imp.miseDef = f.miseDef || ''; S.imp.colDef = f.colDef || ''; S.imp.cat = S.impCat || 'cat-col'; S.imp.dateReprise = f.dateReprise || today(); S.imp.tresorerie = !!f.tresorerie; S.imp.compteId = f.compteId;
    if (S.imp.tresorerie && !compte(f.compteId)) return fail('Choisissez le compte de trésorerie.');
    const av = avantImport(), text = applyImport(); apresImport(av, S.imp, text); done('Import terminé : ' + text, { imp: null });
  },
  'imp-soldes': f => {
    if (!guard('import', 'modifier') || !guard('tresorerie', 'ajouter')) return;
    const list = DB.comptes.filter(c => c.actif && parseMoney(f['s_' + c.id]) !== 0);
    if (!list.length) return fail('Saisissez au moins un solde.');
    if (list.some(c => parseMoney(f['s_' + c.id]) < 0)) return fail('Un solde de départ ne peut pas être négatif.');
    list.forEach(c => addOp({ compteId: c.id, sens: 'entree', montant: parseMoney(f['s_' + c.id]), date: f.date || today(), libelle: 'Solde de départ · ' + c.nom, categorie: 'reprise' }));
    audit('Soldes de départ enregistrés : ' + list.map(c => c.nom + ' ' + money(parseMoney(f['s_' + c.id]))).join(', ')); done('Soldes de départ enregistrés.');
  },
  params: f => {
    if (!guard('parametres', 'modifier')) return;
    const s = DB.settings;
    Object.assign(s, { nom: f.nom.trim() || s.nom, sigle: (f.sigle || '').trim().toUpperCase() || s.sigle, contacts: f.contacts, devise: (f.devise || 'FCFA').trim(), taux: parseFloat(String(f.taux).replace(',', '.')) || 0, fraisAdhesion: num(f.fraisAdhesion),
      categories: f.categories.split(',').map(x => x.trim()).filter(Boolean) });
    audit('Paramétrage modifié'); done('Paramétrage enregistré.');
  }
};
