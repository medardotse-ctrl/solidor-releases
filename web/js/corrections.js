// ===== Corrections : annuler / rétablir, historique des imports, doublons =====
// Rien n'est effacé : une opération annulée part dans DB.annulations (avec son motif) et peut être rétablie.
const peutCorriger = () => can('corrections', 'modifier');
// Droit « Voir » sur Corrections (collecteur par défaut) : il annule seulement SES saisies du jour, tant que l'argent n'est pas remis au bureau
const TABLE_KIND = { cotisation: 'cotisations', epargne: 'epargnes', carte: 'carte', paiement: 'paiements', op: 'ops' };
function peutAnnulerLigne(kind, row) {
  if (peutCorriger()) return true;
  const u = me(); if (!u || !can('corrections', 'voir') || !row) return false;
  return ['cotisation', 'epargne', 'carte'].includes(kind) && row.collecteurId === u.id && row.date === today() && !cotEncaissee(row) && !row.viaEpargne;
}
const peutAnnulerId = (kind, id) => kind === 'import' ? peutCorriger() : peutAnnulerLigne(kind, (DB[TABLE_KIND[kind]] || []).find(x => x.id === id));
const peutRetablir = e => peutCorriger() || (can('corrections', 'voir') && e.userId === (me() || {}).id && e.at.slice(0, 10) === today() && e.kind !== 'fusion' && e.kind !== 'import');
const MOTIFS_ANNUL = ['Erreur de saisie', 'Mauvais client', 'Mauvais montant', 'Saisi deux fois', 'Le client a renoncé'];
function annulations() { return DB.annulations = DB.annulations || []; }
function importsListe() { return DB.imports = DB.imports || []; }
function prendreLigne(t, id) { const L = DB[t] || []; const i = L.findIndex(x => x.id === id); return i < 0 ? null : L.splice(i, 1)[0]; }
function prendreOps(m, id) { const r = DB.ops.filter(o => o.origine && o.origine.m === m && o.origine.id === id); DB.ops = DB.ops.filter(o => !r.includes(o)); return r; }
function remettre(t, row) { DB[t] = DB[t] || []; if (!DB[t].some(x => x.id === row.id)) DB[t].push(row); }

