// ===== Import de données (Excel .xlsx / .xls / .ods ou CSV) =====
// Sert à remplir SOLIDOR au démarrage, à partir de la base que la structure possède déjà.
const normH = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const IMPORT_TYPES = {
  adherents: {
    label: 'Clients et listes de l’ancien logiciel',
    fields: {
      matricule: ['matricule', 'code', 'codeadherent', 'numero', 'numeroadherent', 'nadherent', 'nmatricule', 'id', 'n', 'no', 'num', 'nordre', 'ref', 'reference'],
      civilite: ['civilite', 'titre', 'sexe', 'genre'],
      nom: ['nom', 'nomdefamille', 'noms'],
      prenom: ['prenom', 'prenoms'],
      nomcomplet: ['nomcomplet', 'nometprenom', 'nometprenoms', 'nomprenom', 'nomprenoms', 'adherent', 'membre', 'client'],
      categorie: ['categorie', 'groupe', 'categoriegroupe', 'categorieougroupe'],
      telephone: ['telephone', 'tel', 'telephonewhatsapp', 'contact', 'numerodetelephone', 'numerotelephone', 'portable', 'mobile', 'whatsapp', 'cellulaire'],
      email: ['email', 'mail', 'courriel', 'adresseemail', 'adressemail'],
      adresse: ['adresse', 'quartier', 'ville', 'localite', 'domicile'],
      dateAdhesion: ['datedadhesion', 'dateadhesion', 'dateinscription', 'datedinscription', 'adhesion', 'date'],
      collecteur: ['collecteur', 'agent', 'agentcollecteur', 'agentdecollecte'],
      solde: ['soldeepargne', 'solde', 'epargne', 'soldedepart', 'soldededepart', 'soldeinitial', 'soldeactuel', 'soldeepargnededepart', 'soldetontine', 'soldecotisations', 'soldecarnet', 'epargnealacarte', 'alacarte', 'soldealacarte', 'soldecarte', 'soldeepargnealacarte', 'tontinejournaliere', 'soldejournalier'],
      alim: ['tontinealimentaire', 'alimentaire', 'soldealimentaire', 'tontineannuelle', 'sectionannuelle', 'epargneannuelle', 'soldetontinealimentaire'],
      mise: ['mise', 'misejournaliere', 'montantjournalier', 'cotisationjournaliere', 'misedujour'],
      statut: ['statut', 'etat', 'actif'],
      pretPrincipal: ['principal', 'principaldupret', 'principaldesprets', 'montantdupret', 'montantpret', 'pret', 'montantprete', 'montantaccorde', 'montantoctroye', 'capitalprete'],
      pretTotal: ['totalarembourser', 'montantarembourser', 'totaldupret', 'totalpret', 'arembourser', 'totaldu'],
      pretNumero: ['npret', 'nopret', 'numeropret', 'numerodupret', 'ndupret', 'refpret', 'referencepret'],
      pretDate: ['datedemande', 'datedupret', 'datepret', 'datedecaissement', 'datedeblocage', 'dateoctroi', 'datedoctroi', 'datemiseenplace'],
      compteNumero: ['ndecompte', 'numerodecompte', 'ncompte', 'nocompte', 'numerocompte'],
      compteTitre: ['titreducompte', 'typedecompte', 'libelleducompte', 'intituleducompte', 'natureducompte'],
      compteDepots: ['depots', 'totaldepots', 'totaldesdepots'],
      compteRetraits: ['retraits', 'totalretraits', 'totaldesretraits'],
      pretInterets: ['interets', 'interetsapayer', 'interetsdupret', 'interet'],
      pretMaj: ['majoration', 'majorationderetard', 'penalite', 'penalites', 'penalitesderetard'],
      pretRembourse: ['remboursements', 'remboursement', 'dejarembourse', 'montantrembourse', 'rembourse', 'totalrembourse'],
      pretReste: ['resteapayer', 'resterembourser', 'resterarembourser', 'restedu', 'restantdu', 'reste'],
      prochaine: ['prochaineecheance', 'dateprochaineecheance', 'prochainecheance'],
      nbEcheances: ['echeancesrestantes', 'nombredecheancesrestantes', 'nbecheances', 'nombreecheances']
    },
    modele: [['Matricule', 'Civilité', 'Nom', 'Prénom', 'Catégorie', 'Téléphone', 'E-mail', 'Adresse', 'Date d’adhésion', 'Collecteur', 'Tontine journalière', 'Tontine alimentaire', 'Prêt (reste)'],
      ['', 'Mme', 'KOFFI', 'Ama', 'Commerçants', '90123456', '', 'Bè, Lomé', '15/03/2025', 'Kodjo ADJOVI', 45000],
      ['ADH-0120', 'M.', 'AMEGAN', 'Kossi', 'Artisans', '91234567', 'kossi@exemple.com', 'Tokoin', '02/01/2026', '', 0]],
    aide: ['Une ligne par adhérent (seul le nom est obligatoire), ou une fiche client par fichier : choisissez plusieurs fiches d’un coup.', 'Colonnes reconnues en plus : solde tontine journalière (ou « épargne à la carte »), tontine alimentaire, mise, statut, et pour un prêt en cours : principal, intérêts, remboursé, reste, prochaine échéance, échéances restantes.', 'Réimporter met à jour les clients déjà présents (même matricule) : coordonnées, photo, et soldes corrigés par une écriture de reprise.', 'Listes reconnues d’un ancien logiciel : liste des prêts, des comptes, des cartes, des cotisations, des remboursements de cotisations, et mouvements de trésorerie. Choisissez-les toutes en même temps avec les fiches : chaque information va à sa place, et un réimport ne crée pas de doublon.', 'Vous pouvez choisir en même temps les fiches clients, la liste des prêts et la liste des comptes : SOLIDOR regroupe tout par client. Une liste partielle ne touche que ce qu’elle contient (une liste des prêts ne change ni l’épargne ni les téléphones).', 'Matricule vide : SOLIDOR en crée un (ADH-0001…).', 'Civilité : M., Mme ou Mlle (ou Sexe : H / F).',
      'Date au format JJ/MM/AAAA.', 'Collecteur : prénom et nom, ou identifiant, d’un utilisateur existant.', 'Solde épargne : l’épargne que le membre a déjà chez vous. Elle est reprise sans mouvement de caisse.',
      'On peut aussi avoir une seule colonne « Nom complet » (NOM puis prénoms).']
  },
  personnel: {
    label: 'Personnel',
    fields: {
      matricule: ['matricule', 'code', 'n', 'no', 'num', 'numero', 'id'],
      nom: ['nom', 'nomdefamille', 'noms'], prenom: ['prenom', 'prenoms'],
      nomcomplet: ['nomcomplet', 'nometprenom', 'nometprenoms', 'nomprenom', 'agent', 'employe', 'personnel'],
      genre: ['genre', 'sexe', 'civilite', 'titrecivil'],
      telephone: ['telephone', 'tel', 'contact', 'portable', 'mobile', 'whatsapp', 'numerodetelephone'],
      email: ['email', 'mail', 'courriel', 'adresseemail'],
      titre: ['titre', 'fonction', 'poste', 'role']
    },
    modele: [['Nom', 'Prénom', 'Genre', 'Téléphone', 'E-mail', 'Fonction'], ['ADJOVI', 'Kodjo', 'H', '90112233', '', 'Chef collecteur'], ['KPODAR', 'Yawa', 'F', '91445566', 'yawa@exemple.com', '']],
    aide: ['Une ligne par personne. Nom obligatoire.', 'Toutes les personnes du fichier vont dans la catégorie choisie ci-dessus (Collecteurs, Caissiers…) avec ses droits.', 'Genre : H ou F (ou M., Mme).', 'Matricule et identifiant créés automatiquement, avec un mot de passe provisoire à envoyer depuis la page Personnel.']
  },
  cotisations: {
    label: 'Cotisations (historique)',
    fields: {
      date: ['date', 'datecotisation', 'datedeversement', 'jour'],
      matricule: ['matricule', 'code', 'codeadherent', 'numeroadherent', 'nadherent'],
      membre: ['membre', 'adherent', 'nom', 'nomcomplet', 'nometprenom', 'nometprenoms', 'client'],
      montant: ['montant', 'montantverse', 'somme', 'cotisation', 'versement'],
      paye: ['dejarendu', 'montantpaye', 'paye', 'rendu', 'retire'],
      type: ['type', 'tontine', 'typedecotisation'],
      collecteur: ['collecteur', 'agent', 'saisipar']
    },
    modele: [['Date', 'Matricule', 'Membre', 'Montant', 'Déjà rendu', 'Type', 'Collecteur'],
      ['10/11/2026', 'ADH-0001', 'KOFFI Ama', 2000, 0, 'Épargne', 'Kodjo ADJOVI'],
      ['10/11/2026', 'ADH-0003', 'DOGBE Akossiwa', 25000, 0, 'Tontine du marché de Bè', '']],
    aide: ['Une ligne par cotisation. Le membre est retrouvé par son matricule (ou, à défaut, par son nom).', 'Type : « Épargne » (par défaut) ou le nom exact d’une tontine existante.',
      'Déjà rendu : la part déjà remboursée au membre (facultatif).', 'Par défaut, l’historique est repris sans toucher à la caisse. Cochez l’option pour l’enregistrer aussi en trésorerie.']
  }
};

function parseMoney(v) { if (typeof v === 'number') return Math.round(v); const t = String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(/[^\d,.\-]/g, '').replace(',', '.'); const n = parseFloat(t); return isNaN(n) ? 0 : Math.round(n); }
function parseDate(v) {
  if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 12 * 3600e3); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10); }
  const s = String(v == null ? '' : v).trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/.exec(s))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; const mo = +m[2], da = +m[1]; if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) return y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0'); }
  return null;
}
function parseCivilite(v) {
  const s = normH(v);
  if (['m', 'mr', 'monsieur', 'h', 'homme', 'masculin'].includes(s)) return 'M.';
  if (['mme', 'madame', 'f', 'femme', 'feminin', 'dame'].includes(s)) return 'Mme';
  if (['mlle', 'mademoiselle', 'melle'].includes(s)) return 'Mlle';
  return null;
}
function findCollecteur(v) {
  const s = normH(v); if (!s) return null;
  const cols = DB.users.filter(u => u.modele === 'collecteur');
  const exact = cols.find(u => [u.login, u.prenom + u.nom, u.nom + u.prenom].some(x => normH(x) === s));
  if (exact) return exact;
  const part = cols.filter(u => normH(u.prenom) === s || normH(u.nom) === s);
  return part.length === 1 ? part[0] : null;
}
function findAdherent(matricule, nom) {
  const m = String(matricule || '').trim().toUpperCase();
  if (m) { const a = DB.adherents.find(x => x.matricule.toUpperCase() === m); if (a) return a; }
  const n = normH(nom); if (!n) return null;
  const hits = DB.adherents.filter(x => normH(x.nom + x.prenom) === n || normH(x.prenom + x.nom) === n);
  return hits.length === 1 ? hits[0] : null;
}

