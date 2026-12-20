// ===== Données, calculs, droits =====
const KEY = 'solidor_v1';
const VERSION = '0.9.3';
const MODULES = [
  ['tableau', 'Tableau de bord'], ['adherents', 'Adhérents'], ['cotisations', 'Cotisations'], ['tontines', 'Tontines'],
  ['collecte', 'Collecte terrain'], ['prets', 'Prêts'], ['tresorerie', 'Trésorerie'], ['personnel', 'Personnel'], ['paie', 'Paie du personnel'], ['assistant', 'Assistant de démarrage'], ['rapports', 'Rapports'], ['parametres', 'Paramètres'], ['journal', 'Journal d’audit'], ['corrections', 'Corrections']
];
const CATS = {
  apport: 'Apport / capital', frais: 'Frais d’ouverture et de carnet', cotisation: 'Cotisations', interet: 'Intérêts retenus', autre_entree: 'Autres entrées',
  reprise: 'Soldes de départ (reprise)', penalite: 'Pénalités', remboursement: 'Retraits des comptes tontine', ep_depot: 'Dépôts sur les comptes épargne', ep_retrait: 'Retraits des comptes épargne', remise: 'Cagnottes de tontine versées', autre_sortie: 'Autres dépenses', transfert: 'Transferts',
  pret_octroye: 'Prêts versés', pret_capital: 'Prêts remboursés (capital)', pret_interet: 'Intérêts des prêts', pret_penalite: 'Pénalités de retard (prêts)', frais_dossier: 'Frais de dossier (prêts)',
  garantie: 'Garanties (dépôts et restitutions)', carte_depot: 'Autres tontines (cotisations)', carte_retrait: 'Autres tontines (retraits)', carte_frais: 'Part gardée sur les autres tontines', salaire: 'Parts et salaires du personnel', avance_salaire: 'Avances sur salaire', frais_bancaires: 'Frais bancaires'
};