// Chaque type d'opération : comment l'annuler (renvoie l'entrée ou un message d'erreur)
const ANNUL = {
  cotisation: id => {
    const c = DB.cotisations.find(x => x.id === id); if (!c) return 'Versement introuvable.';
    if (c.paye > 0) return 'Ce versement a déjà été (en partie) retiré par le client. Annulez d’abord le retrait.';
    if (c.viaEpargne) {
      if (!c.epId) return 'Ce versement a été payé avec l’épargne avant cette version : il ne peut pas être annulé automatiquement.';
      const L = DB.cotisations.filter(x => x.epId === c.epId); if (L.some(x => x.paye > 0)) return 'Une partie de ce versement a déjà été retirée : annulez d’abord le retrait.';
      DB.cotisations = DB.cotisations.filter(x => x.epId !== c.epId); const ep = prendreLigne('epargnes', c.epId);
      return { kind: 'cotisation', libelle: 'Versement payé avec l’épargne', adherentId: c.adherentId, montant: L.reduce((t, x) => t + x.montant, 0), date: c.date, lignes: L.map(row => ({ t: 'cotisations', row })).concat(ep ? [{ t: 'epargnes', row: ep }] : []), ops: [] };
    }
    if (c.tontineId && DB.remises.some(r => r.tontineId === c.tontineId)) return 'Des cagnottes ont déjà été versées dans cette tontine : corrigez plutôt la date ou le montant.';
    prendreLigne('cotisations', id);
    return { kind: 'cotisation', libelle: 'Versement sur le compte tontine', adherentId: c.adherentId, montant: c.montant, date: c.date, lignes: [{ t: 'cotisations', row: c }], ops: prendreOps('cotisation', id) };
  },
  paiement: id => {
    const p = DB.paiements.find(x => x.id === id); if (!p) return 'Retrait introuvable.';
    if (!['dispo', 'virement', 'anticipe'].includes(p.mode)) return 'Ce mouvement dépend d’un prêt ou d’un compte épargne : il ne s’annule pas ici.';
    let ep = null;
    if (p.epId) { if (soldeEp(p.adherentId).dispo < p.total) return 'L’argent viré a déjà été utilisé sur le compte épargne : annulation impossible.'; ep = prendreLigne('epargnes', p.epId); }
    (p.lignes || []).forEach(l => { const c = DB.cotisations.find(x => x.id === l.id); if (c) c.paye -= l.montant; });
    prendreLigne('paiements', id);
    const ops = prendreOps('paiement', id).concat(ep ? prendreOps('epargne', ep.id) : []);
    return { kind: 'paiement', libelle: TYPE_RETRAIT[p.mode] || 'Retrait du compte tontine', adherentId: p.adherentId, montant: p.total, date: p.date, lignes: [{ t: 'paiements', row: p }].concat(ep ? [{ t: 'epargnes', row: ep }] : []), ops };
  },
  epargne: id => {
    const x = (DB.epargnes || []).find(e => e.id === id); if (!x) return 'Mouvement introuvable.';
    if (x.pretId || ['garantie', 'retenue'].includes(x.motif)) return 'Ce mouvement est lié à un prêt : il se corrige depuis le prêt.';
    if (DB.paiements.some(p => p.epId === id)) return 'Ce dépôt vient du compte tontine : annulez le virement dans l’onglet Retraits.';
    const cv = DB.cotisations.find(c => c.epId === id); if (cv) return ANNUL.cotisation(cv.id);
    if (x.sens === 'depot' && soldeEp(x.adherentId).dispo < x.montant) return 'Cet argent a déjà été retiré du compte épargne : annulation impossible.';
    prendreLigne('epargnes', id);
    return { kind: 'epargne', libelle: (x.sens === 'depot' ? 'Dépôt' : 'Retrait') + ' sur le compte épargne', adherentId: x.adherentId, montant: x.montant, date: x.date, lignes: [{ t: 'epargnes', row: x }], ops: prendreOps('epargne', id) };
  },
  carte: id => {
    const x = (DB.carte || []).find(e => e.id === id); if (!x) return 'Mouvement introuvable.';
    const sec = sectionDe(x.sectionId);
    if (x.sens === 'depot' && sec && secSolde(x.adherentId, sec.id) < x.montant) return 'Cet argent a déjà été retiré : annulez d’abord le retrait.';
    prendreLigne('carte', id);
    return { kind: 'carte', libelle: (sec ? sec.nom : 'Autre tontine') + ' · ' + (x.part ? 'part de la structure' : x.sens === 'depot' ? 'cotisation' : 'retrait'), adherentId: x.adherentId, montant: x.montant, date: x.date, lignes: [{ t: 'carte', row: x }], ops: prendreOps('carte', id) };
  },
  op: id => {
    const o = DB.ops.find(x => x.id === id); if (!o) return 'Opération introuvable.';
    if (o.origine && o.origine.m !== 'transfert') return 'Cette opération vient d’un client, d’un prêt ou d’une paie : annulez-la à sa source.';
    const L = o.origine ? DB.ops.filter(x => x.origine && x.origine.m === 'transfert' && x.origine.id === o.origine.id) : [o];
    DB.ops = DB.ops.filter(x => !L.includes(x));
    return { kind: 'op', libelle: o.libelle, adherentId: adh(o.tiers) ? o.tiers : null, montant: o.montant, date: o.date, lignes: [], ops: L };
  }
};
function annulerOperation(kind, id, motif) {
  const r = ANNUL[kind](id); if (typeof r === 'string') return r;
  const e = Object.assign({ id: uid('an'), at: nowISO(), userId: (me() || {}).id, motif }, r);
  annulations().unshift(e);
  audit('Annulé : ' + e.libelle + (e.adherentId ? ' · ' + adhName(e.adherentId) : '') + ' ' + money(e.montant) + ' du ' + fdate(e.date) + ' (motif : ' + motif + ')');
  return e;
}
function retablirAnnulation(id) {
  const e = annulations().find(x => x.id === id); if (!e) return 'Introuvable.';
  if (e.kind === 'fusion') return defaireFusion(e);
  if (e.kind === 'import') { e.lignes.forEach(l => remettre(l.t, l.row)); (e.ops || []).forEach(o => remettre('ops', o)); }
  else {
    if (e.adherentId && !adh(e.adherentId)) return 'Le client de cette opération n’existe plus.';
    e.lignes.forEach(l => remettre(l.t, l.row)); (e.ops || []).forEach(o => remettre('ops', o));
    if (e.kind === 'paiement') { const p = e.lignes[0].row; (p.lignes || []).forEach(l => { const c = DB.cotisations.find(x => x.id === l.id); if (c) c.paye += l.montant; }); }
  }
  DB.annulations = annulations().filter(x => x.id !== id);
  if (e.importId) { const im = importsListe().find(x => x.id === e.importId); if (im) im.annule = false; }
  audit('Rétabli : ' + e.libelle + (e.adherentId && adh(e.adherentId) ? ' · ' + adhName(e.adherentId) : '') + (e.montant ? ' ' + money(e.montant) : ''));
  return e;
}