// ---- Fiche client (format « étiquette : valeur », une fiche par fichier, comme les exports « Fiche Adhérent ») ----
// On lit les étiquettes de la 1re colonne, on retrouve la rubrique (Cotisations directes, Épargne à la carte, Prêts…)
// et on prend la valeur à droite. La photo incluse dans le fichier est reprise aussi.
const FICHE_RUBRIQUES = { cotisationsdirectes: 'alim', tontinealimentaire: 'alim', alimentaire: 'alim', tontine: 'ton', tontinejournaliere: 'ton', cotisations: 'ton', epargnealacarte: 'ton', alacarte: 'ton', situationdesprets: 'pret', prets: 'pret', pret: 'pret', situationdescomptes: 'compte', comptes: 'compte' };
const cyrbImp = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } return ((h2 >>> 0).toString(36) + (h1 >>> 0).toString(36)); };
const titreCompte = t => { const s = String(t || '').trim() || 'Compte'; return s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s; };
// Section « compte » (aucune part prélevée), créée si besoin, pour reprendre la liste des comptes
function sectionCompte(titre) { let s = sections().find(x => normH(x.nom) === normH(titre)); if (!s) { s = Object.assign(sectionNeuve(titre), { regle: 'aucune', partAgent: 0, compte: true }); sections().push(s); } return s; }
// Plusieurs fichiers pour les mêmes clients (fiches + liste des prêts + liste des comptes) : une seule ligne par client
function fusionRows(rows) {
  const out = [], byMat = {}, byNom = {}, cle = r => normH(r.nomcomplet || ((r.nom || '') + ' ' + (r.prenom || '')));
  rows.forEach(r => {
    const m = normH(r.matricule), n = cle(r), t = (m && byMat[m]) || (n && byNom[n]);
    if (!t) { const c = Object.assign({}, r); out.push(c); if (m) byMat[m] = c; if (n) byNom[n] = c; return; }
    // Même personne, autre numéro de carnet : un carnet de plus sur la même fiche, les soldes s'additionnent
    const autreCarnet = m && normH(t.matricule) && normH(t.matricule) !== m && !(t._autresMat || []).some(x => normH(x) === m);
    if (autreCarnet) { ['solde', 'alim'].forEach(k => { if (r[k] !== '' && r[k] != null) t[k] = (t[k] === '' || t[k] == null ? 0 : parseMoney(t[k])) + parseMoney(r[k]); }); t._autresMat = (t._autresMat || []).concat(r.matricule); }
    Object.keys(r).forEach(k => {
      if (autreCarnet && (k === 'solde' || k === 'alim' || k === 'matricule')) return;
      if (k === '_cols') t._cols = t._cols && r._cols ? [...new Set(t._cols.concat(r._cols))] : null;
      else if (k === '_cartes' || k === '_hist') t[k] = (t[k] || []).concat(r[k]);
      else if (k === '_liste' || k === '_titre') return;
      else if (r[k] !== '' && r[k] != null && (t[k] === '' || t[k] == null || /^(pret|compte)/.test(k))) t[k] = r[k];
    });
    if (!r._cols) t._cols = null; if (t._liste !== r._liste) t._liste = t._cols ? 'listes' : null; if (m && !byMat[m]) byMat[m] = t;
  });
  return out;
}
// Listes d'un ancien logiciel, reconnues par leurs colonnes : cartes de tontine, historique des cotisations, mouvements de trésorerie
function listeSpeciale(wb) {
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true }), vide = v => String(v == null ? '' : v).trim() === '';
  for (let r = 0; r < Math.min(15, aoa.length); r++) {
    const H = aoa[r].map(normH), col = (...k) => H.findIndex(h => h && k.includes(h)); if (H.filter(Boolean).length < 3) continue;
    const titre = aoa.slice(0, r).map(x => x.filter(v => !vide(v)).join(' ')).filter(Boolean).join(' · ');
    const data = aoa.slice(r + 1).filter(x => x.some(v => !vide(v)) && normH(x.find(v => !vide(v))) !== 'total');
    const cCode = col('code', 'matricule', 'codeadherent', 'codeclient'), cNom = col('adherent', 'membre', 'client', 'nomcomplet', 'nometprenoms', 'nometprenom', 'nom');
    const ident = x => ({ matricule: cCode >= 0 ? String(x[cCode]).trim() : '', nomcomplet: cNom >= 0 ? String(x[cNom]).trim() : '' }), cle = x => (cCode >= 0 && String(x[cCode]).trim()) || normH(cNom >= 0 ? x[cNom] : '');
    const cCarte = col('ncarte', 'numerocarte', 'nocarte', 'numerodecarte', 'ndecarte'), cMise = col('mise', 'misejournaliere', 'montantdelamise');
    if (cCarte >= 0 && cMise >= 0) {
      const cNb = col('nbredemise', 'nombredemises', 'nbmises', 'nbredemises', 'nombredemise'), cObj = col('objectif', 'montantobjectif'), cCot = col('cotisation', 'cotise', 'montantcotise', 'totalcotise'), cRb = col('remboursement', 'rembourse', 'retraits'), cSo = col('solde', 'reste');
      const by = {}; data.forEach(x => { const k = cle(x); if (!k) return; const g = by[k] = by[k] || Object.assign(ident(x), { _cartes: [] });
        const mise = parseMoney(x[cMise]), nb = cNb >= 0 ? parseMoney(x[cNb]) || 31 : 31, cot = cCot >= 0 ? parseMoney(x[cCot]) : 0, rb = cRb >= 0 ? parseMoney(x[cRb]) : 0;
        g._cartes.push({ numero: String(x[cCarte]).trim(), mise, nb, objectif: cObj >= 0 ? parseMoney(x[cObj]) || mise * nb : mise * nb, cotise: cot, rembourse: rb, solde: cSo >= 0 ? parseMoney(x[cSo]) : Math.max(0, cot - rb) }); });
      const rows = Object.values(by).map(g => { const L = g._cartes, cours = L.filter(k => k.solde > 0 && k.cotise < k.objectif), der = L.slice().sort((a, b) => b.numero.localeCompare(a.numero))[0];
        return Object.assign(g, { solde: L.reduce((s, k) => s + k.solde, 0), mise: (cours.length ? cours : [der]).reduce((s, k) => s + k.mise, 0), _cols: ['matricule', 'nomcomplet', 'solde', 'mise'], _liste: 'cartes', _titre: titre }); });
      return { rows, recognized: ['Liste des cartes : ' + data.length + ' carte(s) de ' + rows.length + ' client(s), avec numéro, mise, cotisé et solde'], ignored: [], sheet: wb.SheetNames[0], liste: 'cartes' };
    }
    const cE = col('entree', 'entrees', 'recette', 'recettes', 'encaissement'), cS = col('sortie', 'sorties', 'depense', 'depenses', 'decaissement');
    if (cE >= 0 && cS >= 0) {
      const cD = col('date'), cRef = col('reference', 'ref', 'piece', 'npiece'), cT = col('tiers', 'beneficiaire', 'nom'), cDs = col('description', 'libelle', 'motif', 'designation'), cCat = col('categorie', 'rubrique', 'nature');
      const m = /:\s*([^:·]+)$/.exec(titre), caisse = m ? m[1].trim() : '';
      const treso = data.map(x => ({ caisse, date: cD >= 0 ? parseDate(x[cD]) : null, ref: cRef >= 0 ? String(x[cRef]).trim() : '', tiers: cT >= 0 ? String(x[cT]).trim() : '', desc: cDs >= 0 ? String(x[cDs]).trim() : '', cat: cCat >= 0 ? String(x[cCat]).trim() : '', entree: parseMoney(x[cE]), sortie: parseMoney(x[cS]) })).filter(o => o.date && (o.entree || o.sortie));
      treso.forEach(o => { o.categorie = devinerCat(o); });
      return { rows: [], treso, recognized: ['Mouvements de trésorerie' + (caisse ? ' de « ' + caisse + ' »' : '') + ' : ' + treso.length + ' mouvement(s)'], ignored: [], sheet: wb.SheetNames[0], liste: 'treso' };
    }
    const cDate = col('date', 'datecotisation', 'datedeversement', 'dateversement', 'dateretrait', 'datedepaiement'), cMont = col('montantverse', 'montant', 'versement', 'montantcotise', 'somme', 'montantpaye', 'montantretire', 'montantrembourse'), cCs = col('comptedetresorerie', 'caisse', 'compte', 'tresorerie');
    const sens = /rembours|retrait|paiement/.test(normH(titre)) || ['montantpaye', 'montantretire', 'montantrembourse'].includes(H[cMont]) ? 'retrait' : 'depot';
    if (cDate >= 0 && cMont >= 0 && (cCode >= 0 || cNom >= 0) && col('npret', 'nopret') < 0 && col('solde') < 0) {
      const by = {}; let n = 0; data.forEach(x => { const k = cle(x), d = parseDate(x[cDate]), mt = parseMoney(x[cMont]); if (!k || !d || mt <= 0) return; n++; const g = by[k] = by[k] || Object.assign(ident(x), { _hist: [] }); g._hist.push({ date: d, montant: mt, sens, caisse: cCs >= 0 ? String(x[cCs]).trim() : '' }); });
      const rows = Object.values(by).map(g => Object.assign(g, { _cols: ['matricule', 'nomcomplet'], _liste: 'cotisations', _titre: titre }));
      return { rows, recognized: [(sens === 'retrait' ? 'Liste des remboursements de cotisations : ' + n + ' retrait(s)' : 'Liste des cotisations : ' + n + ' versement(s)') + ' de ' + rows.length + ' client(s)'], ignored: [], sheet: wb.SheetNames[0], liste: 'cotisations' };
    }
  }
  return null;
}
// Catégorie probable d'un mouvement de trésorerie importé (modifiable dans l'aperçu)
function devinerCat(o) {
  const t = normH(o.desc + ' ' + o.ref + ' ' + o.cat);
  if (/virement|transfert|depotalabanque|versementbanque|retraitbanque/.test(t)) return 'transfert';
  if (/commission|salaire|prime|paie/.test(t) && o.sortie) return /erreur/.test(t) ? 'autre_sortie' : 'salaire';
  if (/rembpret|remboursementsurpret|remboursementpret/.test(t)) return 'pret_capital';
  if (/octroi|decaissementpret|pretaccorde/.test(t)) return 'pret_octroye';
  if (/mouvementsdecotisations|mouvementsdecotisation|cotisation/.test(t)) return o.entree ? 'cotisation' : 'remboursement';
  if (/mouvementssurcomptes|comptes|epargne/.test(t)) return o.entree ? 'cotisation' : 'remboursement';
  if (/frais|livret|carnet/.test(t)) return o.entree ? 'frais' : 'autre_sortie';
  if (/report|solde|reprise/.test(t)) return 'reprise';
  return o.entree ? 'autre_entree' : 'autre_sortie';
}
function lireFiche(aoa, files) {
  const lab = r => normH(r[0]), val = r => { for (let k = 1; k < r.length; k++) if (r[k] !== '' && r[k] != null) return r[k]; return ''; };
  let score = 0; aoa.slice(0, 40).forEach(r => { const n = lab(r); if (['code', 'contacts', 'contact', 'statut', 'montantcotise', 'soldedisponible', 'ficheadherent'].includes(n) || r.some(v => normH(v) === 'ficheadherent')) score++; });
  if (score < 3) return null;
  const o = {}; let rub = '', titre = '';
  aoa.forEach((r, i) => {
    const n = lab(r), v = val(r);
    if (FICHE_RUBRIQUES[n] && (v === '' || v == null)) { rub = FICHE_RUBRIQUES[n]; return; }
    if (!titre && /^(monsieur|madame|mademoiselle|m\.?|mme|mlle)\s/i.test(String(r[0]).trim())) { titre = String(r[0]).trim(); return; }
    if (['code', 'matricule', 'numero'].includes(n)) o.matricule = v;
    else if (['contacts', 'contact', 'telephone', 'tel'].includes(n)) o.telephone = v;
    else if (['email', 'mail'].includes(n)) o.email = v;
    else if (n === 'statut') o.statut = v;
    else if (n === 'adresse' || n === 'quartier') o.adresse = v;
    else if (n === 'mise' || n === 'misejournaliere') o.mise = v;
    else if (n === 'soldedisponible' && rub === 'ton') o.solde = v;
    else if (n === 'soldedisponible' && rub === 'alim') o.alim = v;
    else if (n === 'soldesurcomptes' || (n === 'soldedisponible' && rub === 'compte')) o._compte = v;
    else if (rub === 'pret') {
      if (n.startsWith('principal')) { o.pretPrincipal = v; const t = r.slice(2).find(x => x !== '' && x != null); if (t != null) o.pretTotal = t; }
      else if (n.startsWith('interet')) o.pretInterets = v; else if (n.startsWith('majoration') || n.startsWith('penalite')) o.pretMaj = v;
      else if (n.startsWith('remboursement')) o.pretRembourse = v; else if (n.startsWith('reste')) o.pretReste = v;
    }
  });
  if (titre) { const m = /^(monsieur|madame|mademoiselle|m\.?|mme|mlle)\s+(.*)$/i.exec(titre); o.civilite = m[1]; o.nomcomplet = m[2]; }
  if (files) { const k = Object.keys(files).find(x => /media\/image\d*\.(jpe?g|png)$/i.test(x)); if (k && files[k].content && files[k].content.length) { const b = files[k].content; let bin = ''; for (let j = 0; j < b.length; j += 8192) bin += String.fromCharCode.apply(null, b.subarray(j, j + 8192)); o._photo = 'data:image/' + (/png$/i.test(k) ? 'png' : 'jpeg') + ';base64,' + btoa(bin); } }
  return o;
}