// Nature de chaque catégorie pour « Gains et dépenses » : g = gain de la structure, d = dépense, n = neutre (argent des clients, prêts, transferts)
const NATURE = { carte_frais: 'g', frais: 'g', interet: 'g', autre_entree: 'g', penalite: 'g', pret_interet: 'g', pret_penalite: 'g', frais_dossier: 'g', autre_sortie: 'd', salaire: 'd', avance_salaire: 'd', frais_bancaires: 'd' };
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const nowISO = () => new Date().toISOString();
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = s => { const n = parseInt(String(s == null ? '' : s).replace(/[^\d-]/g, ''), 10); return isNaN(n) ? 0 : n; };
const fdate = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const nf = n => { const v = Math.round(n || 0); return (v < 0 ? '−' : '') + Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
function money(n) { const v = Math.round(n || 0); return (v < 0 ? '−' : '') + Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + (DB.settings.devise || 'FCFA'); }

// ---- Droits par module : Aucun (n), Voir (l), Modifier (m) — comme AcademiaGO ----
const MODS_DROITS = [
  { g: 'Membres' }, { k: 'adherents', n: 'Adhérents' },
  { g: 'Collecte et tontines' }, { k: 'cotisations', n: 'Cotisations au bureau' }, { k: 'tontines', n: 'Tontines tournantes' }, { k: 'collecte', n: 'Collecte terrain (tournée, versements)' },
  { g: 'Finances' }, { k: 'prets', n: 'Prêts (octroi, remboursements)' }, { k: 'tresorerie', n: 'Caisses (opérations, transferts)' },
  { g: 'Administration' }, { k: 'tableau', n: 'Tableau de bord' }, { k: 'personnel', n: 'Personnel (fiches de l’équipe)' }, { k: 'paie', n: 'Paie du personnel' }, { k: 'import', n: 'Importer des données' }, { k: 'parametres', n: 'Paramétrage de la structure' }, { k: 'journal', n: 'Journal d’audit' }, { k: 'corrections', n: 'Corrections (Modifier : tout annuler, rétablir, doublons, imports · Voir : seulement ses propres saisies du jour, avant remise au bureau)' }
];
const CLES_DROITS = MODS_DROITS.filter(m => m.k).map(m => m.k);
const NIV = { n: 'Aucun accès', l: 'Voir', m: 'Modifier' };
const dr = (spec) => { const d = {}; CLES_DROITS.forEach(k => d[k] = spec[k] || 'n'); return d; };
const MODELES = {
  directeur: { label: 'Directeur', d: dr({}) },
  caissier: { label: 'Caissier', d: dr({ adherents: 'm', cotisations: 'm', tontines: 'm', collecte: 'l', prets: 'm', tresorerie: 'm', tableau: 'l' }) },
  collecteur: { label: 'Collecteur', d: dr({ adherents: 'l', collecte: 'm', corrections: 'l' }), siens: true },
  agent: { label: 'Agent de crédit', d: dr({ adherents: 'm', cotisations: 'l', tontines: 'l', prets: 'm', tableau: 'l' }) },
  controleur: { label: 'Contrôleur', d: dr({ adherents: 'l', cotisations: 'l', tontines: 'l', collecte: 'l', prets: 'l', tresorerie: 'l', tableau: 'l', journal: 'l' }) },
  aucun: { label: 'Sans accès', d: dr({}) }
};
const CATS_DEFAUT = [
  { id: 'cat-dir', nom: 'Direction', un: 'un membre de la direction', couleur: '#16211C', prefixe: 'DIR', modele: 'directeur' },
  { id: 'cat-cai', nom: 'Caissiers', un: 'un caissier', couleur: '#2B6CB0', prefixe: 'CAI', modele: 'caissier' },
  { id: 'cat-col', nom: 'Collecteurs', un: 'un collecteur', couleur: '#1E9E5A', prefixe: 'COL', modele: 'collecteur' },
  { id: 'cat-agc', nom: 'Agents de crédit', un: 'un agent de crédit', couleur: '#8E44AD', prefixe: 'AGC', modele: 'agent' },
  { id: 'cat-ctr', nom: 'Contrôleurs', un: 'un contrôleur', couleur: '#D68910', prefixe: 'CTR', modele: 'controleur' },
  { id: 'cat-ent', nom: 'Entretien et sécurité', un: 'une personne', couleur: '#5D6D7E', prefixe: 'ENT', modele: 'aucun' }
];
function persCats() { return (DB.settings.equipe && DB.settings.equipe.length) ? DB.settings.equipe : CATS_DEFAUT; }
const persCat = id => persCats().find(c => c.id === id) || null;
function nextMatPers(prefixe) { DB.seq = DB.seq || {}; let m; do { DB.seq[prefixe] = (DB.seq[prefixe] || 0) + 1; m = prefixe + '-' + String(DB.seq[prefixe]).padStart(3, '0'); } while (DB.users.some(u => u.matricule === m)); return m; }
// Niveau d'un compte pour un module
function niveau(u, k) { if (!u) return 'n'; if (u.modele === 'directeur') return 'm'; const v = u.niveaux && u.niveaux[k]; return v || ((MODELES[u.modele] || MODELES.aucun).d[k]) || 'n'; }
function seulementSiens(u) { if (!u || u.modele === 'directeur') return false; if (u.f && u.f.siens != null) return !!u.f.siens; return !!(MODELES[u.modele] || {}).siens; }
function estPersonnalise(u) { if (u.modele === 'directeur') return false; const b = (MODELES[u.modele] || MODELES.aucun).d; return CLES_DROITS.some(k => niveau(u, k) !== (b[k] || 'n')) || seulementSiens(u) !== !!(MODELES[u.modele] || {}).siens; }
function personne(o) {
  const cat = persCat(o.categorieId) || CATS_DEFAUT[1];
  return Object.assign({ id: uid('u'), matricule: '', categorieId: cat.id, nom: '', prenom: '', genre: '', telephone: '', email: '', titre: '', login: null, actif: true, modele: cat.modele, niveaux: Object.assign({}, (MODELES[cat.modele] || MODELES.aucun).d), f: {}, poste: (MODELES[cat.modele] || MODELES.aucun).label, accesEnvoye: null }, o);
}

function seed() {
  const db = {
    settings: { nom: 'Mutuelle Espoir Épargne', sigle: 'MEE', contacts: 'Lomé, Bè · +228 90 00 00 00', couleur: '#1F6F50', devise: 'FCFA', taux: 5, fraisAdhesion: 2000,
      categories: ['Commerçants', 'Artisans', 'Groupe femmes'], equipe: JSON.parse(JSON.stringify(CATS_DEFAUT)),
      modules: { cotisations: true, tontines: false, collecte: true, tresorerie: true }, epargne: Object.assign({}, EP0) },
    users: [],
    comptes: [{ id: 'k1', nom: 'Caisse principale', actif: true, terrain: false, banque: false }, { id: 'k2', nom: 'Banque A', actif: true, terrain: false, banque: true }, { id: 'k3', nom: 'Chez les collecteurs (à verser)', actif: true, terrain: true, banque: false }],
    adherents: [], cotisations: [], paiements: [], epargnes: [], tontines: [], remises: [], ops: [], journal: [], carnets: [], demandes: [], prets: [], remboursements: [], paies: [], avances: [], seq: { adh: 0, DIR: 1, CAI: 1, COL: 2, pret: 0 }
  };
  const P = (id, cat, mod, mat, login, pass, nom, prenom, genre, tel) => Object.assign({ id, matricule: mat, categorieId: cat, nom, prenom, genre, telephone: tel, email: '', titre: '', login, pass, actif: true, modele: mod, niveaux: Object.assign({}, MODELES[mod].d), f: {}, poste: MODELES[mod].label, accesEnvoye: null });
  db.users = [P('u1', 'cat-dir', 'directeur', 'DIR-001', 'admin', 'admin123', 'AGBEKO', 'Komla', 'H', '22890000001'), P('u2', 'cat-cai', 'caissier', 'CAI-001', 'caisse', 'caisse123', 'MENSAH', 'Afi', 'F', '22890000002'),
    P('u3', 'cat-col', 'collecteur', 'COL-001', 'kodjo', 'collecte123', 'ADJOVI', 'Kodjo', 'H', '22890112233'), P('u4', 'cat-col', 'collecteur', 'COL-002', 'yawa', 'collecte123', 'KPODAR', 'Yawa', 'F', '22891445566')];
  const people = [
    ['Mme', 'KOFFI', 'Ama', 'Commerçants', '90123456', 'u3'], ['M.', 'AMEGAN', 'Kossi', 'Artisans', '91234567', 'u3'], ['Mme', 'DOGBE', 'Akossiwa', 'Groupe femmes', '92345678', 'u3'],
    ['M.', 'LAWSON', 'Edem', 'Commerçants', '93456789', 'u4'], ['Mme', 'SENAH', 'Abla', 'Groupe femmes', '97654321', 'u4'], ['Mlle', 'ATTIOGBE', 'Elom', 'Commerçants', '98765432', 'u4'],
    ['M.', 'KUMAKO', 'Yao', 'Artisans', '99887766', null], ['Mme', 'AFAWOUBO', 'Enyonam', 'Groupe femmes', '90908070', null]
  ];
  people.forEach(([civ, nom, prenom, cat, tel, col], i) => {
    db.seq.adh++;
    db.adherents.push({ id: 'a' + (i + 1), matricule: 'ADH-' + String(db.seq.adh).padStart(4, '0'), civilite: civ, nom, prenom, categorie: cat, telephone: tel, email: '', adresse: 'Lomé', dateAdhesion: daysAgo(60 - i), collecteurId: col, typeCompte: i % 2 ? 'tontine' : 'compte' });
  });
  const op = (compteId, sens, montant, date, libelle, categorie, origine, tiers) => db.ops.push({ id: uid('o'), compteId, sens, montant, date, libelle, reference: '', tiers: tiers || '', categorie, origine: origine || null, cloture: false, userId: 'u1' });
  op('k2', 'entree', 1500000, daysAgo(60), 'Apport en capital des fondateurs', 'apport');
  op('k1', 'entree', 300000, daysAgo(59), 'Retrait banque vers caisse', 'transfert'); op('k2', 'sortie', 300000, daysAgo(59), 'Retrait banque vers caisse', 'transfert');
  db.adherents.forEach(a => op('k1', 'entree', 2000, a.dateAdhesion, 'Frais d’adhésion ' + a.prenom + ' ' + a.nom, 'frais', { m: 'adherent', id: a.id }, a.id));
  // Collecte journalière des 6 derniers jours
  const amounts = { a1: 2000, a2: 1500, a3: 1000, a4: 3000, a5: 1000, a6: 500 };
  db.adherents.forEach(a => { a.ouverture = a.dateAdhesion; a.mises = [{ depuis: a.dateAdhesion, montant: amounts[a.id] || 500 }]; });
  for (let d = 6; d >= 1; d--) {
    Object.keys(amounts).forEach(aid => {
      const a = db.adherents.find(x => x.id === aid);
      const c = { id: uid('c'), adherentId: aid, montant: amounts[aid], paye: 0, date: daysAgo(d), compteId: 'k3', tontineId: null, collecteurId: a.collecteurId, userId: a.collecteurId };
      db.cotisations.push(c);
      op('k3', 'entree', c.montant, c.date, 'Cotisation ' + a.prenom + ' ' + a.nom, 'cotisation', { m: 'cotisation', id: c.id }, aid);
    });
    // Versements des collecteurs au bureau (Yawa a un petit écart le jour 2)
    [['u3', 4500], ['u4', d === 2 ? 4000 : 4500]].forEach(([u, m]) => {
      op('k3', 'sortie', m, daysAgo(d), 'Versement collecteur ' + (u === 'u3' ? 'Kodjo' : 'Yawa'), 'transfert', { m: 'versement', id: u });
      op('k1', 'entree', m, daysAgo(d), 'Versement collecteur ' + (u === 'u3' ? 'Kodjo' : 'Yawa'), 'transfert', { m: 'versement', id: u });
    });
  }
  // Tontine tournante : 5 membres × 25 000, hebdomadaire
  const t = { id: 't1', nom: 'Tontine du marché de Bè', part: 25000, frequence: 7, debut: daysAgo(14), membres: ['a1', 'a3', 'a5', 'a7', 'a8'], statut: 'active' };
  db.tontines.push(t);
  [0, 1, 2].forEach(tour => {
    const date = addDays(t.debut, tour * 7);
    if (date > today()) return;
    t.membres.forEach((mid, i) => {
      if (tour === 2 && i === 4) return; // Enyonam en retard sur le tour 3
      const c = { id: uid('c'), adherentId: mid, montant: 25000, paye: 0, date, compteId: 'k1', tontineId: t.id, collecteurId: null, userId: 'u2' };
      db.cotisations.push(c);
      const a = db.adherents.find(x => x.id === mid);
      op('k1', 'entree', 25000, date, nomTontine(t) + ' · ' + a.prenom + ' ' + a.nom, 'cotisation', { m: 'cotisation', id: c.id }, mid);
    });
  });
  [['a1', 0], ['a3', 1]].forEach(([mid, tour]) => {
    const r = { id: uid('r'), tontineId: 't1', tour: tour + 1, adherentId: mid, montant: 125000, date: addDays(t.debut, tour * 7), compteId: 'k1' };
    db.remises.push(r);
    const a = db.adherents.find(x => x.id === mid);
    op('k1', 'sortie', 125000, r.date, 'Cagnotte tour ' + r.tour + ' · ' + a.prenom + ' ' + a.nom, 'remise', { m: 'remise', id: r.id }, mid);
  });
  if (typeof seedPrets === 'function') seedPrets(db, op);
  db.journal.push({ at: nowISO(), user: 'Système', action: 'Données de démonstration chargées' });
  return db;
}

let DB = null;
function load() { try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; } if (!DB || !DB.settings) { DB = seed(); } migrate(); save(); }
function save(depuisServeur) { ENC_CACHE = null; try { if (!depuisServeur) cartesTick(); } catch (e) {} try { if (!depuisServeur && typeof pretsTontineTick === 'function' && pretsTontineTick()) ENC_CACHE = null; } catch (e) { console.error(e); } try { localStorage.setItem(KEY, JSON.stringify(DB)); if (!depuisServeur && typeof SYNC !== 'undefined') SYNC.planifier(); return true; } catch (e) { return false; } }
// Mise à niveau des données des versions précédentes
function migrate() {
  DB.users.forEach(u => { if (u.pass != null) setPass(u, u.pass); });
  // 0.3 -> 0.4 : postes et cases à cocher remplacés par catégories + niveaux Aucun / Voir / Modifier
  if (DB.settings && !DB.settings.equipe) { DB.settings.equipe = JSON.parse(JSON.stringify(CATS_DEFAUT)); delete DB.settings.postes; }
  DB.users.forEach(u => {
    if (u.modele) return;
    const ancien = u.droits || {}, has = (m, a) => !!(ancien[m] && ancien[m][a]);
    const lvl = m => (has(m, 'ajouter') || has(m, 'modifier') || has(m, 'supprimer')) ? 'm' : has(m, 'voir') ? 'l' : 'n';
    const toutes = Object.keys(ancien).length && Object.values(ancien).every(x => Object.values(x).every(Boolean));
    u.modele = toutes || u.poste === 'Administrateur' ? 'directeur' : u.poste === 'Caissier' ? 'caissier' : u.poste === 'Collecteur' ? 'collecteur' : u.poste === 'Contrôleur' ? 'controleur' : 'caissier';
    const cat = persCats().find(c => c.modele === u.modele) || persCats()[1];
    u.categorieId = cat.id; u.poste = MODELES[u.modele].label;
    u.niveaux = dr({ adherents: lvl('adherents'), cotisations: lvl('cotisations'), tontines: lvl('tontines'), collecte: lvl('collecte'), tresorerie: lvl('tresorerie'), cloture: has('tresorerie', 'supprimer') ? 'm' : 'n', tableau: lvl('tableau'), personnel: lvl('utilisateurs'), import: has('parametres', 'modifier') ? 'm' : 'n', parametres: lvl('parametres'), journal: lvl('journal') });
    u.f = {}; delete u.droits;
    if (!u.matricule) u.matricule = nextMatPers(cat.prefixe);
    ['genre', 'telephone', 'titre'].forEach(x => { if (u[x] == null) u[x] = ''; });
  });
  (DB.journal || []).forEach(j => { if (!j.id) j.id = uid('j'); });
  // 0.5 -> 0.6 : épargne par cycle, carnets, demandes
  ['carnets', 'demandes', 'carte', 'cartes', 'epargnes', 'annulations', 'imports'].forEach(t => { if (!Array.isArray(DB[t])) DB[t] = []; });
  // 0.8 : les cotisations des collecteurs déjà saisies sont considérées comme remises au caissier
  if (DB.settings && !DB.settings.versBase) { const vb = {}; (DB.ops || []).forEach(o => { if (o.origine && o.origine.m === 'versement' && o.sens === 'sortie') vb[o.origine.id] = (vb[o.origine.id] || 0) + o.montant; }); DB.settings.versBase = vb; (DB.cotisations || []).forEach(c => { if (c.collecteurId) c.encaisse = true; }); }
  delete DB.clotures; delete DB.deblocages;
  if (DB.settings && !DB.settings.epargne) DB.settings.epargne = Object.assign({}, EP0);
  DB.adherents.forEach(a => { if (!a.ouverture) a.ouverture = a.dateAdhesion || today(); if (!a.mises) a.mises = [{ depuis: a.ouverture, montant: ep().miseDefaut }]; assurerCarnet(a); });
  // 0.6 -> 0.7 : prêts, paie, avances, réglages
  ['prets', 'remboursements', 'paies', 'avances'].forEach(t => { if (!Array.isArray(DB[t])) DB[t] = []; });
  if (DB.seq && DB.seq.pret == null) DB.seq.pret = DB.prets.length;
  if (DB.settings && !DB.settings.prets) DB.settings.prets = JSON.parse(JSON.stringify(PR0));
  if (DB.settings && !DB.settings.paie) DB.settings.paie = { part: null };
  if (DB.settings && !DB.settings.carnet) DB.settings.carnet = Object.assign({}, CARNET0);
  if (DB.settings && DB.settings.modules && DB.settings.modules.prets == null) DB.settings.modules.prets = true;
  DB.adherents.forEach(a => { if (!a.typeCompte) a.typeCompte = 'compte'; ['profession', 'prevenirNom', 'prevenirTel', 'prevenirLien'].forEach(k => { if (a[k] == null) a[k] = ''; }); });
  DB.users.forEach(u => { if (!u.paie) u.paie = { base: 0, part: null, terrain: u.modele === 'collecteur' }; });
  if (DB.settings && DB.settings.email == null) DB.settings.email = '';
  if (DB.settings && DB.settings.envoiAuto == null) DB.settings.envoiAuto = false;
  // 0.9.2 : caisses du bureau / banques, comptes épargne, plus de clôture
  DB.comptes.forEach(c => { if (c.banque == null) c.banque = !c.terrain && /banque|bank|bq|ecobank|orabank|uba|btci|coris|bia|sunu|nsia|cca/i.test(c.nom || ''); });
  migrerComptesEpargne();
  DB.adherents.forEach(a => { a.typeCompte = a.epargneOuvert ? 'compte' : 'tontine'; });
  const e = DB.settings && DB.settings.epargne; if (e && e.commission === 'mise' && !e.nbMises) e.nbMises = 1;
  DB.version = VERSION;
}
// Les anciens « comptes » importés (sections marquées compte) deviennent les comptes épargne des clients.
// Rejouable sans risque (identifiants gardés) : une ligne revenue du serveur est déplacée à nouveau.
function migrerComptesEpargne() {
  if (!DB.settings) return; const S0 = DB.settings, secs = S0.sections || [];
  const ids = new Set((S0.secEpargne || []).concat(secs.filter(x => x.compte).map(x => x.id)));
  if (!S0.v092) {
    const aucunCompteImporte = !ids.size;
    DB.adherents.forEach(a => { if (!a.epargneOuvert && a.typeCompte === 'compte' && aucunCompteImporte) { a.epargneOuvert = ouvertureDe(a); a.epargneMigre = true; } });
    S0.v092 = true;
  }
  if (!ids.size) return; S0.secEpargne = [...ids];
  const deja = new Set((DB.epargnes || []).map(x => x.id));
  (DB.carte || []).filter(x => ids.has(x.sectionId)).forEach(x => {
    if (!deja.has(x.id)) DB.epargnes.push({ id: x.id, adherentId: x.adherentId, date: x.date, sens: x.part ? 'retrait' : x.sens, montant: x.montant, motif: x.reprise ? 'reprise' : x.part ? 'frais' : 'especes', libelle: x.motif || '', compteId: x.compteId || null, reference: x.reference || '', collecteurId: x.collecteurId || null, encaisse: x.encaisse || false, userId: x.userId || null, numero: x.numero || '' });
    const a = adh(x.adherentId); if (a && !a.epargneOuvert) a.epargneOuvert = x.date;
  });
  DB.carte = (DB.carte || []).filter(x => !ids.has(x.sectionId));
  S0.sections = secs.filter(x => !ids.has(x.id));
  DB.adherents.forEach(a => { if (a.sections) a.sections = a.sections.filter(id => !ids.has(id)); if (a.numerosComptes) Object.keys(a.numerosComptes).forEach(k => { if (ids.has(k)) { a.numeroEpargne = a.numeroEpargne || a.numerosComptes[k]; delete a.numerosComptes[k]; } }); });
}
const SESSION = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return SESSION[k] || null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} SESSION[k] = v; }, del(k) { try { sessionStorage.removeItem(k); } catch (e) {} delete SESSION[k]; } };