// Lignes annulées d'un client, barrées, à afficher sous un onglet de la fiche
function annuleesClient(aid, kinds) {
  const L = annulations().filter(e => e.adherentId === aid && kinds.includes(e.kind)); if (!L.length) return '';
  return '<details class="annulees"><summary class="small muted">🗂 ' + L.length + ' opération(s) annulée(s) — voir</summary><div class="tablebox"><table class="tmob"><thead><tr><th>Date</th><th>Opération</th><th class="r">Montant</th><th>Motif</th><th class="noprint"></th></tr></thead><tbody>' +
    L.map(e => '<tr class="barre"><td>' + fdate(e.date) + '</td><td><s>' + esc(e.libelle) + '</s><div class="small muted">annulé le ' + fdate(e.at.slice(0, 10)) + ' par ' + esc(userName(e.userId)) + '</div></td><td class="r"><s>' + money(e.montant) + '</s></td><td class="small">' + esc(e.motif) + '</td><td class="noprint">' + (peutRetablir(e) ? btn('corr-retablir', '↩ Rétablir', 'ghost small', ' data-id="' + e.id + '"') : '') + '</td></tr>').join('') + '</tbody></table></div></details>';
}
const btnAnnuler = (kind, id, row) => (row ? peutAnnulerLigne(kind, row) : peutCorriger()) ? btn('corr-ann', 'Annuler', 'ghost small', ' data-k="' + kind + '" data-id="' + id + '"') : '';