// Lit le fichier et rend un tableau de lignes { cellules par champ }
async function readImportFile(file, type) {
  const buf = await file.arrayBuffer();
  let wb;
  if (/\.(csv|txt)$/i.test(file.name)) {
    let text = new TextDecoder('utf-8').decode(buf);
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf);
    wb = XLSX.read(text.replace(/^﻿/, ''), { type: 'string', cellDates: true, raw: false });
  } else wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: true, bookFiles: true });
  const def = IMPORT_TYPES[type];
  if (type === 'adherents') { const sp = listeSpeciale(wb); if (sp) return sp; }
  if (type === 'adherents') {
    const aoa0 = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: true });
    const fiche = lireFiche(aoa0, wb.files);
    if (fiche) return { rows: [fiche], recognized: ['Fiche client : identité, contacts, statut, épargne à la carte (tontine journalière), cotisations directes (tontine alimentaire), prêt' + (fiche._photo ? ', photo' : '')], ignored: fiche._compte != null ? ['Situation des comptes (non reprise)'] : [], sheet: wb.SheetNames[0], fiche: true };
  }
  let best = null;
  wb.SheetNames.forEach(name => {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true });
    for (let r = 0; r < Math.min(15, aoa.length); r++) {
      const map = {}; let hits = 0;
      aoa[r].forEach((h, ci) => { const n = normH(h); if (!n) return; Object.keys(def.fields).forEach(f => { if (map[f] == null && def.fields[f].includes(n)) { map[f] = ci; hits++; } }); });
      if (hits >= 2 && (!best || hits > best.hits)) best = { hits, map, aoa, r, sheet: name };
    }
  });
  if (!best) throw new Error('entetes');
  // Listes partielles (liste des prêts, liste des comptes) : la colonne « Solde » n'y est pas l'épargne
  const M = best.map, has = f => M[f] != null, mv = (a, b) => { if (has(a) && !has(b)) M[b] = M[a]; delete M[a]; };
  let liste = null;
  if (type === 'adherents') {
    if (has('pretNumero') || (has('pretPrincipal') && (has('pretTotal') || has('pretRembourse')) && !has('telephone'))) { liste = 'prets'; mv('solde', 'pretReste'); if (has('statut')) mv('statut', 'pretStatut'); if (!has('pretDate')) mv('dateAdhesion', 'pretDate'); }
    else if (has('compteNumero') || has('compteTitre') || (has('compteDepots') && has('compteRetraits'))) { liste = 'comptes'; mv('solde', 'compteSolde'); }
  }
  const titre = best.aoa.slice(0, best.r).map(r => r.filter(v => String(v).trim()).join(' ')).filter(Boolean).join(' · ');
  const rows = best.aoa.slice(best.r + 1).filter(r => r.some(v => String(v).trim() !== '') && normH(r.find(v => String(v).trim() !== '')) !== 'total').map(r => { const o = {}; Object.keys(M).forEach(f => { o[f] = r[M[f]]; }); if (liste) { o._cols = Object.keys(M); o._liste = liste; o._titre = titre; } return o; });
  const recognized = Object.values(best.map).map(ci => String(best.aoa[best.r][ci]).trim());
  const ignored = best.aoa[best.r].filter((h, ci) => String(h).trim() && !Object.values(best.map).includes(ci)).map(String);
  if (liste) recognized.unshift(liste === 'prets' ? 'Liste des prêts : seuls les prêts sont mis à jour' : 'Liste des comptes : seuls les soldes de ces comptes sont mis à jour');
  return { rows, recognized, ignored, sheet: best.sheet, liste };
}

// Vérifie chaque ligne avant import : erreurs (ligne ignorée) et remarques
function checkImport(type, rows, exclus) {
  const seenMat = new Set();
  return rows.map((r, i) => {
    const skip = (exclus || []).includes(i);
    const errs = [], notes = []; const d = {};
    if (type === 'personnel') {
      let nom = String(r.nom || '').trim(), prenom = String(r.prenom || '').trim();
      if (!nom && r.nomcomplet) { const parts = String(r.nomcomplet).trim().split(/\s+/); nom = parts.shift() || ''; prenom = parts.join(' '); }
      if (!nom) errs.push('nom manquant');
      d.nom = nom.toUpperCase(); d.prenom = prenom;
      const g = String(r.genre || '').trim(), c = parseCivilite(g);
      d.genre = c ? (c === 'M.' ? 'H' : 'F') : ''; if (!d.genre) notes.push(g ? 'genre « ' + g + ' » non reconnu' : 'genre absent');
      let tel = String(r.telephone == null ? '' : r.telephone).replace(/\D/g, ''); if (tel.startsWith('00')) tel = tel.slice(2); if (tel.length === 8) tel = '228' + tel;
      if (tel && tel.length < 10) notes.push('téléphone inhabituel'); d.telephone = tel;
      d.email = String(r.email || '').trim(); if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) { notes.push('e-mail invalide, ignoré'); d.email = ''; }
      d.titre = String(r.titre || '').trim().slice(0, 60); d.matricule = String(r.matricule || '').trim().toUpperCase();
      const ex = DB.users.find(u => (d.matricule && u.matricule === d.matricule) || (u.nom === d.nom && normH(u.prenom) === normH(d.prenom)));
      d.existe = ex ? ex.id : null;
      return { n: i + 1, d, errs, notes };
    }
    if (type === 'adherents') {
      const cols = r._cols || null, has = f => !cols || cols.includes(f) || (f === 'nom' && cols.includes('nomcomplet'));
      d.cols = cols; d.liste = r._liste || null;
      let nom = String(r.nom || '').trim(), prenom = String(r.prenom || '').trim();
      if (!nom && r.nomcomplet) { const parts = String(r.nomcomplet).trim().split(/\s+/); nom = parts.shift() || ''; prenom = parts.join(' '); }
      if (!nom) errs.push('nom manquant');
      if (prenom && prenom === prenom.toUpperCase()) prenom = prenom.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase());
      d.nom = nom.toUpperCase(); d.prenom = prenom;
      d.matricule = String(r.matricule || '').trim().toUpperCase();
      d.autresMat = (r._autresMat || []).map(x => String(x).trim().toUpperCase()).filter(Boolean); if (d.autresMat.length) notes.push(d.autresMat.length + 1 + ' carnets pour cette personne (n° ' + [d.matricule].concat(d.autresMat).join(', ') + ') : une seule fiche, soldes additionnés');
      d.civilite = parseCivilite(r.civilite); if (!d.civilite) { d.civilite = 'M.'; if (String(r.civilite || '').trim()) notes.push('civilité « ' + r.civilite + ' » non reconnue, M. par défaut'); else if (has('civilite')) notes.push('civilité absente, M. par défaut'); }
      d.categorie = String(r.categorie || '').trim() || DB.settings.categories[0] || '';
      if (d.categorie && !DB.settings.categories.includes(d.categorie)) notes.push('nouvelle catégorie « ' + d.categorie + ' »');
      let tel = String(r.telephone == null ? '' : r.telephone).replace(/\D/g, ''); if (tel.startsWith('00')) tel = tel.slice(2);
      if (tel && tel.length !== 8 && tel.length !== 11) notes.push('téléphone inhabituel (' + tel.length + ' chiffres)');
      d.telephone = tel; d.email = String(r.email || '').trim(); d.adresse = String(r.adresse || '').trim();
      d.dateAdhesion = r.dateAdhesion !== '' && r.dateAdhesion != null ? parseDate(r.dateAdhesion) : null;
      if (!d.dateAdhesion) { if (String(r.dateAdhesion || '').trim()) notes.push('date illisible, aujourd’hui par défaut'); d.dateAdhesion = today(); }
      const col = r.collecteur != null && String(r.collecteur).trim() ? findCollecteur(r.collecteur) : null;
      if (r.collecteur && String(r.collecteur).trim() && !col) notes.push('collecteur « ' + r.collecteur + ' » introuvable');
      d.collecteurId = col ? col.id : null;
      d.solde = has('solde') ? parseMoney(r.solde) : null; if (d.solde < 0) { errs.push('solde négatif'); d.solde = 0; }
      d.alim = has('alim') ? parseMoney(r.alim) : null; if (d.alim < 0) { notes.push('solde tontine alimentaire négatif, mis à 0'); d.alim = 0; }
      d.mise = parseMoney(r.mise) || 0;
      d.actif = !/^(inactif|inactive|ferme|clos|cloture|bloque|non|0|false)$/.test(normH(r.statut));
      d.photo = r._photo || null;
      const pp = parseMoney(r.pretPrincipal), pt0 = parseMoney(r.pretTotal), pi = parseMoney(r.pretInterets) || (pt0 > pp && pp ? pt0 - pp : 0), pt = pt0 || (pp + pi), prb = parseMoney(r.pretRembourse);
      let prs = r.pretReste !== '' && r.pretReste != null ? parseMoney(r.pretReste) : Math.max(0, pt - prb);
      if (prs > 0 && /^(solde|soldee|rembourse|termine|cloture|clos|paye)$/.test(normH(r.pretStatut))) { notes.push('prêt marqué « ' + r.pretStatut + ' » : ignoré'); prs = 0; }
      d.pret = prs > 0 ? { principal: pp || prs, interets: pi, total: pt || prs, rembourse: prb, reste: prs, maj: parseMoney(r.pretMaj), prochaine: r.prochaine ? parseDate(r.prochaine) : null, nb: parseMoney(r.nbEcheances) || 0, numero: String(r.pretNumero || '').trim(), date: r.pretDate ? parseDate(r.pretDate) : null } : null;
      // Compte (liste des comptes) : repris dans une section du même nom, sans part prélevée
      d.compte = r.compteSolde !== undefined && r.compteSolde !== '' ? { titre: titreCompte(r.compteTitre), solde: Math.max(0, parseMoney(r.compteSolde)), numero: String(r.compteNumero || '').trim() } : null;
      const nomT = normH(r.nomcomplet || (nom + prenom));
      if (d.liste && nomT.length >= 3 && (normH(r._titre).startsWith(nomT) || normH(DB.settings.nom).startsWith(nomT))) errs.push('compte de la structure elle-même : non repris (c’est votre caisse)');
      let ex = d.matricule ? DB.adherents.find(a => a.matricule === d.matricule || String(a.numeroAncien || '').split(/,\s*/).includes(d.matricule)) : null;
      if (!ex) { const exN = DB.adherents.find(a => a.nom === d.nom && normH(a.prenom) === normH(d.prenom) && (!tel || !a.telephone || a.telephone === tel)); if (exN) { ex = exN; if (d.matricule && exN.matricule !== d.matricule) d.ajoutCarnet = true; } }
      if (!skip && d.matricule && seenMat.has(d.matricule)) errs.push('matricule en double dans le fichier');
      if (!skip && d.matricule) seenMat.add(d.matricule);
      d.existe = ex ? ex.id : null;
      if (d.pret) {
        const pe = ex ? (DB.prets || []).find(p => p.adherentId === ex.id && p.statut !== 'solde') : null;
        if (pe) { d.pret.existant = pe.id; const rs = etatPret(pe).totalReste; notes.push('prêt déjà dans SOLIDOR (' + pe.numero + ')' + (d.pret.numero ? ' : numéro ' + d.pret.numero + ' repris' : '') + (rs !== d.pret.reste ? ' · écart : ' + money(rs) + ' dans SOLIDOR, ' + money(d.pret.reste) + ' dans le fichier' : '')); }
        else notes.push('prêt repris (reste ' + money(prs) + ') : échéances à compléter');
      }
      d.cartes = r._cartes || null; d.hist = r._hist || null;
      if (d.cartes) notes.push(d.cartes.length + ' carte(s) reprise(s) : ' + d.cartes.map(k => k.numero).slice(0, 4).join(', ') + (d.cartes.length > 4 ? '…' : ''));
      if (d.hist) { const dep = d.hist.filter(h => h.sens !== 'retrait'), ret = d.hist.filter(h => h.sens === 'retrait'); d.histSolde = dep.reduce((s, h) => s + h.montant, 0) - ret.reduce((s, h) => s + h.montant, 0); notes.push((dep.length ? dep.length + ' versement(s)' : '') + (dep.length && ret.length ? ' et ' : '') + (ret.length ? ret.length + ' retrait(s)' : '') + ' repris · solde ' + money(d.histSolde)); if (d.alim != null && d.alim !== d.histSolde) notes.push('la fiche indique ' + money(d.alim) + ' en cotisations directes, les listes ' + money(d.histSolde) + ' : les listes (datées) sont gardées'); if (d.histSolde < 0) notes.push('plus de retraits que de versements : la liste des versements est-elle complète ?'); }
      if (d.compte && !ex && !d.compte.solde && !d.pret && d.solde == null && d.alim == null) { d.autoExclu = true; notes.push('nouveau client avec un compte à 0 : exclu par défaut'); }
    } else {
      d.date = parseDate(r.date); if (!d.date) errs.push('date manquante ou illisible');
      const a = findAdherent(r.matricule, r.membre); if (!a) errs.push('membre introuvable'); d.adherentId = a ? a.id : null;
      d.montant = parseMoney(r.montant); if (d.montant <= 0) errs.push('montant manquant');
      d.paye = parseMoney(r.paye); if (d.paye < 0 || d.paye > d.montant) { errs.push('« déjà rendu » incohérent'); d.paye = 0; }
      const ty = String(r.type || '').trim(); d.tontineId = null;
      if (ty && !['epargne', 'epargnecollectee', 'cotisation', 'journaliere'].includes(normH(ty))) {
        const t = DB.tontines.find(x => normH(x.nom) === normH(ty) || normH('tontine' + x.nom) === normH(ty));
        if (!t) errs.push('tontine « ' + ty + ' » introuvable'); else if (a && !t.membres.includes(a.id)) errs.push('membre absent de la tontine'); else d.tontineId = t.id;
        if (t && d.paye) { notes.push('« déjà rendu » ignoré pour une tontine'); d.paye = 0; }
      }
      const col = r.collecteur != null && String(r.collecteur).trim() ? findCollecteur(r.collecteur) : null;
      if (r.collecteur && String(r.collecteur).trim() && !col) notes.push('collecteur introuvable');
      d.collecteurId = col ? col.id : null; d.userId = col ? col.id : null;
    }
    return { n: i + 1, d, errs, notes };
  });
}