// ---- Session et droits ----
function me() { const id = SESSION.get('mf_user'); if (id === '__proprio' && typeof estProprio === 'function' && estProprio()) return PROPRIO; return DB.users.find(u => u.id === id && u.actif) || null; }
const nomTontine = t => /^tontine\b/i.test(t.nom) ? t.nom : 'Tontine ' + t.nom;
function moduleOn(m) { return DB.settings.modules[m] !== false; }
function can(m, a) {
  const u = me(); if (!u) return false;
  let k = m === 'utilisateurs' ? 'personnel' : m === 'rapports' ? 'tableau' : m;   const n = niveau(u, k); return (a === 'voir' || a === 'editer') ? n !== 'n' : n === 'm';
}
const estDirecteur = () => { const u = me(); return !!(u && u.modele === 'directeur'); };
const DENIED = 'Accès non autorisé par le directeur.';
function audit(action) { const u = me(); DB.journal.unshift({ id: uid('j'), at: nowISO(), user: u ? u.prenom + ' ' + u.nom : '—', action }); if (DB.journal.length > 2000) DB.journal.length = 2000; }

// ---- Helpers métier ----
const adh = id => DB.adherents.find(a => a.id === id);
const adhName = id => { const a = adh(id); return a ? a.prenom + ' ' + a.nom : '—'; };
const compte = id => DB.comptes.find(c => c.id === id);
const userName = id => { if (id === '__proprio') return 'Propriétaire SOLIDOR'; const u = DB.users.find(x => x.id === id); return u ? u.prenom + ' ' + u.nom : '—'; };
const collecteurs = () => DB.users.filter(u => u.modele === 'collecteur' && u.actif);
// Personnes qui suivent des clients sur le terrain (collecteurs + caissiers ou autres qui vont aussi sur le terrain)
const agentsTerrain = () => DB.users.filter(u => u.actif && (u.modele === 'collecteur' || (u.paie && u.paie.terrain)));
const sexe = a => a.civilite === 'M.' ? 'H' : 'F';