// ---------- Historique des imports ----------
const TABLES_IMPORT = ['adherents', 'cotisations', 'paiements', 'cartes', 'carte', 'epargnes', 'carnets', 'prets', 'remboursements', 'ops', 'users'];
function avantImport() { const s = {}; TABLES_IMPORT.forEach(t => s[t] = new Set((DB[t] || []).map(x => x.id))); return s; }
function apresImport(avant, imp, texte) {
  const id = uid('imp'), nb = {}; let total = 0;
  TABLES_IMPORT.forEach(t => (DB[t] || []).forEach(x => { if (!avant[t].has(x.id)) { x.imp = id; nb[t] = (nb[t] || 0) + 1; total++; } }));
  importsListe().unshift({ id, at: nowISO(), userId: (me() || {}).id, fichier: imp.fichier || 'fichier', type: imp.type, resume: texte, nb, total, maj: !!imp.maj });
  if (importsListe().length > 200) DB.imports.length = 200;
}
function annulerImport(id, motif) {
  const im = importsListe().find(x => x.id === id); if (!im) return 'Import introuvable.';
  const lignes = [], ops = [];
  const gardes = new Set(DB.adherents.filter(a => a.imp !== id).map(a => a.id));
  const utilises = DB.cotisations.concat(DB.paiements, DB.epargnes || [], DB.carte || []).filter(x => x.imp !== id && x.adherentId && !gardes.has(x.adherentId) && DB.adherents.some(a => a.id === x.adherentId && a.imp === id));
  if (utilises.length) return 'Des opérations ont déjà été saisies sur des clients de cet import depuis (' + utilises.length + ') : annulez-les d’abord, ou corrigez les clients un par un.';
  TABLES_IMPORT.filter(t => t !== 'ops').forEach(t => { const pris = (DB[t] || []).filter(x => x.imp === id); if (pris.length) { DB[t] = DB[t].filter(x => x.imp !== id); pris.forEach(row => lignes.push({ t, row })); } });
  const idsPris = new Set(lignes.map(l => l.row.id));
  DB.ops = DB.ops.filter(o => { const lie = o.imp === id || (o.origine && idsPris.has(o.origine.id)); if (lie) ops.push(o); return !lie; });
  if (!lignes.length && !ops.length) return 'Cet import ne contient plus rien à annuler.';
  im.annule = true;
  const e = { id: uid('an'), at: nowISO(), userId: (me() || {}).id, motif, kind: 'import', importId: id, libelle: 'Import « ' + im.fichier + ' »', adherentId: null, montant: 0, date: im.at.slice(0, 10), lignes, ops };
  annulations().unshift(e);
  audit('Import annulé : ' + im.fichier + ' (' + lignes.length + ' ligne(s), motif : ' + motif + ')' + (im.maj ? '. Les fiches existantes modifiées par cet import ne reviennent pas en arrière.' : ''));
  return e;
}