function applyImport() {
  const imp = S.imp; const ok = imp.lignes.filter((l, i) => !l.errs.length && !(imp.exclus || []).includes(i));
  let added = 0, updated = 0, skipped = 0, reprise = 0;
  if (imp.type === 'personnel') {
    const cat = persCat(imp.cat) || persCats()[0];
    ok.forEach(l => {
      const d = l.d; if (d.existe) { skipped++; return; }
      const mat = d.matricule && !DB.users.some(u => u.matricule === d.matricule) ? d.matricule : nextMatPers(cat.prefixe);
      const u = personne({ categorieId: cat.id, modele: cat.modele, poste: MODELES[cat.modele].label, matricule: mat, nom: d.nom, prenom: d.prenom, genre: d.genre, telephone: d.telephone, email: d.email, titre: d.titre });
      if (cat.modele !== 'aucun') donnerCompte(u);
      DB.users.push(u); added++;
      if (u.login) DB.journal.unshift({ id: uid('j'), at: nowISO(), user: (me() || {}).prenom || '—', action: 'Compte « ' + u.login + ' » créé par import (' + u.poste + ')', cible: u.id, type: 'droits' });
    });
    S.persCat = cat.id;
    audit('Import personnel (' + imp.fichier + ') : ' + added + ' personne(s) dans ' + cat.nom + (skipped ? ', ' + skipped + ' déjà présente(s)' : ''));
    return added + ' personne(s) ajoutée(s) dans ' + cat.nom + (skipped ? ', ' + skipped + ' déjà présente(s) ignorée(s)' : '') + '. Envoyez-leur leur accès depuis la page Personnel.';
  }
  if (imp.type === 'adherents') {
    const tres = appliquerTreso();
    const dateRep = imp.dateReprise || today(); let carnetsAjoutes = 0, prets = 0, cartes = 0, comptes = 0, majPrets = 0, photos = 0, ncartes = 0, nhist = 0; const manque = [];
    ok.forEach(l => {
      const d = l.d, i = imp.lignes.indexOf(l);
      if (d.categorie && !DB.settings.categories.includes(d.categorie)) DB.settings.categories.push(d.categorie);
      const data = { civilite: d.civilite, nom: d.nom, prenom: d.prenom, categorie: d.categorie, telephone: d.telephone, email: d.email, adresse: d.adresse, dateAdhesion: d.dateAdhesion, collecteurId: d.collecteurId || imp.colDef || null, inactif: !d.actif };
      if (!d.existe) { const dj = DB.adherents.find(x => x.nom === d.nom && normH(x.prenom) === normH(d.prenom) && (!d.telephone || !x.telephone || x.telephone === d.telephone)); if (dj) { d.existe = dj.id; d.ajoutCarnet = true; } }
      const ajout = !!d.ajoutCarnet;
      let a;
      const has = f => !d.cols || d.cols.includes(f) || (f === 'nom' && d.cols.includes('nomcomplet')), SRC = { civilite: 'civilite', nom: 'nom', prenom: 'nom', categorie: 'categorie', telephone: 'telephone', email: 'email', adresse: 'adresse', dateAdhesion: 'dateAdhesion', collecteurId: 'collecteur', inactif: 'statut' };
      if (d.cols) Object.keys(data).forEach(k => { if (d.existe && !has(SRC[k])) delete data[k]; });
      if (d.existe && ajout) { a = adh(d.existe); Object.keys(data).forEach(k => { if (vide(a[k]) && !vide(data[k])) a[k] = data[k]; }); if (d.matricule && d.matricule !== a.matricule && !String(a.numeroAncien || '').split(/,\s*/).includes(d.matricule)) a.numeroAncien = [a.numeroAncien, d.matricule].filter(Boolean).join(', '); carnetsAjoutes++; }
      else if (d.existe) { if (!imp.maj) { skipped++; return; } a = adh(d.existe); const garder = { dateAdhesion: a.dateAdhesion, categorie: a.categorie, collecteurId: a.collecteurId }; Object.assign(a, data); if (!d.collecteurId) a.collecteurId = garder.collecteurId || data.collecteurId; a.dateAdhesion = garder.dateAdhesion || a.dateAdhesion; updated++; }
      else { a = Object.assign({ id: uid('a'), matricule: d.matricule || nextMatricule(), ouverture: dateRep }, data); DB.adherents.push(a); if (typeof assurerCarnet === 'function') assurerCarnet(a); added++; }
      if ((d.autresMat || []).length) { const deja = String(a.numeroAncien || '').split(/,\s*/).filter(Boolean); a.numeroAncien = [...new Set(deja.concat(d.autresMat.filter(x => x !== a.matricule)))].join(', '); }
      const mise = d.mise || num(imp.miseDef); if (mise && !(a.mises || []).length) a.mises = [{ depuis: ouvertureDe(a), montant: mise }];
      if (d.photo) { setPhoto(a.id, d.photo); photos++; }
      // Solde tontine (carnet) : on ajuste par une écriture de reprise, sans mouvement de caisse
      const cur = d.existe && !ajout ? soldes(a.id).total : 0, diff = d.solde == null ? 0 : d.solde - cur;
      if (diff > 0) { DB.cotisations.push({ id: uid('c'), adherentId: a.id, montant: diff, paye: 0, date: dateRep, compteId: null, tontineId: null, collecteurId: null, userId: me().id, reprise: true }); reprise += diff; }
      else if (diff < 0 && d.existe && !ajout) DB.paiements.push({ id: uid('p'), adherentId: a.id, date: dateRep, total: -diff, interet: 0, net: -diff, mode: 'correction', motif: 'Correction par import (' + imp.fichier + ')', compteId: null, lignes: [], userId: me().id });
      // Tontine alimentaire (section annuelle)
      const repSec = (sec, val) => { const cc = ajout ? 0 : secSolde(a.id, sec.id), dc = val - cc;
        if (dc) { DB.carte.push({ id: uid('ca'), sectionId: sec.id, adherentId: a.id, date: dateRep, at: nowISO(), sens: dc > 0 ? 'depot' : 'retrait', montant: Math.abs(dc), compteId: null, mode: 'reprise', reference: '', reprise: true, part: false, motif: d.existe ? 'correction par import' : 'solde de départ', userId: me().id }); if (!(a.sections || []).includes(sec.id)) a.sections = (a.sections || []).concat(sec.id); }
        return dc; };
      if (d.cartes) d.cartes.forEach(k => { if ((DB.cartes || []).some(x => x.numero === k.numero)) return; DB.cartes.push({ id: uid('kt'), numero: k.numero, adherentId: a.id, n: -1, mise: k.mise, creeLe: dateRep, reprise: true, objectif: k.objectif, cotise: k.cotise, miseprise: k.cotise ? Math.min(k.mise, k.cotise) : 0, rembourse: k.rembourse, solde: k.solde }); const nn = +String(k.numero).replace(/\D/g, ''); if (nn) { DB.seq = DB.seq || {}; DB.seq.carte = Math.max(DB.seq.carte || 0, nn); } ncartes++; });
      if (d.hist && imp.histCible) { const sec = imp.histCible === 'nouvelle' ? sectionAlim() : sectionDe(imp.histCible); if (sec) { const vus = {}; d.hist.forEach(h => { const base = a.id + h.date + h.montant + h.caisse; vus[base] = (vus[base] || 0) + 1; const id = 'ch' + cyrbImp(base + h.sens + '#' + vus[base]); if (DB.carte.some(x => x.id === id)) return; DB.carte.push({ id, sectionId: sec.id, adherentId: a.id, date: h.date, at: nowISO(), sens: h.sens === 'retrait' ? 'retrait' : 'depot', montant: h.montant, compteId: null, mode: 'historique', reference: '', reprise: true, hist: true, part: false, motif: 'historique' + (h.caisse ? ' · ' + h.caisse : ''), userId: me().id }); nhist++; }); if (!(a.sections || []).includes(sec.id)) a.sections = (a.sections || []).concat(sec.id); } }
      if (d.alim != null && (!d.hist || (imp.choix || {})[i] === 'fiche') && (d.alim || d.hist || (d.existe && sections().length))) cartes += repSec(imp.histCible && imp.histCible !== 'nouvelle' && sectionDe(imp.histCible) || sectionAlim(), d.alim);
      // Compte (épargne) : devient le compte épargne du client, solde repris sans mouvement de caisse
      if (d.compte) { if (!a.epargneOuvert) { a.epargneOuvert = dateRep; a.typeCompte = 'compte'; } const dc = d.compte.solde - (ajout ? 0 : soldeEp(a.id).total); if (dc) { DB.epargnes.push({ id: uid('ep'), adherentId: a.id, date: dateRep, sens: dc > 0 ? 'depot' : 'retrait', montant: Math.abs(dc), motif: 'reprise', libelle: d.existe ? 'Correction par import' : 'Solde repris (' + d.compte.titre + ')', compteId: null, userId: me().id }); comptes += dc; } if (d.compte.numero) a.numeroEpargne = d.compte.numero; }
      // Prêt en cours
      if (d.pret && d.pret.existant) { const pe = DB.prets.find(p => p.id === d.pret.existant); if (pe) { if (d.pret.numero) pe.numero = d.pret.numero; if (d.pret.date) pe.date = d.pret.date; majPrets++; } }
      else if (d.pret && !(DB.prets || []).some(p => p.adherentId === a.id && p.statut !== 'solde')) { const x = imp.prets && imp.prets[i]; if (x && x.nb) { creerPretRepris(a, d.pret, x, dateRep); prets++; } else manque.push(d.nom + ' ' + d.prenom); }
    });
    if (S.imp && S.imp.colDef === undefined) {}
    audit('Import adhérents (' + imp.fichier + ') : ' + added + ' ajouté(s), ' + updated + ' mis à jour, ' + skipped + ' ignoré(s)' + (reprise ? ', épargne reprise ' + money(reprise) : '') + (cartes ? ', tontine alimentaire ' + money(cartes) : '') + (prets ? ', ' + prets + ' prêt(s) repris' : ''));
    return added + ' adhérent(s) ajouté(s)' + (carnetsAjoutes ? ', ' + carnetsAjoutes + ' carnet(s) ajouté(s) à des clients déjà présents (pas de doublon)' : '') + (updated ? ', ' + updated + ' mis à jour' : '') + (skipped ? ', ' + skipped + ' déjà présent(s) ignoré(s)' : '') + (reprise ? '. Épargne tontine reprise : ' + money(reprise) : '') + (cartes ? '. Tontine alimentaire : ' + money(cartes) : '') + (comptes ? '. Comptes : ' + money(comptes) : '') + (prets ? '. ' + prets + ' prêt(s) repris' : '') + (majPrets ? '. ' + majPrets + ' prêt(s) complété(s) (numéro, date)' : '') + (ncartes ? '. ' + ncartes + ' carte(s) reprise(s)' : '') + (nhist ? '. ' + nhist + ' versement(s) en historique' : '') + (tres ? '. ' + tres : '') + (photos ? '. ' + photos + ' photo(s)' : '') + (manque.length ? '. Prêts non repris (nombre d’échéances manquant) : ' + manque.join(', ') : '') + '.';
  }
  let total = 0;
  ok.forEach(l => {
    const d = l.d, withOp = !!imp.tresorerie;
    const c = { id: uid('c'), adherentId: d.adherentId, montant: d.montant, paye: d.paye, date: d.date, compteId: withOp ? imp.compteId : null, tontineId: d.tontineId, collecteurId: d.collecteurId, userId: d.userId || me().id, reprise: !withOp };
    DB.cotisations.push(c); added++; total += d.montant;
    if (withOp) addOp({ compteId: c.compteId, sens: 'entree', montant: c.montant, date: c.date, libelle: (c.tontineId ? 'Tontine · ' : 'Cotisation · ') + adhName(c.adherentId) + ' (import)', categorie: 'cotisation', origine: { m: 'cotisation', id: c.id }, tiers: c.adherentId });
  });
  audit('Import cotisations (' + imp.fichier + ') : ' + added + ' ligne(s), ' + money(total) + (imp.tresorerie ? ', enregistrées en trésorerie' : ', sans mouvement de caisse'));
  return added + ' cotisation(s) importée(s), ' + money(total) + '.';
}