function addOp(o) { const x = Object.assign({ id: uid('o'), reference: '', tiers: '', origine: null, cloture: false, userId: (me() || {}).id }, o); DB.ops.push(x); return x; }
function removeOpsOf(m, id) { DB.ops = DB.ops.filter(o => !(o.origine && o.origine.m === m && o.origine.id === id)); }
function soldeCompte(id) { return DB.ops.filter(o => o.compteId === id).reduce((s, o) => s + (o.sens === 'entree' ? o.montant : -o.montant), 0); }
function soldeTotal() { return DB.comptes.reduce((s, c) => s + soldeCompte(c.id), 0); }

// Épargne collectée (hors tontine)
function epargneLignes(aid) { return DB.cotisations.filter(c => c.adherentId === aid && !c.tontineId).sort((a, b) => a.date.localeCompare(b.date)); }
function epargneSolde(aid) { return soldes(aid).total; }

// ===== Tontine journalière : le carnet =====
// Une page par mois, toujours 31 cases, quel que soit le mois (février compris). Chaque versement remplit les cases
// de la page, avec la date du versement. La structure garde une mise par page (réglable) : le client garde le reste.
// Les cases non remplies restent vides à la fin du mois ; une ancienne page peut être complétée plus tard.
// L'argent du carnet est sur le « compte tontine » du client : il peut le retirer (en présentant son carnet)
// ou le virer sur son compte épargne, à tout moment.
const EP0 = { commission: 'mise', nbMises: 1, pct: 3, miseDefaut: 500, fraisDuplicata: 500, filigrane: '', fraisEpargne: 1000, multiples: '2,3', prevenir: true };
// Réglages par défaut des prêts (chaque structure les change)
const PR0 = { produits: [], coutAnnuel: true, textes: {
  j1: 'Bonjour {civilite} {nom}, petit rappel de {structure} : votre échéance de {montant} est prévue demain, le {date}. {collecteurPhrase}Merci de votre confiance !',
  jp1: 'Bonjour {civilite} {nom}, nous n’avons pas encore reçu votre échéance de {montant} prévue hier. C’est peut-être un simple oubli : vous pouvez la remettre à {collecteurOuAgence} ou passer à l’agence. Merci !',
  jp7: 'Bonjour {civilite} {nom}, votre échéance de {montant} du {date} reste impayée. Une pénalité de retard s’applique selon votre contrat ({penalite} à ce jour). Contactez-nous au {telephone} si vous rencontrez une difficulté, nous pouvons en discuter.' } };