// ---------- Doublons ----------
const nomCle = a => String((a.nom || '') + ' ' + (a.prenom || '')).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
const telCle = a => String(a.telephone || '').replace(/\D/g, '').slice(-8);
const TABLES_CLIENT = ['cotisations', 'paiements', 'cartes', 'carte', 'epargnes', 'carnets', 'prets', 'remboursements', 'demandes'];
function liensClient(aid) { let n = 0; TABLES_CLIENT.forEach(t => (DB[t] || []).forEach(x => { if (x.adherentId === aid) n++; })); return n; }
function groupesDoublons() {
  const pas = new Set((DB.settings.pasDoublon || []).map(p => p.slice().sort().join('|'))), G = {};
  DB.adherents.forEach(a => { const k = nomCle(a); if (k.length >= 3) (G['n' + k] = G['n' + k] || []).push(a); const t = telCle(a); if (t.length === 8) (G['t' + t] = G['t' + t] || []).push(a); });
  const vus = new Set(), out = [];
  Object.values(G).filter(L => L.length > 1).forEach(L => {
    const ids = L.map(a => a.id).sort(), cle = ids.join('|'); if (vus.has(cle)) return; vus.add(cle);
    const paires = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) paires.push(ids[i] + '|' + ids[j]);
    if (paires.every(p => pas.has(p))) return;
    out.push(L.slice().sort((x, y) => liensClient(y.id) - liensClient(x.id) || (x.dateAdhesion || '').localeCompare(y.dateAdhesion || '')));
  });
  return out;
}
const vide = v => v == null || v === '' || (Array.isArray(v) && !v.length);
function fusionnerClients(gardeId, autreId) {
  const g = adh(gardeId), x = adh(autreId); if (!g || !x || g === x) return 'Clients introuvables.';
  const avantG = JSON.parse(JSON.stringify(g)), deplaces = [];
  TABLES_CLIENT.forEach(t => (DB[t] || []).forEach(r => { if (r.adherentId === x.id) { r.adherentId = g.id; deplaces.push([t, r.id]); } }));
  DB.ops.forEach(o => { if (o.tiers === x.id) { o.tiers = g.id; deplaces.push(['ops', o.id, 'tiers']); } });
  (DB.tontines || []).forEach(t => { const i = (t.membres || []).indexOf(x.id); if (i >= 0) { t.membres[i] = g.id; deplaces.push(['tontines', t.id, 'membre']); } });
  // Un seul carnet papier en service : ceux du doublon sont archivés
  const archives = (DB.carnets || []).filter(c => c.adherentId === g.id && c.etat === 'actif' && deplaces.some(d => d[0] === 'carnets' && d[1] === c.id));
  if (carnetsDe(g.id).filter(c => c.etat === 'actif').length > 1) archives.forEach(c => { c.etat = 'archive'; c.motif = 'fusion'; }); else archives.length = 0;
  Object.keys(x).forEach(f => { if (['id', 'matricule', 'imp'].includes(f)) return; if (f === 'sections') { g.sections = [...new Set([...(g.sections || []), ...(x.sections || [])])]; return; } if (vide(g[f]) && !vide(x[f])) g[f] = x[f]; });
  if (x.matricule && x.matricule !== g.matricule) g.numeroAncien = [g.numeroAncien, x.matricule].filter(Boolean).join(', ');
  if (!PHOTOS[g.id] && PHOTOS[x.id]) setPhoto(g.id, PHOTOS[x.id]);
  DB.adherents = DB.adherents.filter(a => a.id !== x.id);
  const e = { id: uid('an'), at: nowISO(), userId: (me() || {}).id, motif: 'Doublon', kind: 'fusion', libelle: 'Fusion de ' + x.nom + ' ' + x.prenom + ' (' + x.matricule + ') dans ' + g.matricule, adherentId: g.id, montant: 0, date: today(), lignes: [{ t: 'adherents', row: x }], avantG, deplaces, archives: archives.map(c => c.id) };
  annulations().unshift(e);
  audit('Fiches fusionnées : ' + x.nom + ' ' + x.prenom + ' (' + x.matricule + ') → ' + g.matricule);
  return e;
}
function defaireFusion(e) {
  const x = e.lignes[0].row, g = adh(e.adherentId); if (!g) return 'La fiche gardée n’existe plus.';
  remettre('adherents', x);
  e.deplaces.forEach(([t, id, quoi]) => { const r = (DB[t] || []).find(z => z.id === id); if (!r) return; if (quoi === 'tiers') r.tiers = x.id; else if (quoi === 'membre') { const i = r.membres.indexOf(g.id); if (i >= 0) r.membres[i] = x.id; } else r.adherentId = x.id; });
  (e.archives || []).forEach(id => { const c = DB.carnets.find(z => z.id === id); if (c) { c.etat = 'actif'; c.motif = ''; } });
  Object.keys(g).forEach(k => { if (!(k in e.avantG)) delete g[k]; }); Object.assign(g, e.avantG);
  DB.annulations = annulations().filter(z => z.id !== e.id);
  audit('Fusion défaite : ' + x.nom + ' ' + x.prenom + ' a de nouveau sa propre fiche');
  return e;
}