function downloadModele(type) {
  const def = IMPORT_TYPES[type];
  const ws = XLSX.utils.aoa_to_sheet(def.modele); ws['!cols'] = def.modele[0].map(h => ({ wch: Math.max(14, h.length + 4) }));
  const help = XLSX.utils.aoa_to_sheet([['Mode d’emploi : ' + def.label]].concat(def.aide.map(x => ['• ' + x])).concat([[''], ['Effacez les lignes d’exemple, collez vos données sous les titres, puis importez le fichier dans SOLIDOR (Paramétrage › Importer des données).']]));
  help['!cols'] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, def.label.slice(0, 31)); XLSX.utils.book_append_sheet(wb, help, 'Mode d’emploi');
  XLSX.writeFile(wb, 'modele_import_' + type + '.xlsx');
}

// ===== Assistant d'import (clients et listes) : 1 Déposer · 2 Vérifier · 3 Importer =====
// Une carte par fichier déposé : ce qui a été reconnu
function impCartesFichiers(bons, mauvais) {
  const out = [], fiches = bons.filter(r => r.fiche);
  if (fiches.length) out.push({ ic: '🪪', titre: fiches.length + ' fiche(s) client', sous: 'identité, photo, soldes' });
  bons.filter(r => !r.fiche).forEach(r => { const n = r.rows.length, h = r.rows.reduce((s, x) => s + (x._hist || []).length, 0), k = r.rows.reduce((s, x) => s + (x._cartes || []).length, 0);
    const T = { prets: ['🤝', 'Prêts', n + ' prêt(s)'], comptes: ['👛', 'Comptes', n + ' compte(s)'], cartes: ['🎴', 'Cartes', k + ' carte(s) · ' + n + ' client(s)'], cotisations: ['🧺', /rembours/i.test(r.recognized[0] || '') ? 'Remboursements de cotisations' : 'Cotisations', h + ' mouvement(s)'], treso: ['🏦', 'Trésorerie ' + (((r.treso || [])[0] || {}).caisse || ''), (r.treso || []).length + ' mouvement(s)'] }[r.liste] || ['👥', 'Liste de clients', n + ' ligne(s)'];
    out.push({ ic: T[0], titre: T[1], sous: T[2] }); });
  mauvais.forEach(r => out.push({ ic: '⚠️', titre: r.nom, sous: 'non reconnu', ko: true }));
  return out;
}
function impEtapes(n) { return '<div class="etapes">' + ['Déposer', 'Vérifier', 'Importer'].map((l, i) => '<div class="' + (i + 1 < n ? 'fait' : i + 1 === n ? 'on' : '') + '">' + (i + 1 < n ? '✓ ' : (i + 1) + ' · ') + l + '</div>').join('') + '</div>'; }
function impTypeChoix(type) { return '<select id="imptype" data-change="imp-type" aria-label="Que voulez-vous importer ?" style="width:auto">' + Object.keys(IMPORT_TYPES).map(k => opt(k, IMPORT_TYPES[k].label, type)).join('') + opt('soldes', 'Soldes de départ des caisses', type) + '</select>'; }
function impDepot(type) {
  return '<label class="depot" data-drop="imp"><input type="file" multiple accept=".xlsx,.xls,.ods,.csv,.txt" data-change="imp-file" hidden><span class="dic">⬆</span><b>Glissez vos fichiers ici</b><span class="muted">Excel ou CSV · plusieurs fichiers à la fois</span><span class="btn ghost">Choisir les fichiers</span></label>' +
    '<div class="row between small"><span class="muted">' + (type === 'personnel' ? 'Dans la catégorie ' + '<select id="impcat" data-change="imp-cat" style="width:auto;height:32px">' + persCats().map(c => opt(c.id, c.nom, S.impCat || 'cat-col')).join('') + '</select>' : 'Ou partir d’un modèle vide') + '</span><button class="linkbtn" data-act="imp-modele">Télécharger le modèle Excel</button></div>';
}
function impTotaux() {
  const ok = S.imp.lignes.filter((l, i) => !l.errs.length && !(S.imp.exclus || []).includes(i)), sum = f => ok.reduce((s, l) => s + (f(l.d) || 0), 0);
  const jour = sum(d => d.solde), alim = sum(d => d.hist ? d.histSolde : d.alim), pret = sum(d => d.pret && !d.pret.existant ? d.pret.reste : 0);
  return [[String(ok.filter(l => !l.d.existe).length) + (ok.some(l => l.d.existe) ? ' + ' + ok.filter(l => l.d.existe).length + ' mis à jour' : ''), 'Clients'], jour ? [money(jour), 'Tontine journalière'] : null, alim ? [money(alim), 'Autres tontines'] : null, pret ? [money(pret), 'Prêts (reste)'] : null, (S.imp.treso || []).length ? [String(S.imp.treso.length), 'Mouvements de caisse'] : null].filter(Boolean);
}
function impARegler() {
  const imp = S.imp, out = [], act = i => !(imp.exclus || []).includes(i);
  const prs = imp.lignes.map((l, i) => [l, i]).filter(([l, i]) => l.d.pret && !l.d.pret.existant && !l.errs.length && act(i) && !impPretDef(i).nb);
  if (prs.length && !imp.pretsPlusTard) out.push(['<b>' + prs.length + ' prêt(s)</b> sans nombre d’échéances <span class="muted">' + esc(prs.map(([l]) => l.d.nom).join(', ')) + '</span>', btn('imp-prets', 'Compléter', 'ghost small')]);
  if (imp.lignes.some(l => l.d.hist)) { if (imp.histCible === undefined) impHistVue(); out.push(['<b>Cotisations à montant libre</b> vont dans', '<select data-change="imp-hc" style="width:auto">' + sections().filter(x => !x.compte).map(x => opt(x.id, x.nom, imp.histCible)).join('') + opt('nouvelle', '➕ Tontine alimentaire', imp.histCible) + '</select>', true]); }
  imp.lignes.forEach((l, i) => { if (act(i) && !l.errs.length && l.d.hist && l.d.alim != null && l.d.alim !== l.d.histSolde) out.push(['<b>' + esc(l.d.nom + ' ' + l.d.prenom) + '</b> : fiche ' + money(l.d.alim) + ' / listes ' + money(l.d.histSolde), '<select data-change="imp-choix" data-i="' + i + '" style="width:auto">' + opt('listes', 'Garder les listes', (imp.choix || {})[i] || 'listes') + opt('fiche', 'Garder la fiche', (imp.choix || {})[i] || 'listes') + '</select>', true]); });
  const bad = imp.lignes.filter((l, i) => l.errs.length && act(i) && !/structure elle-même/.test(l.errs.join())).length;
  if (bad) out.push(['<b>' + bad + ' ligne(s)</b> à corriger (nom manquant, doublon…)', btn('imp-detail', 'Corriger', 'ghost small', ' data-filtre="1"')]);
  return out;
}
function importAssistant() {
  const type = 'adherents', imp = S.imp && S.imp.type === type ? S.imp : null;
  if (!imp && S.impFini) { const F = S.impFini; return '<div class="card stack impfin" style="max-width:900px">' + impEtapes(4) + '<div class="stack" style="align-items:center;text-align:center"><div class="dic ok">✓</div><h2 style="margin:0">Import terminé</h2><div class="muted">' + esc(F.texte) + '</div><div class="row" style="justify-content:center">' + btn('imp-voir-clients', 'Ouvrir la liste des clients') + btn('imp-encore', 'Importer d’autres fichiers', 'ghost') + '</div></div></div>'; }
  if (!imp) return '<div class="card stack" style="max-width:900px"><div class="row between">' + impEtapes(1) + impTypeChoix(type) + '</div>' + impDepot(type) + '</div>';
  const regler = impARegler(), bloque = regler.filter(r => !r[2]).length, cartes = (imp.fichiers || []), et = imp.etape || 2;
  const tot = impTotaux(), carteF = cartes.map(f => '<div class="fcarte' + (f.ko ? ' ko' : '') + '"><b>' + f.ic + ' ' + esc(f.titre) + '</b><span class="small muted">' + esc(f.sous) + '</span></div>').join('');
  if (et === 3) {
    return '<div class="card stack" style="max-width:900px">' + impEtapes(3) + '<form class="stack" data-form="imp-go"><div class="grid2">' +
      '<div class="stack"><h2 style="margin:0">Réglages</h2>' + field('Date de reprise des soldes', 'idrep', '<input id="idrep" name="dateReprise" type="date" value="' + (imp.dateReprise || today()) + '">') +
      field('Mise par jour (pour ceux qui n’en ont pas)', 'imise', inp('imise', 'miseDef', imp.miseDef || '', 'inputmode="numeric" placeholder="' + ep().miseDefaut + '"')) +
      field('Collecteur (pour ceux qui n’en ont pas)', 'icol', '<select id="icol" name="colDef">' + opt('', 'Aucun (au guichet)', imp.colDef || '') + agentsTerrain().map(u => opt(u.id, u.prenom + ' ' + u.nom, imp.colDef || '')).join('') + '</select>') +
      '<label class="check"><input type="checkbox" name="maj"' + (imp.maj !== false ? ' checked' : '') + '> Mettre à jour les clients déjà présents</label></div>' +
      '<div class="stack"><h2 style="margin:0">Ce qui va être importé</h2><div class="totaux">' + tot.map(([v, l]) => '<div><span>' + l + '</span><b>' + v + '</b></div>').join('') + '</div><div class="small muted">Aucun mouvement de caisse n’est créé pour les soldes repris.</div></div></div>' +
      '<div class="row between"><button type="button" class="btn ghost" data-act="imp-etape" data-n="2">← Retour</button><button class="btn" type="submit" id="impgo">Importer</button></div></form></div>';
  }
  return '<div class="card stack" style="max-width:1000px"><div class="row between">' + impEtapes(2) + btn('imp-cancel', 'Recommencer', 'ghost small') + '</div>' +
    '<div class="fcartes">' + carteF + '</div>' +
    '<div class="totaux">' + tot.map(([v, l]) => '<div><span>' + l + '</span><b>' + v + '</b></div>').join('') + '</div>' +
    (regler.length ? '<h2 style="margin:4px 0 0">À régler (' + regler.length + ')</h2>' + regler.map(([t, c]) => '<div class="regler"><span>' + t + '</span>' + c + '</div>').join('') : '<div class="ok small">Rien à régler : tout est prêt.</div>') +
    (imp.exclus && imp.exclus.length || imp.lignes.some(l => l.errs.length) ? '<div class="small muted">Mis de côté : ' + esc(imp.lignes.filter((l, i) => (imp.exclus || []).includes(i) || /structure elle-même/.test(l.errs.join())).map(l => (l.d.nom + ' ' + (l.d.prenom || '')).trim()).slice(0, 6).join(', ')) + ' <button class="linkbtn" data-act="imp-detail" data-filtre="1">voir</button></div>' : '') +
    '<div class="row between"><button class="linkbtn" data-act="imp-detail">' + (imp.detail ? '▴ Masquer le détail' : '▾ Détail ligne par ligne') + '</button><button class="btn" data-act="imp-etape" data-n="3"' + (bloque ? ' disabled title="Réglez d’abord les points ci-dessus"' : '') + '>Continuer</button></div>' +
    (imp.detail ? impDetail() : '') + '</div>';
}
function impDetail() {
  const imp = S.imp, show = imp.lignes.map((l, i) => i).filter(i => !imp.filtre || impAttention(i));
  return '<label class="check"><input type="checkbox" data-change="imp-filtre"' + (imp.filtre ? ' checked' : '') + '> Seulement les lignes à corriger ou à vérifier</label>' +
    '<div class="tablebox impbox"><table class="imptable"><thead><tr>' + impCols('adherents').map((c, k) => '<th>' + c + '</th>' + (k === 0 ? '<th>État</th>' : '')).join('') + '<th></th></tr></thead><tbody>' + (show.slice(0, 500).map(impRow).join('') || '<tr><td colspan="13" class="muted">Rien à corriger.</td></tr>') + '</tbody></table></div>' +
    '<datalist id="impcats">' + DB.settings.categories.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' + impTresoVue();
}
function importView() {
  const type = S.impType || 'adherents'; const def = IMPORT_TYPES[type]; const imp = S.imp && S.imp.type === type ? S.imp : null;
  if (type === 'adherents') return importAssistant();
  let html = '<div class="card stack" style="max-width:900px"><div class="row between"><h2 style="margin:0">Importer</h2>' + impTypeChoix(type) + '</div>' + (type !== 'soldes' && !imp ? impDepot(type) : '');
  if (type === 'soldes') {
    html += '<div class="small muted">L’argent que la structure a déjà en caisse et en banque le jour où elle commence avec SOLIDOR. Chaque montant est enregistré comme une entrée « Solde de départ ».</div>' +
      '<form class="stack" data-form="imp-soldes"><div class="tablebox"><table><thead><tr><th>Compte de trésorerie</th><th>Solde actuel dans SOLIDOR</th><th>Solde de départ à ajouter</th></tr></thead><tbody>' +
      DB.comptes.filter(c => c.actif).map(c => '<tr><td>' + esc(c.nom) + '</td><td>' + money(soldeCompte(c.id)) + '</td><td><input name="s_' + c.id + '" inputmode="numeric" placeholder="0" style="height:38px;max-width:180px" aria-label="Solde de départ ' + esc(c.nom) + '"></td></tr>').join('') +
      '</tbody></table></div><div class="row">' + field('Date', 'sdat', '<input id="sdat" name="date" type="date" value="' + today() + '">') + '<button class="btn" type="submit">Enregistrer les soldes de départ</button></div></form></div>';
    return html;
  }
  html += '</div>';
  if (!imp) return html;
  const st = impStats();
  const show = imp.lignes.map((l, i) => i).filter(i => !imp.filtre || impAttention(i));
  html += '<div class="card stack"><div class="row between"><div><strong>' + esc(imp.fichier) + '</strong> · feuille « ' + esc(imp.feuille) + ' » · ' + imp.lignes.length + ' ligne(s)</div><div class="row" id="impsum">' + impSumHtml(st) + '</div></div>' +
    '<div class="small muted">Colonnes reconnues : ' + esc(imp.reconnues.join(', ')) + (imp.ignorees.length ? ' · non utilisées : ' + esc(imp.ignorees.join(', ')) : '') + '</div>' +
    '<div class="ok small">Corrigez directement dans le tableau : chaque case se modifie, et l’état de la ligne se met à jour aussitôt. « Retirer » écarte une ligne de l’import sans toucher à votre fichier.</div>' +
    '<label class="check"><input type="checkbox" data-change="imp-filtre"' + (imp.filtre ? ' checked' : '') + '> Afficher seulement les lignes à corriger ou à vérifier</label>' +
    '<div class="tablebox impbox"><table class="imptable"><thead><tr>' + impCols(type).map((c, k) => '<th>' + c + '</th>' + (k === 0 ? '<th>État</th>' : '')).join('') + '<th></th></tr></thead><tbody>' +
    (show.slice(0, 500).map(impRow).join('') || '<tr><td colspan="13" class="muted">Rien à corriger.</td></tr>') + '</tbody></table></div>' +
    (show.length > 500 ? '<div class="small muted">Affichage limité aux 500 premières lignes. Toutes les lignes seront importées.</div>' : '') +
    (type === 'adherents' ? '<datalist id="impcats">' + DB.settings.categories.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>' : '') +
    (type === 'adherents' ? impPretsVue() + impHistVue() + impTresoVue() : '') +
    '<form class="stack" data-form="imp-go">' + (type === 'adherents' ? '<div class="row">' + field('Mise journalière (pour ceux qui n’en ont pas)', 'imise', inp('imise', 'miseDef', S.imp.miseDef || '', 'inputmode="numeric" placeholder="' + ep().miseDefaut + '"')) + field('Collecteur (pour ceux qui n’en ont pas)', 'icol', '<select id="icol" name="colDef">' + opt('', 'Aucun (au guichet)', S.imp.colDef || '') + collecteurs().map(u => opt(u.id, u.prenom + ' ' + u.nom, S.imp.colDef || '')).join('') + '</select>', 'grow') + '</div>' : '') + '<div class="row">' +
    (type === 'personnel' ? '<div class="small muted">Catégorie : <strong>' + esc((persCat(S.impCat) || persCats()[0]).nom) + '</strong> (modèle de droits « ' + esc(MODELES[(persCat(S.impCat) || persCats()[0]).modele].label) + ' »). Les personnes déjà présentes (même nom ou matricule) sont ignorées.</div>' : type === 'adherents'
      ? '<label class="check"><input type="checkbox" name="maj"' + (imp.maj ? ' checked' : '') + '> Mettre à jour les adhérents déjà présents (même matricule)</label>' + field('Date de reprise des soldes d’épargne', 'idrep', '<input id="idrep" name="dateReprise" type="date" value="' + (imp.dateReprise || today()) + '">')
      : '<label class="check"><input type="checkbox" name="tresorerie"> Enregistrer aussi ces cotisations en trésorerie</label>' + field('Compte', 'icpt', '<select id="icpt" name="compteId">' + compteOptions('k1') + '</select>')) +
    '</div><div class="row"><button class="btn" type="submit" id="impgo"' + (st.ok || st.treso ? '' : ' disabled') + '>Importer ' + st.ok + ' ligne(s)' + (st.treso ? ' et ' + st.treso + ' mouvement(s)' : '') + '</button>' + btn('imp-cancel', 'Annuler', 'ghost') + '</div></form></div>';
  return html;
}

// ---- Correction des lignes dans l’aperçu ----
function impCols(type) { if (type === 'personnel') return ['Ligne', 'Matricule', 'Nom', 'Prénom', 'Genre', 'Téléphone', 'E-mail', 'Fonction']; return type === 'adherents' ? ['Ligne', 'Matricule', 'Civ.', 'Nom', 'Prénom', 'Catégorie', 'Téléphone', 'Adhésion', 'Collecteur', 'Solde épargne'] : ['Ligne', 'Date', 'Membre', 'Type', 'Montant', 'Déjà rendu']; }
function impStats() {
  const L = S.imp.lignes, ex = S.imp.exclus || [];
  const act = L.filter((l, i) => !ex.includes(i));
  return { treso: (S.imp.treso || []).length, ok: act.filter(l => !l.errs.length).length, bad: act.filter(l => l.errs.length).length, exist: act.filter(l => !l.errs.length && l.d.existe).length, check: act.filter(l => !l.errs.length && l.notes.length).length, out: ex.length };
}
function impSumHtml(st) {
  return '<span class="badge b-ok">' + st.ok + ' prête(s)</span>' + (st.check ? '<span class="badge b-warn">' + st.check + ' à vérifier</span>' : '') + (st.bad ? '<span class="badge b-late">' + st.bad + ' à corriger</span>' : '') +
    (st.exist ? '<span class="badge b-info">' + st.exist + ' déjà présent(s)</span>' : '') + (st.out ? '<span class="badge">' + st.out + ' retirée(s)</span>' : '');
}
function impAttention(i) { const l = S.imp.lignes[i]; return (S.imp.exclus || []).includes(i) || l.errs.length || l.notes.length || l.d.existe; }
function impEtat(i) {
  const l = S.imp.lignes[i];
  if ((S.imp.exclus || []).includes(i)) return '<span class="badge">Retirée</span>';
  return (l.errs.length ? '<span class="badge b-late">À corriger</span> <span class="small neg">' + esc(l.errs.join(', ')) + '</span>' :
    (l.d.ajoutCarnet ? '<span class="badge b-info">Client déjà présent · carnet ajouté à sa fiche</span> ' : l.d.existe ? '<span class="badge b-info">Déjà présent</span> ' : l.notes.length ? '<span class="badge b-warn">À vérifier</span> ' : '<span class="badge b-ok">OK</span> ')) +
    (l.notes.length ? ' <span class="small muted">' + esc(l.notes.join(', ')) + '</span>' : '');
}
function impRow(i) {
  const l = S.imp.lignes[i], d = l.d, out = (S.imp.exclus || []).includes(i), type = S.imp.type, raw = S.imp.raw[i];
  const at = f => ' data-change="imp-cell" data-i="' + i + '" data-f="' + f + '"' + (out ? ' disabled' : '');
  const tx = (f, v, extra) => '<input class="cellin" value="' + esc(v == null ? '' : v) + '"' + at(f) + (extra || '') + '>';
  const sel = (f, opts, cur) => '<select class="cellin"' + at(f) + '>' + opts.map(([v, lab]) => opt(v, lab, cur)).join('') + '</select>';
  const err = f => l.errs.some(e => e.includes(f)) ? ' class="bad"' : '';
  let cells;
  if (type === 'personnel') {
    cells = ['<td>' + l.n + '</td>', '<td>' + tx('matricule', d.matricule, ' placeholder="auto" style="width:90px"') + '</td>', '<td' + err('nom') + '>' + tx('nom', d.nom, ' style="width:130px"') + '</td>', '<td>' + tx('prenom', d.prenom, ' style="width:130px"') + '</td>',
      '<td>' + sel('genre', (d.genre ? [] : [['', '?']]).concat([['H', 'H'], ['F', 'F']]), d.genre) + '</td>', '<td>' + tx('telephone', d.telephone, ' inputmode="tel" style="width:120px"') + '</td>', '<td>' + tx('email', d.email, ' style="width:170px"') + '</td>', '<td>' + tx('titre', d.titre, ' style="width:130px"') + '</td>'];
  } else if (type === 'adherents') {
    const colLogin = d.collecteurId ? (DB.users.find(u => u.id === d.collecteurId) || {}).login : '';
    cells = ['<td>' + l.n + '</td>', '<td' + (l.errs.some(e => e.includes('matricule')) ? ' class="bad"' : '') + '>' + tx('matricule', d.matricule, ' placeholder="auto" style="width:96px"') + '</td>',
      '<td>' + (!raw._ed && !parseCivilite(raw.civilite) ? sel('civilite', [['?', '? ' + (raw.civilite || 'vide')], ['M.', 'M.'], ['Mme', 'Mme'], ['Mlle', 'Mlle']], '?') : sel('civilite', [['M.', 'M.'], ['Mme', 'Mme'], ['Mlle', 'Mlle']], d.civilite)) + '</td>',
      '<td' + err('nom') + '>' + tx('nom', d.nom, ' style="width:130px"') + '</td>', '<td>' + tx('prenom', d.prenom, ' style="width:130px"') + '</td>',
      '<td>' + tx('categorie', d.categorie, ' list="impcats" style="width:130px"') + '</td>', '<td>' + tx('telephone', d.telephone, ' inputmode="tel" style="width:120px"') + '</td>',
      '<td><input type="date" class="cellin" value="' + esc(d.dateAdhesion || '') + '"' + at('dateAdhesion') + '></td>',
      '<td>' + sel('collecteur', (!raw._ed && String(raw.collecteur || '').trim() && !d.collecteurId ? [['?', 'Introuvable : ' + raw.collecteur]] : []).concat([['', 'Aucun']], collecteurs().map(u => [u.login, u.prenom + ' ' + u.nom])), !raw._ed && String(raw.collecteur || '').trim() && !d.collecteurId ? '?' : colLogin) + '</td>',
      '<td' + err('solde') + '>' + tx('solde', d.solde, ' inputmode="numeric" style="width:100px"') + '</td>', '<td>' + tx('alim', d.alim, ' inputmode="numeric" style="width:100px"') + '</td>',
      '<td class="r">' + (d.pret ? money(d.pret.reste) : '<span class="muted">—</span>') + (d.photo ? ' <span title="photo reprise">📷</span>' : '') + '</td>'];
  } else {
    const a = d.adherentId ? adh(d.adherentId) : null;
    const hint = !a && raw && (raw.membre || raw.matricule) ? '<div class="small neg">Fichier : ' + esc([raw.matricule, raw.membre].filter(Boolean).join(' · ')) + '</div>' : '';
    cells = ['<td>' + l.n + '</td>', '<td' + err('date') + '><input type="date" class="cellin" value="' + esc(d.date || '') + '"' + at('date') + '></td>',
      '<td' + (l.errs.some(e => e.includes('membre')) ? ' class="bad"' : '') + '>' + sel('matricule', [['', 'Choisir un membre…']].concat(DB.adherents.slice().sort((x, y) => x.nom.localeCompare(y.nom)).map(x => [x.matricule, x.nom + ' ' + x.prenom + ' · ' + x.matricule])), a ? a.matricule : '') + hint + '</td>',
      '<td' + err('tontine') + '>' + sel('type', (l.errs.some(e => e.includes('tontine')) ? [['', 'À choisir…']] : []).concat([['Épargne', 'Épargne']], DB.tontines.map(t => [t.nom, 'Tontine : ' + t.nom])), d.tontineId ? (DB.tontines.find(t => t.id === d.tontineId) || {}).nom : (raw && raw.type && normH(raw.type) !== 'epargne' && !d.tontineId ? '' : 'Épargne')) + '</td>',
      '<td' + err('montant') + '>' + tx('montant', d.montant, ' inputmode="numeric" style="width:100px"') + '</td>', '<td' + err('rendu') + '>' + tx('paye', d.paye, ' inputmode="numeric" style="width:90px"') + '</td>'];
  }
  cells.splice(1, 0, '<td data-etat="' + i + '">' + impEtat(i) + '</td>');
  return '<tr data-row="' + i + '"' + (out ? ' class="off"' : '') + '>' + cells.join('') + '<td>' + btn('imp-excl', out ? 'Remettre' : 'Retirer', 'ghost small', ' data-i="' + i + '"') + '</td></tr>';
}
// À la première correction d’une ligne, on remplace la ligne brute du fichier par les valeurs interprétées
function impNormalize(i) {
  const raw = S.imp.raw[i]; if (raw._ed) return raw; const d = S.imp.lignes[i].d;
  const login = id => id ? (DB.users.find(u => u.id === id) || {}).login || '' : '';
  const n = S.imp.type === 'personnel' ? { matricule: d.matricule, nom: d.nom, prenom: d.prenom, genre: d.genre, telephone: d.telephone, email: d.email, titre: d.titre } : S.imp.type === 'adherents'
    ? Object.assign({}, raw, { matricule: d.matricule, civilite: d.civilite, nom: d.nom, prenom: d.prenom, nomcomplet: '', categorie: d.categorie, telephone: d.telephone, email: d.email, adresse: d.adresse, dateAdhesion: d.dateAdhesion, collecteur: login(d.collecteurId), solde: d.solde, alim: d.alim })
    : { date: d.date || '', matricule: d.adherentId ? adh(d.adherentId).matricule : '', membre: d.adherentId ? '' : raw.membre, montant: d.montant, paye: d.paye, type: d.tontineId ? DB.tontines.find(t => t.id === d.tontineId).nom : (raw.type || ''), collecteur: login(d.userId) };
  n._ed = true; S.imp.raw[i] = n; return n;
}
function impRecheck() { S.imp.lignes = checkImport(S.imp.type, S.imp.raw, S.imp.exclus); }
function impEdit(i, f, v) {
  const r = impNormalize(i); r[f] = v;
  if (S.imp.type === 'cotisations' && f === 'matricule') r.membre = '';
  impRecheck();
  // mise à jour ciblée : la ligne modifiée, l’état des autres lignes, les compteurs
  const tr = document.querySelector('tr[data-row="' + i + '"]'); if (tr) tr.outerHTML = impRow(i);
  document.querySelectorAll('td[data-etat]').forEach(td => { td.innerHTML = impEtat(+td.dataset.etat); });
  const st = impStats(), sum = document.getElementById('impsum'), b = document.getElementById('impgo');
  if (sum) sum.innerHTML = impSumHtml(st);
  if (b) { b.textContent = 'Importer ' + st.ok + ' ligne(s)' + (st.treso ? ' et ' + st.treso + ' mouvement(s)' : ''); b.disabled = !st.ok && !st.treso; }
}

// ---- Prêts repris : à compléter avant l'import (prochaine échéance, nombre d'échéances restantes, rythme) ----
function impPretDef(i) {
  const p = S.imp.lignes[i].d.pret; S.imp.prets = S.imp.prets || {};
  if (!S.imp.prets[i]) {
    let nb = p.nb || 0; if (!nb && p.rembourse > 0 && p.total % p.rembourse === 0 && p.total / p.rembourse <= 60) nb = Math.round(p.reste / p.rembourse);
    let pro = p.prochaine; if (!pro && p.date) { const j = +p.date.slice(8, 10); pro = ajoutMois(p.date, 1, j); while (pro <= today()) pro = ajoutMois(pro, 1, j); }
    S.imp.prets[i] = { prochaine: pro || ajoutMois(today(), 1, +today().slice(8, 10)), nb: nb || '', freq: 'mois', devine: !p.nb && !!nb };
  }
  return S.imp.prets[i];
}
// Où vont les listes de cotisations (versements et remboursements) : un type de tontine à montant libre
function impHistVue() {
  const L = S.imp.lignes.filter(l => l.d.hist); if (!L.length) return '';
  if (S.imp.histCible === undefined) { const s = sections().find(x => /aliment/.test(normH(x.nom))) || sections().find(x => !x.compte); S.imp.histCible = s ? s.id : 'nouvelle'; }
  const dep = L.reduce((s, l) => s + l.d.hist.filter(h => h.sens !== 'retrait').reduce((x, h) => x + h.montant, 0), 0), ret = L.reduce((s, l) => s + l.d.hist.filter(h => h.sens === 'retrait').reduce((x, h) => x + h.montant, 0), 0);
  return '<div class="card stack"><h2 style="margin:0">🧺 Cotisations à montant libre (' + L.length + ' client(s))</h2><div class="small muted">Versements : ' + money(dep) + ' · remboursements : ' + money(ret) + ' · solde : <b>' + money(dep - ret) + '</b>. Chaque mouvement est repris avec sa date (sans toucher à la caisse). Si une fiche client donne un autre solde, c’est la fiche qui compte : SOLIDOR ajoute une correction.' + (!ret ? ' <span class="neg">Ajoutez aussi la liste des remboursements, sinon les soldes seront trop hauts.</span>' : '') + (!dep ? ' <span class="neg">Ajoutez aussi la liste des cotisations (versements).</span>' : '') + '</div>' +
    field('Ces cotisations vont dans', 'imphc', '<select id="imphc" data-change="imp-hc">' + sections().filter(x => !x.compte).map(x => opt(x.id, x.nom, S.imp.histCible)).join('') + opt('nouvelle', '➕ Nouveau type : Tontine alimentaire', S.imp.histCible) + '</select>') + '</div>';
}
// Mouvements de trésorerie : par caisse, catégorie devinée et modifiable
function impTresoVue() {
  const T = S.imp.treso || []; if (!T.length) return '';
  const caisses = [...new Set(T.map(o => o.caisse))], cats = Object.keys(CATS);
  return '<div class="card stack"><h2 style="margin:0">🏦 Mouvements de trésorerie (' + T.length + ')</h2><div class="small muted">Chaque mouvement entre dans la caisse du même nom (créée si besoin). Vérifiez la catégorie : elle sert aux gains et dépenses. Un mouvement déjà importé n’est pas repris deux fois.</div>' +
    caisses.map(c => { const L = T.filter(o => o.caisse === c), k = caisseImport(c, true); return '<div class="small"><b>' + esc(c || 'Caisse non précisée') + '</b> → ' + (k ? esc(k.nom) : 'nouvelle caisse « ' + esc(c || 'Caisse importée') + ' »') + ' · entrées ' + money(L.reduce((s, o) => s + o.entree, 0)) + ' · sorties ' + money(L.reduce((s, o) => s + o.sortie, 0)) + '</div>'; }).join('') +
    '<div class="tablebox"><table><thead><tr><th>Date</th><th>Référence</th><th>Tiers</th><th>Description</th><th class="r">Entrée</th><th class="r">Sortie</th><th>Catégorie</th></tr></thead><tbody>' +
    T.slice(0, 200).map((o, i) => '<tr><td>' + fdate(o.date) + '</td><td class="small">' + esc(o.ref) + '</td><td class="small">' + esc(o.tiers) + '</td><td class="small">' + esc(o.desc) + '</td><td class="r">' + (o.entree ? money(o.entree) : '') + '</td><td class="r neg">' + (o.sortie ? money(o.sortie) : '') + '</td><td><select class="cellin" data-change="imp-tcat" data-i="' + i + '">' + cats.map(k => opt(k, CATS[k], o.categorie)).join('') + '</select></td></tr>').join('') + '</tbody></table></div>' + (T.length > 200 ? '<div class="small muted">200 premiers mouvements affichés ; tous seront importés.</div>' : '') + '</div>';
}
function caisseImport(nom, chercher) {
  const n = normH(nom || 'Caisse importée'); let k = DB.comptes.find(c => normH(c.nom) === n) || DB.comptes.find(c => !c.terrain && (normH(c.nom).includes(n) || n.includes(normH(c.nom))) && n.length >= 4);
  if (!k && !chercher) { k = { id: uid('k'), nom: String(nom || 'Caisse importée').trim().replace(/^./, x => x.toUpperCase()), actif: true, terrain: false }; DB.comptes.push(k); }
  return k || null;
}
function appliquerTreso() {
  const T = S.imp.treso || []; if (!T.length) return ''; let n = 0, deja = 0; const ids = new Set(DB.ops.map(o => o.origine && o.origine.m === 'import' ? o.origine.id : null).filter(Boolean)), vus = {};
  T.forEach(o => { const k = caisseImport(o.caisse), base = k.id + o.date + o.ref + o.entree + o.sortie + o.desc; vus[base] = (vus[base] || 0) + 1; const id = 'ti' + cyrbImp(base + '#' + vus[base]); if (ids.has(id)) { deja++; return; }
    [['entree', o.entree], ['sortie', o.sortie]].forEach(([sens, m]) => { if (m > 0) addOp({ compteId: k.id, sens, montant: m, date: o.date, libelle: [o.desc || o.ref, o.tiers].filter(Boolean).join(' · ') + ' (import)', reference: o.ref, categorie: o.categorie || (sens === 'entree' ? 'autre_entree' : 'autre_sortie'), origine: { m: 'import', id } }); }); n++; });
  audit('Import trésorerie : ' + n + ' mouvement(s)' + (deja ? ', ' + deja + ' déjà présent(s)' : ''));
  return n + ' mouvement(s) de trésorerie' + (deja ? ' (' + deja + ' déjà présent(s), ignorés)' : '');
}
// Fenêtre « Compléter » : seulement les prêts sans nombre d'échéances
function impPretsCartes() {
  const L = S.imp.lignes.map((l, i) => [l, i]).filter(([l, i]) => l.d.pret && !l.d.pret.existant && !l.errs.length && !(S.imp.exclus || []).includes(i)), a = (i, f) => ' data-change="imp-pret" data-i="' + i + '" data-f="' + f + '"';
  const manque = L.filter(([, i]) => !impPretDef(i).nb || S.imp.pretsVus && S.imp.pretsVus.includes(i)); S.imp.pretsVus = manque.map(([, i]) => i);
  return '<h2 style="margin:0">' + manque.length + ' prêt(s) à compléter</h2>' + manque.map(([l, i]) => { const p = l.d.pret, x = impPretDef(i);
    return '<div class="card soft stack" style="gap:8px"><div class="row between"><b>' + esc(l.d.nom + ' ' + l.d.prenom) + (p.numero ? ' · ' + esc(p.numero) : '') + '</b><span>reste <b>' + money(p.reste) + '</b></span></div><div class="row" style="gap:8px;align-items:flex-end">' +
      field('Prochaine échéance', 'ipp' + i, '<input id="ipp' + i + '" type="date" value="' + esc(x.prochaine) + '"' + a(i, 'prochaine') + '>', 'grow') + field('Échéances restantes', 'ipn' + i, '<input id="ipn' + i + '" inputmode="numeric" style="max-width:120px" value="' + esc(x.nb) + '"' + a(i, 'nb') + '>') +
      field('Rythme', 'ipf' + i, '<select id="ipf' + i + '"' + a(i, 'freq') + '>' + ['mois', 'semaine', 'jour'].map(k => opt(k, FREQS[k], x.freq)).join('') + '</select>') + '</div>' + (x.nb ? '<div class="small muted">' + money(Math.round(p.reste / x.nb)) + ' par échéance</div>' : '') + '</div>'; }).join('') +
    (L.length > manque.length ? '<div class="small muted">' + (L.length - manque.length) + ' autre(s) prêt(s) calculé(s) automatiquement.</div>' : '');
}
function impPretsVue() {
  const L = S.imp.lignes.map((l, i) => [l, i]).filter(([l, i]) => l.d.pret && !l.d.pret.existant && !l.errs.length && !(S.imp.exclus || []).includes(i)); if (!L.length) return '';
  const a = (i, f) => ' data-change="imp-pret" data-i="' + i + '" data-f="' + f + '"';
  return '<div class="card stack"><h2 style="margin:0">🤝 Prêts repris (' + L.length + ')</h2><div class="small muted">Le fichier donne le reste à payer, mais pas les dates. Indiquez la prochaine échéance et le nombre d’échéances restantes : SOLIDOR refait l’échéancier (même part d’intérêts que dans le fichier) et suivra les retards et pénalités. Aucun mouvement de caisse : c’est une reprise.</div>' +
    '<div class="tablebox"><table><thead><tr><th>Client</th><th class="r">Principal</th><th class="r">Intérêts</th><th class="r">Déjà remboursé</th><th class="r">Reste</th><th>Prochaine échéance</th><th>Échéances restantes</th><th>Rythme</th></tr></thead><tbody>' +
    L.map(([l, i]) => { const d = l.d, p = d.pret, x = impPretDef(i);
      return '<tr><td><b>' + esc(d.nom + ' ' + d.prenom) + '</b><div class="small muted">' + esc(d.matricule || 'nouveau') + '</div></td><td class="r">' + money(p.principal) + '</td><td class="r">' + money(p.interets) + (p.maj ? '<div class="small neg">+ ' + money(p.maj) + ' majoration</div>' : '') + '</td><td class="r">' + money(p.rembourse) + '</td><td class="r"><b>' + money(p.reste) + '</b></td>' +
        '<td><input type="date" class="cellin" value="' + esc(x.prochaine) + '"' + a(i, 'prochaine') + '></td><td' + (x.nb ? '' : ' class="bad"') + '><input class="cellin" inputmode="numeric" style="width:70px" value="' + esc(x.nb) + '"' + a(i, 'nb') + '>' + (x.nb ? ' <span class="small muted">' + money(Math.round(p.reste / x.nb)) + ' chacune' + (x.devine ? ' (calculé)' : '') + '</span>' : ' <span class="small neg">à remplir</span>') + '</td>' +
        '<td><select class="cellin"' + a(i, 'freq') + '>' + ['mois', 'semaine', 'jour'].map(k => opt(k, FREQS[k], x.freq)).join('') + '</select></td></tr>'; }).join('') + '</tbody></table></div></div>';
}
// Crée le prêt repris : une ligne « déjà remboursé » puis les échéances restantes, avec la même part d'intérêts que le fichier
function creerPretRepris(a, p, x, dateRep) {
  const numF = p.numero && !(DB.prets || []).some(z => z.numero === p.numero) ? p.numero : null; if (!numF) DB.seq.pret = (DB.seq.pret || 0) + 1; const n = Math.max(1, +x.nb || 1), r = p.total ? p.interets / p.total : 0, ech = [];
  if (p.rembourse > 0) { const i0 = Math.round(p.rembourse * r); const dR0 = p.date ? ajoutMois(p.date, 1, +p.date.slice(8, 10)) : null, dR = dR0 && dR0 < (x.prochaine || dateRep) && dR0 <= dateRep ? dR0 : addDays(dateRep, -1); ech.push({ n: 0, date: dR, capital: p.rembourse - i0, interet: i0, pC: p.rembourse - i0, pI: i0, pen: 0, pP: 0, penAsOf: '', payeLe: dR, reprise: true }); }
  let reste = p.reste, d = x.prochaine || dateRep;
  for (let k = 0; k < n; k++) { const m = k === n - 1 ? reste : Math.round(p.reste / n); reste -= m; const it = Math.round(m * r); ech.push({ n: 0, date: d, capital: m - it, interet: it, pC: 0, pI: 0, pen: 0, pP: 0, penAsOf: '' }); d = x.freq === 'jour' ? addDays(d, 1) : x.freq === 'semaine' ? addDays(d, 7) : ajoutMois(d, 1, +(x.prochaine || dateRep).slice(8, 10)); }
  if (p.maj > 0) { const e = ech.find(z => !z.reprise); e.pen = p.maj; }
  const prod = produitNeuf('Reprise'), R = { grace: prod.grace, graceMois: true, penalite: prod.penalite, penaliteAuto: prod.penaliteAuto, rappels: prod.rappels, rendreAuto: prod.rendreAuto, solderGarantie: prod.solderGarantie, delaiGarantie: prod.delaiGarantie, partiel: prod.partiel, anticipeFixe: prod.anticipeFixe, indemnite: prod.indemnite, surplus: prod.surplus };
  const pr = { id: uid('pr'), numero: numF || 'P-' + String(DB.seq.pret).padStart(4, '0'), adherentId: a.id, produitId: null, methode: 'fixe', frequence: x.freq || 'mois', montant: p.principal, mois: n + (p.rembourse > 0 ? 1 : 0), taux: p.principal ? Math.round(p.interets / p.principal * 1000) / 10 : 0, frais: 0, verse: p.principal, date: p.date || dateRep, compteId: null, collecteurId: a.collecteurId || null, echeances: ech, statut: 'en_cours', userId: (me() || {}).id, garantie: null, regles: R, envois: {}, repris: true };
  renumeroter(pr); DB.prets.push(pr); return pr;
}