const CARNET0 = { mode: 'carte', couverture: 'vierge', pagesTontine: 12, pagesEpargne: 2, pagesPret: 2, miseVide: true };
const ep = () => Object.assign({}, EP0, DB.settings.epargne || {});
const pad2 = n => String(n).padStart(2, '0');
function ajoutMois(d, k, jour) { const y = +d.slice(0, 4), m0 = +d.slice(5, 7) - 1 + k; const Y = y + Math.floor(m0 / 12), M = ((m0 % 12) + 12) % 12; const der = new Date(Date.UTC(Y, M + 1, 0)).getUTCDate(); return Y + '-' + pad2(M + 1) + '-' + pad2(Math.min(jour, der)); }
const CASES = 31;
const MOIS_P = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const moisCle = d => String(d || '').slice(0, 7);
const moisIdx = k => +k.slice(0, 4) * 12 + (+k.slice(5, 7)) - 1;
const cleIdx = i => Math.floor(i / 12) + '-' + pad2(i % 12 + 1);
const nomPage = k => MOIS_P[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
const ouvertureDe = a => a.ouverture || a.dateAdhesion || today();
const ouvIdx = a => moisIdx(moisCle(ouvertureDe(a)));
const jourDe = c => c.jour || c.date;
// Page du carnet d'une cotisation : celle choisie à l'encaissement, sinon le mois du versement
const pageCle = c => c.page || moisCle(jourDe(c));
const nLigne = (a, c) => moisIdx(pageCle(c)) - ouvIdx(a);
// Page n (0 = mois d'ouverture du carnet) : du 1er au dernier jour du mois, mais toujours 31 cases
function cycleBornes(a, n) { const cle = cleIdx(ouvIdx(a) + n), du = cle + '-01'; return { n, cle, du, au: addDays(ajoutMois(du, 1, 1), -1) }; }
function cycleDe(a, d) { return cycleBornes(a, moisIdx(moisCle(d)) - ouvIdx(a)); }
const pageDe = (a, cle) => cycleBornes(a, moisIdx(cle) - ouvIdx(a));
function miseStd(a, n) {
  const debut = cycleBornes(a, n).du, l = (a.mises || []).slice().sort((x, y) => x.depuis.localeCompare(y.depuis));
  let m = l.length ? l[0].montant : ep().miseDefaut; l.forEach(x => { if (x.depuis <= debut) m = x.montant; }); return m;
}
// ===== Cartes de tontine =====
// Une carte = une mise par jour, avec son numéro (C00001…). Le client peut avoir plusieurs cartes : la mise du jour
// est alors la somme des mises, et la structure prend une mise par carte. Chaque mois, ses cartes continuent
// (sauf celles qu'il arrête : une carte arrêtée s'arrête tout de suite, l'argent reste sur son compte tontine).
const cartesCycle = (aid, n) => (DB.cartes || []).filter(k => k.adherentId === aid && k.n === n && !k.annulee);
const cartesDe = aid => (DB.cartes || []).filter(k => k.adherentId === aid && !k.annulee).sort((x, y) => (x.n - y.n) || (x.numero || '').localeCompare(y.numero || ''));
function numCarte() { DB.seq = DB.seq || {}; DB.seq.carte = (DB.seq.carte || 0) + 1; return 'C' + String(DB.seq.carte).padStart(5, '0'); }
function miseDe(a, n) { const L = cartesCycle(a.id, n); return L.length ? L.reduce((s, k) => s + (+k.mise || 0), 0) : miseStd(a, n); }
function nouvelleCarte(a, n, mise, o) { o = o || {}; const k = { id: o.id || uid('kt'), numero: o.numero || numCarte(), adherentId: a.id, n, mise: +mise || 0, creeLe: o.date || today(), stop: false }; DB.cartes.push(k); return k; }
// Toutes les cartes du mois sont arrêtées : plus de cotisation possible tant qu'une nouvelle carte n'est pas ouverte
const cartesArretees = (a, n) => { const L = cartesCycle(a.id, n); return L.length > 0 && L.every(k => k.stop); };
// Crée les cartes des pages qui ont reçu des cotisations, dans l'ordre (numéros à la suite pour toute la structure)
function assurerCartes(ids) {
  if (!DB || !Array.isArray(DB.cartes)) return 0; const besoin = [];
  ids.forEach(id => { const a = adh(id); if (!a) return; const ns = new Set(); epargneLignes(id).forEach(c => { if (!c.reprise) ns.add(nLigne(a, c)); });
    ns.forEach(n => { if (!cartesCycle(id, n).length) besoin.push([a, n, cycleBornes(a, n).du]); }); });
  besoin.sort((x, y) => x[2].localeCompare(y[2]) || (x[0].matricule || '').localeCompare(y[0].matricule || '') || x[1] - y[1]).forEach(([a, n, du]) => {
    if (cartesCycle(a.id, n).length) return; let p = n - 1, prev = []; while (p >= n - 3 && !(prev = cartesCycle(a.id, p)).length) p--;
    const plus = prev.length > 1; prev = prev.filter(k => !k.stop);
    const id = i => 'kt-' + a.id + '-' + n + '-' + i; if (plus && prev.length) prev.forEach((k, i) => nouvelleCarte(a, n, k.mise, { date: du, id: id(i) })); else nouvelleCarte(a, n, miseStd(a, n), { date: du, id: id(0) });
  });
  return besoin.length;
}
let CART_IDX = 0;
function cartesTick() { const u = typeof me === 'function' ? me() : null; if (u && (u.modele === 'collecteur' || (typeof seulementSiens === 'function' && seulementSiens(u)))) return 0; const L = DB.cotisations || []; if (CART_IDX > L.length) CART_IDX = 0; const ids = new Set(); for (let i = CART_IDX; i < L.length; i++) if (!L[i].tontineId) ids.add(L[i].adherentId); CART_IDX = L.length; return ids.size ? assurerCartes([...ids]) : 0; }
// État d'une carte sur sa page : cotisé (réparti entre les cartes de la page selon leur mise), objectif de 31 cases
function etatCarte(a, k) {
  const b = cycleBornes(a, k.n), L = cotisCycle(a, b), cot = L.reduce((x, c) => x + c.montant, 0), tot = miseDe(a, k.n) || 1;
  const part = Math.round(cot * (+k.mise || 0) / tot), com = cot ? Math.round(commissionDe(a, k.n, cot) * (+k.mise || 0) / tot) : 0, obj = (+k.mise || 0) * CASES;
  const etat = k.stop ? 'arretee' : b.au < today() ? 'terminee' : part >= obj ? 'pleine' : 'encours';
  return { b, cotise: part, mise: com, net: Math.max(0, part - com), objectif: obj, etat };
}
const cotisCycle = (a, b) => epargneLignes(a.id).filter(c => !c.reprise && nLigne(a, c) === b.n);
// Part de la structure sur une page : X mises par page (1 par défaut), un % du cotisé, ou rien
function commissionDe(a, n, cotise) { if (cotise <= 0) return 0; const e = ep(); if (e.commission === 'aucune') return 0; if (e.commission === 'pct') return Math.round(cotise * (+e.pct || 0) / 100); return Math.min(miseDe(a, n) * Math.max(1, +e.nbMises || 1), cotise); }
// Montant d'une page pleine pour le client (31 cases moins la part de la structure)
function netPagePleine(a, n) { const m = miseDe(a, n) || 0; return Math.max(0, m * CASES - commissionDe(a, n, m * CASES)); }
// Les 31 cases d'une page : montant et date de chaque case (dans l'ordre des versements)
function casesPage(a, n) {
  const b = cycleBornes(a, n), mise = miseDe(a, n) || 0, L = cotisCycle(a, b).slice().sort((x, y) => x.date.localeCompare(y.date) || (x.id < y.id ? -1 : 1));
  const cases = Array.from({ length: CASES }, (_, i) => ({ k: i + 1, montant: 0, date: '' })); let i = 0, surplus = 0;
  const total = L.reduce((s, c) => s + c.montant, 0);
  L.forEach(c => { let m = c.montant; while (m > 0) { if (!mise || i >= CASES) { surplus += m; break; } const x = Math.min(mise - cases[i].montant, m); cases[i].montant += x; cases[i].date = c.date; m -= x; if (cases[i].montant >= mise) i++; } });
  return { b, mise, cases, total, pleines: cases.filter(x => mise && x.montant >= mise).length, surplus };
}
// Plus de clôture du jour ni de blocage : l'argent encaissé au bureau est disponible tout de suite
const cotClose = () => false;
const estClos = () => false;
function joursNonClos() { return []; }
function clotureAuto() { return 0; }
// ===== Encaissement : l'argent d'un client compte quand il est dans les caisses de la structure =====
// Au bureau : tout de suite. Sur le terrain : quand le collecteur a remis l'argent au bureau (versement),
// les cotisations les plus anciennes du collecteur passent en premier.
var ENC_CACHE = null;
function encaissees() {
  if (ENC_CACHE) return ENC_CACHE;
  const set = new Set(), base = (DB.settings && DB.settings.versBase) || {}, verse = {};
  DB.ops.forEach(o => { if (o.origine && o.origine.m === 'versement' && o.sens === 'sortie') verse[o.origine.id] = (verse[o.origine.id] || 0) + o.montant; });
  const parCol = {}; DB.cotisations.forEach(c => { if (c.collecteurId && !c.encaisse && !c.reprise) (parCol[c.collecteurId] = parCol[c.collecteurId] || []).push(c); });
  (DB.carte || []).forEach(x => { if (x.collecteurId && x.sens === 'depot' && !x.encaisse && !x.reprise && !x.part) (parCol[x.collecteurId] = parCol[x.collecteurId] || []).push(x); });
  (DB.epargnes || []).forEach(x => { if (x.collecteurId && x.sens === 'depot' && !x.encaisse) (parCol[x.collecteurId] = parCol[x.collecteurId] || []).push(x); });
  Object.keys(parCol).forEach(k => { let reste = (verse[k] || 0) - (base[k] || 0); parCol[k].sort((x, y) => x.date.localeCompare(y.date) || (x.id < y.id ? -1 : 1)).forEach(c => { if (reste >= c.montant) { set.add(c.id); reste -= c.montant; } else reste = -1; }); });
  ENC_CACHE = set; return set;
}
const cotEncaissee = c => !!(c.reprise || !c.collecteurId || c.encaisse || encaissees().has(c.id));
// Part de la structure par page. closOnly : seulement l'argent déjà encaissé
function commissionsDe(a, closOnly) {
  const par = {}; epargneLignes(a.id).forEach(c => { if (c.reprise || (closOnly && !cotEncaissee(c))) return; const n = nLigne(a, c), p = par[n] = par[n] || { n, cotise: 0, date: c.date }; p.cotise += c.montant; if (c.date < p.date) p.date = c.date; });
  return Object.values(par).map(p => Object.assign(p, { montant: commissionDe(a, p.n, p.cotise) }));
}
// Compte tontine du client : ce qui est encaissé est disponible tout de suite, moins la part de la structure et les retraits ;
// ce qu'un collecteur a reçu mais pas encore remis au bureau est « en attente ».
// Un prêt sur tontine bloque ce qui reste à rembourser.
function soldes(aid) {
  const a = adh(aid); if (!a) return { bloque: 0, dispo: 0, total: 0, attente: 0 };
  const L = epargneLignes(aid), pays = DB.paiements.filter(p => p.adherentId === aid).reduce((x, p) => x + p.total, 0);
  const brut = L.reduce((x, c) => x + c.montant, 0), enc = L.filter(cotEncaissee).reduce((x, c) => x + c.montant, 0);
  const comAll = commissionsDe(a, false).reduce((x, p) => x + p.montant, 0), comEnc = commissionsDe(a, true).reduce((x, p) => x + p.montant, 0);
  const total = brut - comAll - pays;
  let dispo = Math.max(0, Math.min(enc - comEnc - pays, total)); const attente = Math.max(0, total - dispo);
  const garantie = (DB.prets || []).filter(p => p.adherentId === aid && p.garantie && p.garantie.type === 'epargne' && p.garantie.statut === 'bloquee' && p.garantie.compte !== 'epargne').reduce((x, p) => x + p.garantie.montant, 0)
    + (DB.prets || []).filter(p => p.adherentId === aid && p.type === 'tontine' && p.statut !== 'solde').reduce((x, p) => x + (typeof etatPret === 'function' ? etatPret(p).totalReste : 0), 0);
  const g = Math.min(garantie, dispo); dispo -= g;
  return { bloque: attente, attente, dispo, total, garantie: g, commission: comAll };
}
// Un montant plus grand que ce qui reste sur la page continue sur la page suivante (mois suivant)
function repartirMontant(a, debut, montant) {
  const deja = {}; epargneLignes(a.id).filter(c => !c.reprise).forEach(c => { const k = pageCle(c); deja[k] = (deja[k] || 0) + c.montant; });
  const out = []; let reste = montant, i = moisIdx(moisCle(debut)), g = 0;
  while (reste > 0 && g++ < 120) { const k = cleIdx(i), mise = miseDe(a, i - ouvIdx(a)); if (!(mise > 0)) { out.push([k, reste]); break; } const place = mise * CASES - (deja[k] || 0); if (place > 0) { const m = Math.min(place, reste); out.push([k, m]); reste -= m; } i++; }
  return out;
}
// ===== Compte épargne : ouvert avec des frais d'ouverture, dépôts et retraits libres =====
const epOuvert = a => !!(a && a.epargneOuvert);
const epLignes = aid => (DB.epargnes || []).filter(x => x.adherentId === aid).sort((x, y) => x.date.localeCompare(y.date) || (x.id < y.id ? -1 : 1));
function epGarantie(aid) { return (DB.prets || []).filter(p => p.adherentId === aid && p.garantie && p.garantie.compte === 'epargne' && p.garantie.type === 'epargne' && p.garantie.statut === 'bloquee').reduce((x, p) => x + p.garantie.montant - (p.garantie.utilise || 0), 0); }
function soldeEp(aid) { const total = epLignes(aid).reduce((s, x) => s + (x.sens === 'depot' ? x.montant : -x.montant), 0), attente = epLignes(aid).filter(x => x.sens === 'depot' && x.collecteurId && !x.encaisse && !encaissees().has(x.id)).reduce((s, x) => s + x.montant, 0), g = Math.min(Math.max(0, total - attente), epGarantie(aid)); return { total, attente, garantie: g, dispo: Math.max(0, total - attente - g) }; }
function epMouvement(a, sens, montant, o) {
  o = o || {}; DB.epargnes = DB.epargnes || [];
  const x = { id: uid('ep'), adherentId: a.id, date: o.date || today(), sens, montant, motif: o.motif || 'especes', libelle: o.libelle || '', compteId: o.compteId || null, reference: o.reference || '', pretId: o.pretId || null, collecteurId: o.collecteurId || null, userId: (me() || {}).id };
  DB.epargnes.push(x);
  if (x.compteId) addOp({ compteId: x.compteId, sens: sens === 'depot' ? 'entree' : 'sortie', montant, date: x.date, libelle: (o.libelle || (sens === 'depot' ? 'Dépôt sur le compte épargne' : 'Retrait du compte épargne')) + ' · ' + a.prenom + ' ' + a.nom, reference: x.reference, categorie: sens === 'depot' ? 'ep_depot' : 'ep_retrait', origine: { m: 'epargne', id: x.id }, tiers: a.id });
  return x;
}
// Tout ce que le client a chez nous : compte tontine + compte épargne + autres tontines
function avoirClient(aid) { return soldes(aid).total + soldeEp(aid).total + (typeof soldeCarte === 'function' ? soldeCarte(aid) : 0); }
// Caisses : l'argent des clients va dans les caisses du bureau (jamais directement en banque)
const caisseBureau = c => c.actif && !c.terrain && !c.banque;
const caissePrincipale = () => (DB.comptes.find(caisseBureau) || DB.comptes.find(c => c.actif) || DB.comptes[0] || {}).id;
// Carnets papier : numéro C-0001 (d'après le matricule), duplicatas D1, D2…
const numCarnet = a => 'C-' + ((a.matricule || '').replace(/\D/g, '') || '0000').padStart(4, '0');
const carnetsDe = aid => (DB.carnets || []).filter(c => c.adherentId === aid).sort((x, y) => (x.remis || '').localeCompare(y.remis || '') || x.rang - y.rang);
const carnetActif = aid => carnetsDe(aid).filter(c => c.etat === 'actif').pop() || null;
const libCarnet = c => c.numero + (c.type === 'duplicata' ? ' · D' + c.rang : c.type === 'remplacement' ? ' · R' + c.rang : c.type === 'renouvellement' ? ' · n°' + (c.rang + 1) : '');
function assurerCarnet(a) { if ((DB.carnets || []).some(c => c.adherentId === a.id)) return; DB.carnets.push({ id: 'car-' + a.id + '-o', adherentId: a.id, numero: numCarnet(a), type: 'origine', rang: 0, code: numCarnet(a), etat: 'actif', remis: ouvertureDe(a), motif: '', annuleLe: '', remplacePar: '' }); }
// Tontine
function tontineCotise(tid, aid) { return DB.cotisations.filter(c => c.tontineId === tid && c.adherentId === aid).reduce((s, c) => s + c.montant, 0); }
function tontineRecu(tid, aid) { return DB.remises.filter(r => r.tontineId === tid && r.adherentId === aid).reduce((s, r) => s + r.montant, 0); }
function tontineTours(t) {
  return t.membres.map((mid, i) => {
    const date = addDays(t.debut, i * t.frequence);
    const remise = DB.remises.find(r => r.tontineId === t.id && r.tour === i + 1);
    const enRetard = date <= today() ? t.membres.filter(m => DB.cotisations.filter(c => c.tontineId === t.id && c.adherentId === m).reduce((s, c) => s + c.montant, 0) < (i + 1) * t.part) : [];
    return { numero: i + 1, beneficiaireId: mid, date, remise, enRetard, montant: t.part * t.membres.length };
  });
}
function tontineTerminee(t) { return DB.remises.filter(r => r.tontineId === t.id).length === t.membres.length && t.membres.every(m => tontineCotise(t.id, m) - tontineRecu(t.id, m) === 0); }
function hasOps(aid) { return DB.cotisations.some(c => c.adherentId === aid) || DB.remises.some(r => r.adherentId === aid) || DB.tontines.some(t => t.membres.includes(aid)); }
function nextMatricule() { let m; do { DB.seq.adh++; m = 'ADH-' + String(DB.seq.adh).padStart(4, '0'); } while (DB.adherents.some(a => a.matricule === m)); return m; }

function waLink(tel, text) { let p = String(tel || '').replace(/\D/g, ''); if (p.length === 8) p = '228' + p; return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text); }
function recuTexte(r) {
  return DB.settings.nom + '\nReçu n° ' + r.numero + ' du ' + fdate(r.date) + '\n' + r.titre + '\nMembre : ' + r.membre + '\nMontant : ' + money(r.montant) + (r.detail ? '\n' + r.detail : '') + (r.bloque != null ? '\n\nCompte tontine : ' + money(r.solde) + (r.bloque ? '\n⏳ dont ' + money(r.bloque) + ' disponibles quand le collecteur aura remis l’argent au bureau' : '') : r.solde != null ? '\nSolde : ' + money(r.solde) : '') + '\nMerci de votre confiance.';
}