// ---------- Page « Corrections » ----------
function correctionsView() {
  const t = curTab('corrections', 'annul'), D = groupesDoublons();
  const ong = [['annul', '↩ Annulations (' + annulations().length + ')'], ['imports', '📥 Imports (' + importsListe().length + ')'], ['doublons', '👥 Doublons (' + D.length + ')']];
  let body = '';
  if (t === 'imports') {
    body = '<div class="small muted">Chaque import est gardé ici. « Annuler cet import » retire tout ce qu’il a ajouté (clients, soldes, cartes, historiques) ; vous pouvez le rétablir ensuite depuis l’onglet Annulations.</div>' +
      '<div class="tablebox"><table class="tmob"><thead><tr><th>Date</th><th>Fichier</th><th>Ajouté</th><th>Par</th><th class="noprint"></th></tr></thead><tbody>' +
      (importsListe().map(im => '<tr' + (im.annule ? ' class="barre"' : '') + '><td class="nowrap">' + fdate(im.at.slice(0, 10)) + ' ' + im.at.slice(11, 16) + '</td><td>' + (im.annule ? '<s>' : '') + esc(im.fichier) + (im.annule ? '</s> ' + tag('annulé', 'r') : '') + '<div class="small muted">' + esc((im.resume || '').slice(0, 160)) + '</div></td><td class="small">' + Object.entries(im.nb || {}).map(([k, v]) => v + ' ' + ({ adherents: 'client(s)', cotisations: 'versement(s)', paiements: 'retrait(s)', cartes: 'carte(s)', carte: 'ligne(s) d’autres tontines', epargnes: 'ligne(s) d’épargne', carnets: 'carnet(s)', prets: 'prêt(s)', remboursements: 'remboursement(s)', ops: 'op. de caisse', users: 'personne(s)' }[k] || k)).join(', ') + '</td><td class="small">' + esc(userName(im.userId)) + '</td><td class="noprint">' + (!im.annule && peutCorriger() ? btn('corr-imp', 'Annuler cet import', 'danger small', ' data-id="' + im.id + '"') : '') + '</td></tr>').join('') || '<tr><td colspan="5" class="muted">Aucun import depuis cette version.</td></tr>') + '</tbody></table></div>';
  } else if (t === 'doublons') {
    body = '<div class="small muted">Fiches qui portent le même nom ou le même numéro de téléphone. « Fusionner » garde la première fiche (celle qui a le plus d’opérations) et y rattache tout le reste : versements, cartes, épargne, prêts. L’ancien numéro est noté sur la fiche. Une fusion se défait depuis l’onglet Annulations.</div>' +
      (D.map(L => '<div class="card stack doublon"><div class="tablebox"><table class="tmob"><thead><tr><th></th><th>Nom</th><th>Matricule</th><th>Téléphone</th><th>Collecteur</th><th class="r">Compte tontine</th><th class="r">Opérations</th></tr></thead><tbody>' +
        L.map((a, i) => '<tr><td>' + (i === 0 ? tag('gardée', 'g') : '') + '</td><td><button class="linkbtn" data-act="adh-fiche" data-id="' + a.id + '">' + esc(a.nom + ' ' + a.prenom) + '</button></td><td>' + esc(a.matricule) + (a.numeroAncien ? '<div class="small muted">anc. ' + esc(a.numeroAncien) + '</div>' : '') + '</td><td>' + esc(a.telephone || '—') + '</td><td class="small">' + esc(a.collecteurId ? userName(a.collecteurId) : 'Guichet') + '</td><td class="r">' + money(soldes(a.id).total) + '</td><td class="r">' + liensClient(a.id) + ' <span class="small muted">opération(s)</span></td></tr>').join('') + '</tbody></table></div>' +
        (peutCorriger() ? '<div class="row">' + btn('corr-fusion', '🔗 Fusionner en une fiche', '', ' data-ids="' + L.map(a => a.id).join(',') + '"') + btn('corr-pasdbl', 'Ce sont des personnes différentes', 'ghost', ' data-ids="' + L.map(a => a.id).join(',') + '"') + '</div>' : '') + '</div>').join('') || '<div class="card muted">Aucun doublon trouvé. 👍</div>');
  } else {
    body = '<div class="small muted">Tout ce qui a été annulé (versements, retraits, épargne, autres tontines, caisse), les imports annulés et les fusions. « Rétablir » remet l’opération exactement comme avant.</div>' +
      '<div class="tablebox"><table class="tmob"><thead><tr><th>Annulé le</th><th>Opération</th><th>Client</th><th class="r">Montant</th><th>Motif</th><th>Par</th><th class="noprint"></th></tr></thead><tbody>' +
      (annulations().map(e => '<tr class="barre"><td class="nowrap">' + fdate(e.at.slice(0, 10)) + ' ' + e.at.slice(11, 16) + '</td><td><s>' + esc(e.libelle) + '</s>' + (e.date ? '<div class="small muted">du ' + fdate(e.date) + '</div>' : '') + '</td><td>' + (e.adherentId && adh(e.adherentId) ? '<button class="linkbtn" data-act="adh-fiche" data-id="' + e.adherentId + '">' + esc(adhName(e.adherentId)) + '</button>' : '—') + '</td><td class="r">' + (e.montant ? '<s>' + money(e.montant) + '</s>' : '') + '</td><td class="small">' + esc(e.motif) + '</td><td class="small">' + esc(userName(e.userId)) + '</td><td class="noprint">' + (peutCorriger() ? btn('corr-retablir', e.kind === 'fusion' ? '↩ Séparer à nouveau' : '↩ Rétablir', 'ghost small', ' data-id="' + e.id + '"') : '') + '</td></tr>').join('') || '<tr><td colspan="7" class="muted">Aucune opération annulée.</td></tr>') + '</tbody></table></div>';
  }
  return head('Corrections', '', 'Annuler, rétablir, imports et doublons') + tabs('corrections', ong) + body;
}

function corrModal(m) {
  if (m.type === 'corr-annuler') {
    return '<form class="stack" data-form="corr-annuler"><h2>Annuler cette opération ?</h2><div class="muted">' + esc(m.texte) + '</div>' +
      field('Motif', 'cmo', '<select id="cmo" name="motif">' + MOTIFS_ANNUL.map(x => opt(x, x, '')).join('') + opt('autre', 'Autre motif…', '') + '</select>') + field('Précision (facultatif)', 'cmp', inp('cmp', 'precision', '')) +
      '<div class="small muted">L’opération reste visible, barrée, avec ce motif. Les soldes et les caisses se recalculent. Vous pourrez la rétablir.</div>' +
      '<div class="row"><button class="btn danger" type="submit">Annuler l’opération</button>' + btn('modal-close', 'Ne rien faire', 'ghost') + '</div></form>';
  }
  if (m.type === 'corr-fusion') {
    const L = m.ids.map(adh).filter(Boolean);
    return '<form class="stack" data-form="corr-fusion"><h2>Fusionner en une seule fiche</h2><div class="muted">Choisissez la fiche à garder. Tout ce qui est sur les autres y sera rattaché.</div>' +
      L.map((a, i) => '<label class="row" style="gap:8px"><input type="radio" name="garde" value="' + a.id + '"' + (i === 0 ? ' checked' : '') + '> <b>' + esc(a.nom + ' ' + a.prenom) + '</b> · ' + esc(a.matricule) + ' · ' + money(soldes(a.id).total) + ' · ' + liensClient(a.id) + ' opération(s)</label>').join('') +
      '<div class="row"><button class="btn" type="submit">🔗 Fusionner</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  return '';
}
const TEXTE_ANNUL = (kind, id) => {
  const f = { cotisation: () => { const c = DB.cotisations.find(x => x.id === id); return 'Versement de ' + money(c.montant) + ' du ' + fdate(c.date) + ' · ' + adhName(c.adherentId); },
    paiement: () => { const p = DB.paiements.find(x => x.id === id); return (TYPE_RETRAIT[p.mode] || 'Retrait') + ' de ' + money(p.total) + ' du ' + fdate(p.date) + ' · ' + adhName(p.adherentId); },
    epargne: () => { const x = DB.epargnes.find(e => e.id === id); return (x.sens === 'depot' ? 'Dépôt' : 'Retrait') + ' de ' + money(x.montant) + ' du ' + fdate(x.date) + ' · ' + adhName(x.adherentId); },
    carte: () => { const x = DB.carte.find(e => e.id === id); return (x.sens === 'depot' ? 'Cotisation' : 'Retrait') + ' de ' + money(x.montant) + ' du ' + fdate(x.date) + ' · ' + adhName(x.adherentId); },
    op: () => { const o = DB.ops.find(x => x.id === id); return o.libelle + ' · ' + money(o.montant) + ' du ' + fdate(o.date); },
    import: () => { const im = importsListe().find(x => x.id === id); return 'Import « ' + im.fichier + ' » du ' + fdate(im.at.slice(0, 10)) + ' : tout ce qu’il a ajouté sera retiré.'; } }[kind];
  try { return f ? f() : ''; } catch (e) { return ''; }
};

Object.assign(Click, {
  'corr-ann': el => { if (!peutAnnulerId(el.dataset.k, el.dataset.id)) return fail(DENIED); go({ modal: { type: 'corr-annuler', kind: el.dataset.k, id: el.dataset.id, texte: TEXTE_ANNUL(el.dataset.k, el.dataset.id) } }); },
  'corr-imp': el => { if (!peutCorriger()) return fail(DENIED); go({ modal: { type: 'corr-annuler', kind: 'import', id: el.dataset.id, texte: TEXTE_ANNUL('import', el.dataset.id) } }); },
  'corr-retablir': el => { const e0 = annulations().find(x => x.id === el.dataset.id); if (!e0 || !peutRetablir(e0)) return fail(DENIED); const r = retablirAnnulation(el.dataset.id); if (typeof r === 'string') return fail(r); done(r.kind === 'fusion' ? 'Les deux fiches sont de nouveau séparées.' : 'Opération rétablie, soldes recalculés.'); },
  'corr-fusion': el => { if (!peutCorriger()) return fail(DENIED); go({ modal: { type: 'corr-fusion', ids: el.dataset.ids.split(',') } }); },
  'corr-pasdbl': el => { if (!peutCorriger()) return fail(DENIED); const ids = el.dataset.ids.split(','); DB.settings.pasDoublon = DB.settings.pasDoublon || []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) DB.settings.pasDoublon.push([ids[i], ids[j]]); audit('Pas un doublon : ' + ids.map(adhName).join(' / ')); done('Noté : ce sont des personnes différentes, elles ne seront plus proposées.'); }
});
Object.assign(Submit, {
  'corr-annuler': f => {
    const m = S.modal; if (!m) return; if (!peutAnnulerId(m.kind, m.id)) return fail(DENIED);
    const motif = (f.motif === 'autre' ? '' : f.motif) + (f.precision && f.precision.trim() ? (f.motif === 'autre' ? '' : ' · ') + f.precision.trim() : '');
    if (!motif) return fail('Indiquez le motif.');
    const r = m.kind === 'import' ? annulerImport(m.id, motif) : annulerOperation(m.kind, m.id, motif);
    if (typeof r === 'string') return fail(r);
    done(m.kind === 'import' ? 'Import annulé : ' + r.lignes.length + ' ligne(s) retirée(s). Vous pouvez le rétablir dans Corrections › Annulations.' : 'Opération annulée. Elle reste visible, barrée, et peut être rétablie.', { modal: null });
  },
  'corr-fusion': f => {
    if (!peutCorriger()) return fail(DENIED); const ids = S.modal.ids, g = f.garde; let n = 0;
    for (const id of ids) { if (id === g) continue; const r = fusionnerClients(g, id); if (typeof r === 'string') return fail(r); n++; }
    done(n + ' fiche(s) fusionnée(s) dans ' + adhName(g) + '.', { modal: null });
  }
});