// ---- Mots de passe : jamais enregistrés en clair (SHA-256 + sel) ----
function sha256(str) {
  const utf8 = unescape(encodeURIComponent(str));
  const K = [], H = [], isP = n => { for (let f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; };
  for (let n = 2, c = 0; c < 64; n++) if (isP(n)) { if (c < 8) H[c] = (Math.pow(n, 1 / 2) * 4294967296) | 0; K[c++] = (Math.pow(n, 1 / 3) * 4294967296) | 0; }
  const bytes = []; for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
  const bitLen = bytes.length * 8; bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bitLen >>> (i * 8)) & 255);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    const w = []; for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
function setPass(u, pass) { u.salt = uid('s'); u.hash = sha256(u.salt + '|' + pass); delete u.pass; }
function checkPass(u, pass) { return !!u.hash && sha256(u.salt + '|' + pass) === u.hash; }

// ---- Photos et logo (stockés à part, dans IndexedDB, pour ne pas saturer la mémoire) ----
const PHOTOS = {};
const IDB = {
  db: null,
  open() { return new Promise(res => { try { const r = indexedDB.open('solidor_photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => { IDB.db = r.result; res(); }; r.onerror = () => res(); } catch (e) { res(); } }); },
  loadAll() {
    return new Promise(res => {
      if (!IDB.db) return res();
      try {
        const st = IDB.db.transaction('p').objectStore('p'); const keys = st.getAllKeys(), vals = st.getAll();
        vals.onsuccess = () => { Object.keys(PHOTOS).forEach(k => delete PHOTOS[k]); (keys.result || []).forEach((k, i) => { PHOTOS[k] = vals.result[i]; }); res(); };
        vals.onerror = () => res();
      } catch (e) { res(); }
    });
  },
  write(fn) { try { const tx = IDB.db.transaction('p', 'readwrite'); fn(tx.objectStore('p')); tx.oncomplete = () => { try { localStorage.setItem(KEY + '_photos', nowISO()); } catch (e) {} }; } catch (e) {} }
};
function setPhoto(k, v) { if (v) PHOTOS[k] = v; else delete PHOTOS[k]; IDB.write(st => v ? st.put(v, k) : st.delete(k)); if (typeof SYNC !== 'undefined') SYNC.planifier(); }
function clearPhotos() { Object.keys(PHOTOS).forEach(k => delete PHOTOS[k]); IDB.write(st => st.clear()); }
// Redimensionne une image choisie (photo carrée ou logo) pour qu'elle reste légère
function readImage(file, mode) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type)) return rej(new Error('format'));
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('lecture'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('image'));
      img.onload = () => {
        const cv = document.createElement('canvas'), g = cv.getContext('2d');
        if (mode === 'logo') {
          const s = Math.min(1, 400 / Math.max(img.width, img.height)); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
          g.drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/png'));
        } else {
          const side = Math.min(img.width, img.height), size = Math.min(240, side);
          cv.width = cv.height = size; g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
          g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size); res(cv.toDataURL('image/jpeg', 0.82));
        }
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

// ---- Exports Excel (.xlsx) et PDF ----
// spec : { name, titre, cols: [libellés], money: [index des colonnes en argent], rows: [[...]], total: bool, landscape: bool }
function exportXlsx(spec) {
  const aoa = [spec.cols].concat(spec.rows.map(r => r.map(v => v == null ? '' : v)));
  if (spec.total && spec.rows.length) aoa.push(spec.cols.map((c, i) => i === 0 ? 'TOTAL' : (spec.money || []).includes(i) ? spec.rows.reduce((s, r) => s + (Number(r[i]) || 0), 0) : ''));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = spec.cols.map((c, i) => ({ wch: Math.min(45, Math.max(10, String(c).length + 2, ...aoa.slice(1, 200).map(r => String(r[i] == null ? '' : r[i]).length + 2))) }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, spec.titre.replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31));
  XLSX.writeFile(wb, spec.name + '_' + today() + '.xlsx');
}
// Les polices de base des PDF n'ont pas certains signes : on les remplace
const pdfTxt = v => String(v == null ? '' : v).replace(/−/g, '-').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[  ]/g, ' ').replace(/→/g, '->').replace(/[–—]/g, '-').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/…/g, '...').replace(/[^\x00-\xFF]/g, '');
function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0x1F6F50; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function pdfHeader(doc, titre) {
  const s = DB.settings, W = doc.internal.pageSize.getWidth(); let x = 14;
  if (PHOTOS.logo) { try { const p = doc.getImageProperties(PHOTOS.logo); const h = 16, w = Math.min(40, h * p.width / p.height); doc.addImage(PHOTOS.logo, 'PNG', 14, 10, w, h); x = 14 + w + 4; } catch (e) {} }
  else { doc.setFillColor(...hexRgb(s.couleur)); doc.roundedRect(14, 10, 16, 16, 3, 3, 'F'); doc.setTextColor(255); doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.text(pdfTxt(s.sigle), 22, 19.5, { align: 'center' }); x = 34; }
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(pdfTxt(s.nom), x, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90); doc.text(pdfTxt(s.contacts), x, 20);
  const u = me(), ed = pdfTxt('Édité le ' + fdate(today()) + (u ? ' par ' + u.prenom + ' ' + u.nom : ''));
  if (W > 200) doc.text(ed, W - 14, 15, { align: 'right' }); else doc.text(ed, x, 25);
  doc.setDrawColor(...hexRgb(s.couleur)); doc.setLineWidth(0.6); doc.line(14, 29, W - 14, 29);
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(pdfTxt(titre), 14, 37);
  doc.setFont('helvetica', 'normal');
  return 42;
}
function pdfFooter(doc) {
  const n = doc.internal.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text(pdfTxt(DB.settings.nom + ' · SOLIDOR'), 14, H - 8); doc.text('Page ' + i + ' / ' + n, W - 14, H - 8, { align: 'right' }); }
}
function exportPdf(spec, enBase64) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: spec.landscape || spec.cols.length > 7 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const y = pdfHeader(doc, spec.titre);
  const mon = spec.money || [];
  const body = spec.rows.map(r => r.map((v, i) => pdfTxt(mon.includes(i) && typeof v === 'number' ? money(v) : v)));
  const foot = spec.total && spec.rows.length ? [spec.cols.map((c, i) => i === 0 ? 'TOTAL (' + spec.rows.length + ')' : mon.includes(i) ? pdfTxt(money(spec.rows.reduce((s, r) => s + (Number(r[i]) || 0), 0))) : '')] : undefined;
  const colStyles = {}; mon.forEach(i => { colStyles[i] = { halign: 'right' }; });
  doc.autoTable({ head: [spec.cols.map(pdfTxt)], body, foot, startY: y, margin: { left: 14, right: 14, bottom: 16 }, styles: { fontSize: 8.5, cellPadding: 1.8 }, headStyles: { fillColor: hexRgb(DB.settings.couleur) }, footStyles: { fillColor: [235, 238, 234], textColor: 20 }, columnStyles: colStyles, showFoot: 'lastPage', didParseCell: d => { if (mon.includes(d.column.index)) d.cell.styles.halign = 'right'; } });
  pdfFooter(doc);
  if (enBase64) return doc.output('datauristring').split(',')[1];
  doc.save(spec.name + '_' + today() + '.pdf');
}
function recuPdf(r, enBase64) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  let y = pdfHeader(doc, 'Reçu n° ' + r.numero) + 4;
  const line = (k, v, bold) => { doc.setFont('helvetica', 'normal'); doc.setTextColor(100); doc.setFontSize(10); doc.text(pdfTxt(k), 14, y); doc.setTextColor(20); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(bold ? 12 : 10); doc.text(doc.splitTextToSize(pdfTxt(v), 80), 60, y); y += bold ? 9 : 7; };
  line('Date', fdate(r.date)); line('Objet', r.titre); line('Membre', r.membre); line('Montant', money(r.montant), true);
  if (r.detail) line('Détail', r.detail);
  if (r.solde != null) line('Solde après opération', money(r.solde));
  y += 6; doc.setFontSize(9); doc.setTextColor(100); doc.text(pdfTxt('Merci de votre confiance.'), 14, y);
  y += 16; doc.setTextColor(20); doc.text('Signature du caissier', 14, y); doc.text('Signature du membre', 90, y);
  pdfFooter(doc);
  if (enBase64) return doc.output('datauristring').split(',')[1];
  doc.save('recu_' + r.numero + '.pdf');
}
