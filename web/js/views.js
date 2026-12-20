// ===== Écrans =====
const S = { page: null, tab: {}, err: '', msg: '', modal: null, editAdh: null, editUser: null, tontineId: null, payAdh: '', colId: '', q: { crit: 'nom', val: '' }, f: {} };

const opt = (v, l, cur) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(l) + '</option>';
const field = (label, id, html, cls) => '<div class="field ' + (cls || '') + '"><label for="' + id + '">' + label + '</label>' + html + '</div>';
const inp = (id, name, val, extra) => '<input id="' + id + '" name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '>';
const btn = (act, label, cls, data) => '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (data || '') + '>' + label + '</button>';
const adhOptions = (cur, empty) => (empty ? opt('', empty, cur) : '') + DB.adherents.slice().sort((a, b) => a.nom.localeCompare(b.nom)).map(a => opt(a.id, a.nom + ' ' + a.prenom + ' · ' + a.matricule, cur)).join('');
const compteOptions = (cur, filter) => DB.comptes.filter(c => c.actif && (!filter || filter(c))).map(c => opt(c.id, c.nom, cur)).join('');
const tabs = (page, list) => '<div class="tabs">' + list.map(([k, l]) => '<button data-act="tab" data-page="' + page + '" data-tab="' + k + '" class="' + ((S.tab[page] || list[0][0]) === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
const curTab = (page, def) => S.tab[page] || def;
const photoTag = (key, initials, cls) => PHOTOS[key] ? '<img class="avatar ' + (cls || '') + '" src="' + PHOTOS[key] + '" alt="">' : '<div class="avatar ' + (cls || '') + '">' + esc(initials) + '</div>';
const adhPhoto = (a, cls) => photoTag(a.id, (a.prenom[0] || '') + (a.nom[0] || ''), cls);
const logoTag = () => PHOTOS.logo ? '<img class="logo img" src="' + PHOTOS.logo + '" alt="Logo">' : '<div class="logo">' + esc(DB.settings.sigle) + '</div>';
const expBtns = (k, m) => can(m, 'editer') ? btn('exp', 'Excel', 'ghost', ' data-k="' + k + '" data-f="xlsx"') + btn('exp', 'PDF', 'ghost', ' data-k="' + k + '" data-f="pdf"') : '';
const photoField = (key, initials, label) => { const v = S.pendingPhoto !== undefined ? S.pendingPhoto : PHOTOS[key]; return '<div class="row photofield">' + (v ? '<img class="avatar big" src="' + v + '" alt="">' : '<div class="avatar big">' + esc(initials || '?') + '</div>') + '<div class="stack" style="gap:6px"><label>' + label + '</label><div class="row"><label class="btn ghost small filebtn">' + (v ? 'Changer la photo' : 'Ajouter une photo') + '<input type="file" accept="image/*" data-change="photo-pick" hidden></label>' + (v ? btn('photo-clear', 'Retirer', 'ghost small') : '') + '</div></div></div>'; };
const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>';
const pwd = (id, name, extra) => '<div class="pwd"><input id="' + id + '" name="' + name + '" type="password" ' + (extra || '') + '><button type="button" class="eye" data-act="eye" data-for="' + id + '" aria-label="Afficher le mot de passe" title="Afficher le mot de passe">' + EYE + '</button></div>';
const PAGES_INFO = {
  tableau: ['📊', 'Tableau de bord', 'Vue d’ensemble de la structure : argent, membres, collecte et tontines'],
  adherents: ['👥', 'Clients', 'Fiches des membres, photos, épargne et collecteur de chacun'],
  personnel: ['🪪', 'Personnel', 'Toute l’équipe par catégorie : direction, caissiers, collecteurs, contrôleurs…'],
  cotisations: ['💰', 'Cotisations', 'Cotisations du carnet encaissées au bureau, et retraits'],
  tontines: ['🔄', 'Tontines tournantes', 'Tontines tournantes : tours, cagnottes et retards'],
  collecte: ['🛵', 'Collecte terrain', 'Tournées des collecteurs, versements au bureau et écarts'],
  tresorerie: ['🏦', 'Caisses', 'Caisses du bureau, argent chez les collecteurs, banque : journal par jour et bilans'],
  prets: ['🤝', 'Prêts', 'Octroi, échéanciers, remboursements, retards et garanties'],
  paie: ['💵', 'Paie du personnel', 'Parts des collecteurs, salaires, avances et paiement du mois'],
  assistant: ['🚀', 'Assistant de démarrage', 'Réglez votre structure étape par étape'],
  rapports: ['📈', 'Rapports', 'Exports Excel et PDF, bilans par période'],
  parametres: ['⚙️', 'Paramètres', 'Configuration de la structure et de l’application'],
  journal: ['🧾', 'Journal d’audit', 'Qui a fait quoi et quand'],
  corrections: ['↩', 'Corrections', 'Annuler, rétablir, imports et doublons']
};
const MENU = [[null, ['tableau']], ['Clients', ['adherents', 'collecte', 'tontines']], ['Argent', ['prets', 'tresorerie']], ['Équipe', ['personnel', 'paie']], ['Administration', ['assistant', 'journal', 'corrections', 'parametres']]];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const dateLongue = () => { const d = new Date(); const j = JOURS[d.getDay()]; return j[0].toUpperCase() + j.slice(1) + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear(); };
const heureNow = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const head = (title, actions, sub, icone) => { const i = PAGES_INFO[S.page] || ['', '', ''];
  return '<div class="phead"><div class="pic">' + (icone || i[0]) + '</div><div class="ptxt"><h1>' + title + '</h1><div class="muted">' + esc(sub == null ? i[2] : sub) + '</div></div>' +
    '<div class="pdate noprint"><b>' + dateLongue() + '</b><span>Il est ' + heureNow() + ' <button class="aide" data-act="guide" data-s="' + S.page + '" title="Guide d’utilisation" aria-label="Guide d’utilisation">?</button></span>' + ((S.hist || []).length ? btn('back', '← Page précédente', 'ghost small') : '') + '</div></div>' +
    (actions ? '<div class="row noprint pactions">' + actions + '</div>' : ''); };
const kpis = list => '<div class="kpis">' + list.filter(Boolean).map(([v, l, c]) => '<div class="card kpi ' + (c || '') + '"><strong>' + v + '</strong><span>' + l + '</span></div>').join('') + '</div>';
const tag = (t, c) => '<span class="tag ' + (c || '') + '">' + t + '</span>';

function allowedPages() { return MODULES.filter(([m]) => can(m, 'voir') && (m !== 'corrections' || can('corrections', 'modifier')) && (['tableau', 'adherents', 'personnel', 'parametres', 'journal', 'rapports', 'assistant', 'corrections'].includes(m) || moduleOn(m))); }

// Téléphone : barre du bas (4 boutons), « Plus » ouvre le menu complet
function barreBas(u, ok) {
  const col = u.modele === 'collecteur', L = [['tableau', '🏠', 'Accueil'], ['adherents', '👥', 'Clients'], ok.has('collecte') ? ['collecte', '🛵', col ? 'Tournée' : 'Collecte'] : ['tresorerie', '🏦', 'Caisses']].filter(x => ok.has(x[0]));
  return '<nav class="barrebas noprint" aria-label="Menu rapide" style="grid-template-columns:repeat(' + (L.length + 1) + ',1fr)">' + L.map(([p, i, l]) => '<button data-act="nav" data-page="' + p + '" class="' + (S.page === p && !S.menuMob ? 'on' : '') + '"><i>' + i + '</i>' + l + '</button>').join('') + '<button data-act="menu-mob" class="' + (S.menuMob ? 'on' : '') + '"><i>☰</i>Plus</button></nav>';
}
function renderApp() {
  const le = LIC.etat();
  if (le === 'aucune') return '<div class="marque">' + accueilView() + '</div>';
  if (le === 'bloque' || le === 'inconnu' || le === 'expire') return verrouView();
  const u = me();
  if (!u) return S.oubli ? oubliView() : loginView();
  const pages = allowedPages();
  if (!pages.length) return '<div class="center"><div class="card">Aucun module autorisé pour ce compte. <button class="btn" data-act="logout">Se déconnecter</button></div></div>';
  if (!S.page || !pages.some(([m]) => m === S.page)) S.page = (u.modele === 'collecteur' && pages.some(([m]) => m === 'collecte')) ? 'collecte' : pages[0][0];
  if (u.mdpProvisoire) return changerMdpView(u);
  const ok = new Set(pages.map(([m]) => m));
  const side = MENU.map(([g, ms]) => { const vis = ms.filter(m => ok.has(m) && !(m === 'assistant' && DB.settings.assistantFait)); if (!vis.length) return ''; return (g ? '<div class="sgrp">' + g + '</div>' : '') + vis.map(m => '<button data-act="nav" data-page="' + m + '" class="' + (m === S.page ? 'on' : '') + '"><i>' + PAGES_INFO[m][0] + '</i>' + (m === 'collecte' && u.modele === 'collecteur' ? 'Ma tournée' : PAGES_INFO[m][1]) + '</button>').join(''); }).join('');
  const views = { tableau: dashView, adherents: adherentsView, cotisations: cotisationsView, tontines: tontinesView, collecte: collecteView, prets: pretsView, tresorerie: tresorerieView, rapports: rapportsView, personnel: personnelView, paie: paieView, parametres: paramsView, journal: journalView, assistant: assistantView, corrections: correctionsView };
  return '<div class="app">' +
    '<nav class="side noprint' + (S.menuMob ? ' open' : '') + '" aria-label="Menu"><div class="brand">' + logoTag() + '<div><strong>' + esc(DB.settings.nom) + '</strong></div></div><div class="me">' + photoTag(u.id, (u.prenom[0] || '') + (u.nom[0] || ''), 'sm') + '<div><strong>' + esc(u.prenom + ' ' + u.nom) + '</strong><span>' + esc(u.titre || u.poste) + '</span></div></div>' + side +
    '<div class="sidefoot"><button data-act="guide" data-s="">📘 Guide d’utilisation</button><button data-act="logout">Se déconnecter</button>' + (le === 'demo' ? '<div class="small" style="color:#E7C66A;margin-top:8px;text-align:center">● Démonstration (sans serveur)</div>' : '<div id="syncind" class="small" style="margin-top:8px;text-align:center;color:' + SYNC.texte()[1] + '">● ' + esc(SYNC.texte()[0]) + '</div>') + '<div class="small solmarque" style="color:#7F8B84;margin-top:4px">' + SOL_PIECE(14) + ' SOLIDOR ' + VERSION + '</div></div></nav>' +
    '<main class="main"><div class="printhead"><div class="row" style="align-items:center">' + logoTag() + '<strong>' + esc(DB.settings.nom) + ' (' + esc(DB.settings.sigle) + ')</strong></div><span>' + esc(DB.settings.contacts) + ' · Édité le ' + fdate(today()) + ' par ' + esc(u.prenom + ' ' + u.nom) + '</span></div>' +
    bandeauMaj() + (S.msg ? '<div class="ok noprint">' + esc(S.msg) + '</div>' : '') + (S.err ? '<div class="err noprint">' + esc(S.err) + '</div>' : '') +
    views[S.page]() + '</main>' + barreBas(u, ok) + '</div>' + (S.modal ? modalView() : '');
}

function loginView() {
  if (S.licChg) return '<div class="marque">' + licChgView() + '</div>' + (S.modal ? modalView() : '');
  return '<div class="center"><form class="card login stack" data-form="login"><div class="row"><button type="button" data-act="lic-logo" class="logobtn" aria-label="Logo">' + logoTag() + '</button><div><strong>' + esc(DB.settings.nom) + '</strong><div class="muted small">Gestion microfinance et tontine</div></div></div>' +
    (S.err ? '<div class="err">' + esc(S.err) + '</div>' : '') + (S.msg ? '<div class="ok">' + esc(S.msg) + '</div>' : '') +
    field('Identifiant', 'llog', inp('llog', 'login', '', 'autocomplete="off"')) + field('Mot de passe', 'lpass', pwd('lpass', 'pass', 'autocomplete="current-password"')) +
    '<button class="btn block" type="submit">Se connecter</button>' + '<button type="button" class="linkbtn" data-act="oubli">Mot de passe oublié ?</button>' +
    (LIC.etat() === 'demo' ? '<div class="small muted">Démonstration : admin / admin123 · caisse / caisse123 · kodjo / collecte123</div>' : '') + '<div class="small muted solmarque">' + SOL_PIECE(16) + ' SOLIDOR · gestion microfinance et tontine</div></form></div>';
}

// ---------- Tableau de bord ----------
// Période choisie en haut du tableau de bord
function periode() {
  const p = S.periode || 'mois', t = today(), d = new Date(t + 'T12:00:00');
  if (p === 'jour') return { p, du: t, au: t, nom: 'aujourd’hui' };
  if (p === 'semaine') { const lun = addDays(t, -((d.getDay() + 6) % 7)); return { p, du: lun, au: t, nom: 'de la semaine' }; }
  if (p === 'annee') return { p, du: t.slice(0, 4) + '-01-01', au: t, nom: 'de l’année' };
  if (p === 'dates') return { p, du: S.pdu || t.slice(0, 8) + '01', au: S.pau || t, nom: 'du ' + fdate(S.pdu || t.slice(0, 8) + '01') + ' au ' + fdate(S.pau || t) };
  return { p, du: t.slice(0, 8) + '01', au: t, nom: 'du mois' };
}
function dashChiffres(du, au) {
  const ent = {}, sor = {};
  DB.ops.filter(o => o.categorie !== 'transfert' && o.date >= du && o.date <= au).forEach(o => { const x = o.sens === 'entree' ? ent : sor; x[o.categorie] = (x[o.categorie] || 0) + o.montant; });
  const sumE = Object.values(ent).reduce((a, b) => a + b, 0), sumS = Object.values(sor).reduce((a, b) => a + b, 0);
  return { ent, sor, sumE, sumS, nouveaux: DB.adherents.filter(a => a.dateAdhesion >= du && a.dateAdhesion <= au).length };
}
// Étapes de démarrage (disparaissent quand tout est fait)
function etapesDemarrage() {
  const s = DB.settings;
  return [
    ['Structure et logo', !!(s.contacts && (PHOTOS.logo || s.sigle)), 'parametres', 'structure'],
    ['Caisses et banques', DB.ops.length > 0 || DB.comptes.length > 3, 'tresorerie', 'comptes'],
    ['Modules', !!s.modulesOk, 'parametres', 'modules'],
    ['Personnel', DB.users.length > 1, 'personnel', ''],
    ['Adhérents', DB.adherents.length > 0, 'adherents', ''],
    ['Soldes de départ', DB.ops.some(o => o.categorie === 'reprise' || o.categorie === 'apport'), 'parametres', 'import'],
    ['Messages et WhatsApp', !!(s.email || (MSG.waEtat && MSG.waEtat.pret)), 'parametres', 'messages']
  ];
}
// Ce qui demande une action maintenant
function aFaire() {
  const out = [], t = today();
  if (moduleOn('collecte') && can('collecte', 'voir')) collecteurs().forEach(u => { const r = collecteJour(u.id, t); if (r.collecte - r.verse) out.push(['🛵', 'Écart de ' + u.prenom + ' ' + u.nom + ' (' + money(r.verse - r.collecte) + ')', 'Voir', 'collecte', 'jour', '']); });
  if (moduleOn('tontines') && can('tontines', 'voir')) DB.tontines.filter(x => !tontineTerminee(x)).forEach(x => {
    const tours = tontineTours(x), nx = tours.find(y => !y.remise), cur = tours.filter(y => y.date <= t).length;
    if (nx && nx.date <= t) out.push(['🔄', 'Cagnotte du tour ' + nx.numero + ' à verser à ' + adhName(nx.beneficiaireId) + ' (' + x.nom + ')', 'Verser', 'tontines', '', x.id]);
    const ret = x.membres.filter(m => tontineCotise(x.id, m) < cur * x.part).length;
    if (cur && ret) out.push(['📣', ret + ' membre(s) en retard de cotisation (' + x.nom + ')', 'Relancer', 'tontines', '', x.id]);
  });
  if (estDirecteur()) (DB.demandes || []).filter(d => d.etat === 'attente').forEach(d => out.push(['🧾', 'Nouveau carnet demandé pour ' + adhName(d.adherentId) + ' (' + MOTIFS[d.motif][0].toLowerCase() + ')', 'Décider', '', '', '', d.id]));
  if (estDirecteur()) (DB.settings.alertes || []).forEach(x => out.push(['⚠️', x.texte + ' (signalé par ' + userName(x.par) + ')', 'Vu', '', '', '', '', x.id]));
  if (can('personnel', 'voir')) { const n = DB.users.filter(u => u.login && u.actif && !u.accesEnvoye && u.id !== (me() || {}).id).length; if (n) out.push(['🪪', n + ' accès du personnel pas encore envoyé(s)', 'Envoyer', 'personnel', '', '']); }
  return out;
}
function donutSvg(e, s) {
  const tot = e + s, r = 44, c = 2 * Math.PI * r, pe = tot ? e / tot : 0;
  return '<svg viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="Entrées et sorties"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#E5DFD2" stroke-width="18"/>' +
    (tot ? '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#1E7A45" stroke-width="18" stroke-dasharray="' + (pe * c).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 60 60)"/><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#A33A0F" stroke-width="18" stroke-dasharray="' + ((1 - pe) * c).toFixed(1) + ' ' + c.toFixed(1) + '" stroke-dashoffset="-' + (pe * c).toFixed(1) + '" transform="rotate(-90 60 60)"/>' : '') +
    '<text x="60" y="65" text-anchor="middle" font-size="15" font-weight="700" fill="#16211C">' + (tot ? Math.round(pe * 100) + ' %' : '—') + '</text></svg>';
}
function dashViewAncien() {
  const u = me(), P = periode(), D = dashChiffres(P.du, P.au);
  const H = DB.adherents.filter(a => sexe(a) === 'H').length, F = DB.adherents.length - H;
  const epargne = DB.adherents.reduce((s, a) => s + epargneSolde(a.id), 0);
  const actives = DB.tontines.filter(t => !tontineTerminee(t));
  const retards = actives.reduce((n, x) => { const cur = tontineTours(x).filter(y => y.date <= today()).length; return n + (cur ? x.membres.filter(m => tontineCotise(x.id, m) < cur * x.part).length : 0); }, 0);
  // Pour bien démarrer (directeur seulement, tant que tout n'est pas fait)
  const et = etapesDemarrage(), faits = et.filter(e => e[1]).length;
  const demarrage = u.modele === 'directeur' && faits < et.length && !DB.settings.demarrageMasque ? '<div class="todo noprint"><div class="row between"><b>Pour bien démarrer : ' + faits + ' étape(s) sur ' + et.length + ' faite(s)</b><button class="linkbtn small" data-act="demarrage-masquer">Masquer</button></div><div>' +
    et.map(([l, ok, pg, tb]) => '<button class="ch' + (ok ? ' ok' : '') + '" data-act="nav" data-page="' + pg + '"' + (tb ? ' data-tab="' + tb + '"' : '') + '>' + (ok ? '✓ ' : '') + l + '</button>').join('') + '</div></div>' : '';
  const per = '<div class="pills noprint">' + [['jour', 'Aujourd’hui'], ['semaine', 'Cette semaine'], ['mois', 'Ce mois'], ['annee', 'Cette année'], ['dates', 'Choisir les dates']].map(([k, l]) => '<button class="' + (P.p === k ? 'on' : '') + '" data-act="periode" data-p="' + k + '">' + l + '</button>').join('') +
    (P.p === 'dates' ? '<form class="row" data-form="periode-dates" style="gap:6px"><input type="date" name="du" value="' + P.du + '" style="height:34px;width:auto"><input type="date" name="au" value="' + P.au + '" style="height:34px;width:auto"><button class="btn small" type="submit">OK</button></form>' : '') +
    '<span style="flex:1"></span>' + expBtns('tableau', 'tableau') + btn('print', 'Imprimer', 'ghost small') + '</div>';
  const recherche = '<form class="dsearch noprint row nowrap" data-form="dash-search" style="gap:8px"><input name="q" value="' + esc(S.dq || '') + '" placeholder="🔍 Rechercher un adhérent : nom, matricule, téléphone… (puis Entrée)"><button type="button" class="btn ghost" data-act="scan" style="height:46px">📷 Scanner</button></form>' + (S.dq ? dashResultats() : '');
  const af = aFaire();
  const afHtml = '<div class="card"><h2>À faire maintenant</h2>' + (af.length ? af.map(([ic, t, b, pg, tb, id, dem, al]) => '<div class="li"><span>' + ic + ' ' + esc(t) + '</span>' + (dem ? '<button class="btn small" data-act="dem-voir" data-id="' + dem + '">' + b + '</button>' : al ? '<button class="btn ghost small" data-act="alerte-vue" data-id="' + al + '">' + b + '</button>' : '<button class="btn ghost small" data-act="nav" data-page="' + pg + '"' + (tb ? ' data-tab="' + tb + '"' : '') + (id ? ' data-ton="' + id + '"' : '') + '>' + b + '</button>') + '</div>').join('') : '<div class="li muted">✔ Rien à faire pour le moment.</div>') + '</div>';
  const dern = DB.ops.filter(o => !o.cloture).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1)).slice(0, 6);
  const dernHtml = '<div class="card"><h2>Dernières opérations</h2>' + (dern.map(o => '<div class="li"><span>' + fdate(o.date).slice(0, 5) + ' · ' + esc(o.libelle) + '</span><strong class="' + (o.sens === 'sortie' ? 'neg' : '') + '">' + (o.sens === 'sortie' ? '− ' : '') + money(o.montant) + '</strong></div>').join('') || '<div class="li muted">Aucune opération.</div>') + '</div>';
  const days = []; for (let i = 6; i >= 0; i--) days.push(daysAgo(i));
  const vals = days.map(d => DB.cotisations.filter(c => c.date === d).reduce((s, c) => s + c.montant, 0)), max = Math.max(1, ...vals), tot7 = vals.reduce((a, b) => a + b, 0);
  const best = vals.indexOf(Math.max(...vals));
  const bars = days.map((d, i) => '<div class="bar"><span class="v">' + (vals[i] ? Math.round(vals[i] / 1000) + ' k' : '0') + '</span><i style="height:' + Math.round(vals[i] / max * 100) + '%"></i><span>' + d.slice(8, 10) + '/' + d.slice(5, 7) + '</span></div>').join('');
  const recap = (obj, neg) => Object.keys(obj).sort((a, b) => obj[b] - obj[a]).map(k => '<div class="li"><span>' + CATS[k] + '</span><strong class="' + (neg ? 'neg' : '') + '">' + money(obj[k]) + '</strong></div>').join('') || '<div class="li muted">Aucune</div>';
  const cols = collecteurs().map(c => { const r = collecteJour(c.id, today()), e = r.collecte - r.verse; return '<tr><td>' + esc(c.prenom + ' ' + c.nom) + '</td><td>' + money(r.collecte) + '</td><td>' + money(r.verse) + '</td><td>' + (!r.collecte && !r.verse ? tag('Pas passé', 'o') : e ? tag(money(-e), 'r') : tag('0', 'g')) + '</td></tr>'; }).join('');
  const top = DB.adherents.map(a => [a, epargneSolde(a.id)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const sansCol = DB.adherents.filter(a => !a.collecteurId).length, il30 = daysAgo(30);
  const inactifs = DB.adherents.filter(a => a.dateAdhesion < il30 && !DB.cotisations.some(c => c.adherentId === a.id && c.date >= il30)).length;
  return head('Bonjour, ' + esc(u.prenom), '', 'Tableau de bord · vue d’ensemble de la structure : argent, membres, collecte et tontines') + demarrage + recherche + per +
    kpis([[money(soldeTotal()), 'solde de trésorerie (' + DB.comptes.filter(c => c.actif).length + ' comptes)', 'g'], [String(DB.adherents.length), 'adhérents · ' + H + ' H · ' + F + ' F'], [money(epargne), 'épargne des clients · ' + money(DB.adherents.reduce((x, a) => x + soldes(a.id).dispo, 0)) + ' disponible'], moduleOn('tontines') ? [String(actives.length), 'tontines en cours' + (retards ? ' · ' + retards + ' retard(s)' : ''), retards ? 'r' : ''] : null]) +
    kpis([[money(D.sumE), 'entrées ' + P.nom, 'g'], [money(D.sumS), 'sorties ' + P.nom, 'r'], [money(D.sumE - D.sumS), 'résultat ' + P.nom, D.sumE - D.sumS < 0 ? 'r' : ''], ['+ ' + D.nouveaux, 'nouveaux adhérents ' + P.nom]]) +
    '<div class="grid2">' + afHtml + dernHtml + '</div>' +
    '<div class="grid2"><div class="card"><h2>Collecte des 7 derniers jours</h2><div class="small muted">Total : ' + money(tot7) + (tot7 ? ' · meilleur jour : ' + fdate(days[best]).slice(0, 5) : '') + '</div><div class="bars">' + bars + '</div></div>' +
    '<div class="card"><h2>Entrées et sorties ' + P.nom + '</h2><div class="row" style="align-items:center;gap:20px;flex-wrap:nowrap">' + donutSvg(D.sumE, D.sumS) + '<div class="stack" style="gap:6px;font-size:14px"><span><b style="color:#1E7A45">■</b> Entrées ' + money(D.sumE) + '</span><span><b style="color:#A33A0F">■</b> Sorties ' + money(D.sumS) + '</span><span class="muted small">Hors transferts entre caisses</span></div></div></div></div>' +
    '<div class="grid2"><div class="card"><h2>Entrées ' + P.nom + ' : ' + money(D.sumE) + '</h2>' + recap(D.ent) + '</div><div class="card"><h2>Sorties ' + P.nom + ' : ' + money(D.sumS) + '</h2>' + recap(D.sor, true) + '</div></div>' +
    '<div class="grid2">' + (moduleOn('collecte') ? '<div class="card"><h2>Collecteurs aujourd’hui</h2>' + (cols ? '<table><thead><tr><th>Collecteur</th><th>Collecté</th><th>Versé</th><th>Écart</th></tr></thead><tbody>' + cols + '</tbody></table>' : '<div class="muted">Aucun collecteur.</div>') + '</div>' : '') +
    '<div class="card"><h2>Plus grosses épargnes en cours</h2>' + (top.map(([a, v]) => '<div class="li"><span>' + esc(a.nom + ' ' + a.prenom) + '</span><strong>' + money(v) + '</strong></div>').join('') || '<div class="li muted">Aucune épargne en cours.</div>') +
    '<div class="small muted" style="margin-top:8px">À surveiller : ' + sansCol + ' adhérent(s) sans collecteur, ' + inactifs + ' sans cotisation depuis 30 jours</div></div></div>';
}
function dashResultats() {
  const q = S.dq.toLowerCase().trim(); const r = DB.adherents.filter(a => (a.nom + ' ' + a.prenom + ' ' + a.prenom + ' ' + a.nom + ' ' + a.matricule + ' ' + a.telephone + ' ' + (a.adresse || '')).toLowerCase().includes(q)).slice(0, 8);
  return '<div class="card stack noprint" style="gap:0">' + (r.length ? r.map(a => '<div class="li"><span class="row nowrap" style="align-items:center">' + adhPhoto(a, 'sm') + '<span><b>' + esc(a.nom + ' ' + a.prenom) + '</b> <span class="small muted">' + esc(a.matricule) + ' · ' + esc(a.telephone || '') + '</span></span></span><span class="row nowrap"><span class="small">épargne ' + money(epargneSolde(a.id)) + '</span>' + btn('adh-fiche', 'Fiche', 'ghost small', ' data-id="' + a.id + '"') + '</span></div>').join('') : '<div class="li muted">Aucun adhérent trouvé.</div>') + '</div>';
}
function collecteJour(uidC, date) {
  const collecte = DB.cotisations.filter(c => c.collecteurId === uidC && c.date === date).reduce((s, c) => s + c.montant, 0) + (DB.remboursements || []).filter(r => r.origine === 'collecte:' + uidC && r.date === date).reduce((s, r) => s + r.montant, 0) + (DB.carte || []).filter(x => x.collecteurId === uidC && x.sens === 'depot' && x.date === date).reduce((s, x) => s + x.montant, 0);
  const verse = DB.ops.filter(o => o.origine && o.origine.m === 'versement' && o.origine.id === uidC && o.date === date && o.sens === 'sortie').reduce((s, o) => s + o.montant, 0);
  return { collecte, verse };
}

// ---------- Adhérents ----------
function adherentsView() {
  if (S.editAdh) return adherentForm();
  if (S.ficheAdh && adh(S.ficheAdh)) return ficheAdhPage(adh(S.ficheAdh));
  const ongA = [['liste', '👥 Clients']].concat(can('import', 'modifier') && can('adherents', 'ajouter') ? [['import', '📥 Importer']] : [], can('adherents', 'modifier') ? [['carnets', '🖨 Carnets']] : []);
  if (curTab('adherents', 'liste') === 'carnets') return head('Clients', '') + tabs('adherents', ongA) + carnetsTontineVue();
  if (curTab('adherents', 'liste') === 'import') { S.impType = S.impType || 'adherents'; return head('Clients', '') + tabs('adherents', ongA) + importView(); }
  const tous = DB.adherents.filter(a => !seulementSiens(me()) || a.collecteurId === me().id), list = adherentsList();
  const ep = tous.reduce((x, a) => x + epargneSolde(a.id), 0), epOn = DB.adherents.some(epOuvert), sansCol = tous.filter(a => !a.collecteurId).length;
  const q = S.q || {}, prOn = moduleOn('prets') && can('prets', 'voir'), secOn = sections().length > 0;
  const resteP = a => (DB.prets || []).filter(p => p.adherentId === a.id && p.statut !== 'solde').reduce((x, p) => x + etatPret(p).totalReste, 0);
  const rows = list.slice(0, 600).map(a => { const rp = prOn ? resteP(a) : 0, so = secOn ? sections().reduce((x, sc) => x + secSolde(a.id, sc.id), 0) : 0;
    return '<tr class="clic" data-act="adh-fiche" data-id="' + a.id + '"><td><div class="row nowrap" style="align-items:center">' + adhPhoto(a, 'sm') + '<div><strong>' + esc(a.nom + ' ' + a.prenom) + '</strong><div class="small muted">' + esc(a.matricule) + (a.telephone ? ' · ' + esc(telAffiche(a.telephone.length === 8 ? '228' + a.telephone : a.telephone)) : '') + '</div></div></div></td>' +
    '<td>' + (a.collecteurId ? esc(userName(a.collecteurId)) : tag('Guichet', 'o')) + '</td><td class="r"><strong>' + money(epargneSolde(a.id)) + '</strong></td>' + (epOn ? '<td class="r">' + (epOuvert(a) ? money(soldeEp(a.id).total) : '<span class="muted">—</span>') + '</td>' : '') + (secOn ? '<td class="r">' + (so ? money(so) : '<span class="muted">—</span>') + '</td>' : '') + (prOn ? '<td class="r' + (rp ? ' neg' : '') + '">' + (rp ? money(rp) : '<span class="muted">—</span>') + '</td>' : '') +
    '<td class="noprint r">' + btn('adh-plus', '⋯', 'ghost small', ' data-id="' + a.id + '" aria-label="Plus d’actions"') + '</td></tr>'; }).join('');
  const cols = collecteurs();
  const exporter = '<details class="drop"><summary class="btn ghost">Plus ▾</summary><div class="dropmenu">' + btn('scan', '📷 Scanner un carnet', 'ghost') + (list.length ? btn('adh-ecrire-tous', '📣 Écrire à ' + (list.length === tous.length ? 'tous' : 'ces ' + list.length + ' clients'), 'ghost') : '') + expBtns('adherents', 'adherents') + (can('adherents', 'editer') ? btn('print', 'Imprimer', 'ghost') : '') + '</div></details>';
  return head('Clients', '') + tabs('adherents', [['liste', '👥 Clients']].concat(can('import', 'modifier') && can('adherents', 'ajouter') ? [['import', '📥 Importer']] : [], can('adherents', 'modifier') ? [['carnets', '🖨 Carnets']] : [])) +
    '<form class="row toolbar noprint" data-form="adh-search">' + inp('qv', 'val', q.val || '', 'placeholder="🔍 Nom, code, téléphone… (puis Entrée)" class="grow"') +
    (seulementSiens(me()) ? '' : '<select id="qcol" name="col" data-change="adh-filtre" aria-label="Collecteur">' + opt('', 'Tous les collecteurs', q.col || '') + opt('aucun', 'Au guichet', q.col || '') + cols.map(c => opt(c.id, c.prenom + ' ' + c.nom, q.col || '')).join('') + '</select>') +
    (DB.settings.categories.length > 1 ? '<select id="qcat" name="cat" data-change="adh-filtre" aria-label="Catégorie">' + opt('', 'Toutes catégories', q.cat || '') + DB.settings.categories.map(c => opt(c, c, q.cat || '')).join('') + '</select>' : '') +
    (q.val || q.cat || q.col ? btn('adh-reset', 'Effacer', 'ghost') : '') + exporter + (can('adherents', 'ajouter') ? btn('adh-new', '+ Nouveau client') : '') + '</form>' +
    '<div class="tablebox"><table class="liste"><thead><tr><th>Client</th><th>Collecteur</th><th class="r">Compte tontine</th>' + (epOn ? '<th class="r">Épargne</th>' : '') + (secOn ? '<th class="r">Autres tontines</th>' : '') + (prOn ? '<th class="r">Prêt (reste)</th>' : '') + '<th class="noprint"></th></tr></thead><tbody>' + (rows || '<tr><td colspan="6" class="muted">Aucun client.</td></tr>') + '</tbody></table></div>' +
    '<div class="small muted">' + list.length + ' client(s)' + (list.length > 600 ? ' · 600 premiers affichés : affinez la recherche' : '') + ' · ' + tous.length + ' au total · comptes tontine ' + money(ep) + (sansCol ? ' · ' + sansCol + ' au guichet' : '') + '</div>';
}
function adherentsList() {
  let list = DB.adherents.slice().sort((a, b) => a.matricule.localeCompare(b.matricule));
  if (seulementSiens(me())) list = list.filter(a => a.collecteurId === me().id);
  const q = S.q || {}, v = (q.val || '').trim().toLowerCase();
  if (q.cat) list = list.filter(a => a.categorie === q.cat);
  if (q.col) list = list.filter(a => q.col === 'aucun' ? !a.collecteurId : a.collecteurId === q.col);
  if (v) list = list.filter(a => (a.nom + ' ' + a.prenom + ' ' + a.prenom + ' ' + a.nom + ' ' + a.matricule + ' ' + (a.telephone || '') + ' ' + (a.adresse || '') + ' ' + (a.email || '')).toLowerCase().includes(v));
  return list;
}
function adherentForm() {
  const isNew = S.editAdh === 'new';
  const a = isNew ? { civilite: 'M.', nom: '', prenom: '', categorie: DB.settings.categories[0] || '', telephone: '', email: '', adresse: '', dateAdhesion: today(), collecteurId: '', typeCompte: 'compte', profession: '', prevenirNom: '', prevenirTel: '', prevenirLien: '' } : adh(S.editAdh);
  return head(isNew ? 'Nouvel adhérent' : 'Modifier ' + esc(a.prenom + ' ' + a.nom), '', isNew ? 'Fiche du nouveau membre' : 'Fiche de ' + a.matricule) +
    '<form class="card stack" data-form="adh-save" style="max-width:760px">' + photoField(isNew ? '' : a.id, (a.prenom[0] || '') + (a.nom[0] || ''), 'Photo de l’adhérent') +
    '<div class="row">' + field('Civilité', 'fciv', '<select id="fciv" name="civilite">' + ['M.', 'Mme', 'Mlle'].map(c => opt(c, c, a.civilite)).join('') + '</select>') +
    field('Nom', 'fnom', inp('fnom', 'nom', a.nom), 'grow') + field('Prénom', 'fpre', inp('fpre', 'prenom', a.prenom), 'grow') + '</div>' +
    '<div class="row">' + field('Catégorie / groupe', 'fcat', '<select id="fcat" name="categorie">' + DB.settings.categories.map(c => opt(c, c, a.categorie)).join('') + '</select>', 'grow') +
    field('Date d’adhésion', 'fdat', '<input id="fdat" name="dateAdhesion" type="date" value="' + a.dateAdhesion + '">') +
    field('Collecteur', 'fcol', '<select id="fcol" name="collecteurId">' + opt('', 'Aucun (au guichet)', a.collecteurId) + agentsTerrain().map(u => opt(u.id, u.prenom + ' ' + u.nom, a.collecteurId)).join('') + '</select>') + '</div>' +
    '<div class="row">' + field('Profession', 'fpro', inp('fpro', 'profession', a.profession || ''), 'grow') + '</div>' +
    '<div class="row">' + field('Personne à prévenir', 'fpvn', inp('fpvn', 'prevenirNom', a.prevenirNom || '', 'placeholder="Nom et prénom"'), 'grow') + field('Son téléphone', 'fpvt', inp('fpvt', 'prevenirTel', a.prevenirTel || '', 'inputmode="tel"')) + field('Lien', 'fpvl', inp('fpvl', 'prevenirLien', a.prevenirLien || '', 'placeholder="Époux, sœur…"')) + '</div>' +
    '<div class="row">' + field('Téléphone (WhatsApp)', 'ftel', inp('ftel', 'telephone', a.telephone, 'inputmode="tel"'), 'grow') + field('E-mail', 'fem', inp('fem', 'email', a.email, 'type="email"'), 'grow') + field('Adresse', 'fadr', inp('fadr', 'adresse', a.adresse), 'grow') + '</div>' +
    '<div class="card soft stack"><b>Comptes et tontines du client</b><div class="row" style="gap:16px;flex-wrap:wrap"><label class="check"><input type="checkbox" checked disabled> 📒 Compte tontine (carnet journalier)</label>' +
      (isNew ? '<label class="check"><input type="checkbox" name="epargne"> 🏦 Compte épargne</label>' : '<label class="check"><input type="checkbox"' + (epOuvert(a) ? ' checked' : '') + ' disabled> 🏦 Compte épargne' + (epOuvert(a) ? '' : ' <span class="small muted">(à ouvrir depuis sa fiche)</span>') + '</label>') +
      sections().filter(sc => sc.actif !== false).map(sc => '<label class="check"><input type="checkbox" name="sec_' + sc.id + '"' + (inscritSection(a, sc) ? ' checked' : '') + '> 🧺 ' + esc(sc.nom) + '</label>').join('') + '</div>' +
      (isNew ? '<div class="row">' + field('Ouverture du carnet', 'fouv', '<input id="fouv" name="ouverture" type="date" value="' + today() + '">') + field('Mise par jour', 'fmise', inp('fmise', 'mise', ep().miseDefaut, 'inputmode="numeric"')) + field('Frais d’ouverture du compte épargne (si coché)', 'fepf', inp('fepf', 'epFrais', ep().fraisEpargne || 0, 'inputmode="numeric"')) + '</div>' : '') +
      '<div class="small muted">Les comptes et tontines proposés sont ceux que la structure a créés (Paramètres › Tontines et comptes).</div></div>' +
    '<div class="row">' + field('Envoi des reçus et relevés', 'fcanal', '<select id="fcanal" name="canal">' + CANAUX.map(([k, l]) => opt(k, l, a.canal || 'whatsapp')).join('') + '</select>') + '</div>' +
    (isNew ? '<div class="card soft row"><label class="check"><input type="checkbox" name="frais"' + (DB.settings.fraisAdhesion ? ' checked' : '') + '> Frais d’adhésion (carnet)</label>' + field('Montant', 'ffm', inp('ffm', 'fraisMontant', DB.settings.fraisAdhesion, 'inputmode="numeric"')) + field('Encaissés dans', 'ffc', '<select id="ffc" name="fraisCompte">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>') + '</div>' : '') +
    '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('adh-cancel', 'Annuler', 'ghost') + '</div></form>';
}

// ---------- Cotisations ----------
function cotisationsList() {
  let list = DB.cotisations.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (S.f.ladh) list = list.filter(c => c.adherentId === S.f.ladh);
  if (S.f.ldu) list = list.filter(c => c.date >= S.f.ldu);
  if (S.f.lau) list = list.filter(c => c.date <= S.f.lau);
  return list;
}
const cotType = c => (c.tontineId ? 'Tontine tournante' : 'Carnet de ' + nomPage(pageCle(c))) + (c.reprise ? ' (reprise)' : '') + (c.viaEpargne ? ' · avec l’épargne' : '');
function cotisationsView() {
  const t = curTab('cotisations', 'saisie');
  let body = '';
  if (t === 'saisie') {
    const a = S.f.cadh ? adh(S.f.cadh) : null;
    const der = DB.cotisations.slice().sort((x, y) => y.date.localeCompare(x.date) || (y.id > x.id ? 1 : -1)).slice(0, 8);
    body = '<form class="card stack" data-form="cot-save"><h2>Nouvelle cotisation</h2><div class="row" style="align-items:flex-end">' +
      field('Adhérent', 'cadhq', '<input id="cadhq" list="cadhl" data-input="cot-adh" value="' + esc(a ? a.nom + ' ' + a.prenom + ' · ' + a.matricule : '') + '" placeholder="🔍 Taper un nom ou un matricule…" autocomplete="off"><datalist id="cadhl">' + DB.adherents.map(x => '<option value="' + esc(x.nom + ' ' + x.prenom + ' · ' + x.matricule) + '">').join('') + '</datalist><input type="hidden" name="adherentId" value="' + (a ? a.id : '') + '">', 'grow') +
      field('Type', 'ctyp', '<select id="ctyp" name="tontineId">' + opt('', 'Tontine journalière (carnet)', '') + DB.tontines.filter(x => !tontineTerminee(x) && (!a || x.membres.includes(a.id))).map(x => opt(x.id, 'Tontine : ' + x.nom, '')).join('') + '</select>') +
      field('Montant', 'cmt', inp('cmt', 'montant', '', 'inputmode="numeric" placeholder="2 000"')) + field('Date', 'cdat', '<input id="cdat" name="date" type="date" value="' + today() + '">') +
      field('Caisse', 'ccpt', '<select id="ccpt" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>') + field('Mode', 'cmode', '<select id="cmode" name="mode">' + opt('especes', 'Espèces', '') + opt('virement', 'Virement', '') + opt('mobile', 'Mobile money', '') + '</select>') + field('Référence', 'cref', inp('cref', 'reference', '', 'placeholder="N° de transaction"')) + '<button class="btn" type="submit">Encaisser</button></div>' +
      '<div class="small" id="cadhinfo">' + (a ? 'Compte tontine de ' + esc(a.prenom) + ' : <b>' + money(epargneSolde(a.id)) + '</b>' + (DB.settings.envoiAuto && (a.canal || 'whatsapp') !== 'aucun' ? ' · reçu envoyé automatiquement' : '') : '<span class="muted">Choisissez l’adhérent dans la liste qui s’affiche en tapant son nom.</span>') + '</div></form>' +
      '<h2>Dernières cotisations</h2><div class="tablebox"><table><thead><tr><th>Date</th><th>Membre</th><th>Type</th><th>Montant</th><th>Saisi par</th><th class="noprint">Actions</th></tr></thead><tbody>' +
      (der.map(c => { const m = adh(c.adherentId) || {}; return '<tr><td>' + fdate(c.date) + '</td><td><b>' + esc((m.nom || '') + ' ' + (m.prenom || '')) + '</b><div class="small muted">' + esc(m.matricule || '') + '</div></td><td>' + cotType(c) + '</td><td><b>' + money(c.montant) + '</b></td><td>' + esc(userName(c.userId)) + (c.collecteurId ? ' <span class="small muted">(tournée)</span>' : '') + '</td><td class="noprint"><div class="row nowrap">' + btn('cot-recu', '🧾 Reçu', 'small bwa', ' data-id="' + c.id + '"') + (can('cotisations', 'modifier') ? btn('cot-edit', 'Corriger', 'ghost small', ' data-id="' + c.id + '"') : '') + '</div></td></tr>'; }).join('') || '<tr><td colspan="6" class="muted">Aucune cotisation.</td></tr>') + '</tbody></table></div>';
  } else if (t === 'liste') {
    const list = cotisationsList();
    const total = list.reduce((s, c) => s + c.montant, 0);
    body = '<form class="row noprint" data-form="cot-filter">' + field('Adhérent', 'ladh', '<select id="ladh" name="ladh">' + adhOptions(S.f.ladh || '', 'Tous') + '</select>', 'grow') +
      field('Du', 'ldu', '<input id="ldu" name="ldu" type="date" value="' + (S.f.ldu || '') + '">') + field('Au', 'lau', '<input id="lau" name="lau" type="date" value="' + (S.f.lau || '') + '">') +
      '<button class="btn ghost" type="submit">Filtrer</button>' + expBtns('cotisations', 'cotisations') + btn('print', 'Imprimer', 'ghost') + '</form>' +
      '<div class="tablebox"><table><thead><tr><th>Date</th><th>Membre</th><th>Type</th><th>Montant</th><th>Déjà rendu</th><th>Compte</th><th>Saisi par</th><th class="noprint"></th></tr></thead><tbody>' +
      list.slice(0, 300).map(c => '<tr><td>' + fdate(c.date) + '</td><td>' + esc(adhName(c.adherentId)) + '</td><td>' + cotType(c) + '</td><td>' + money(c.montant) + '</td><td>' + money(c.paye) + '</td><td>' + (c.compteId ? esc((compte(c.compteId) || {}).nom) : '<span class="muted">sans caisse</span>') + '</td><td>' + esc(userName(c.userId)) + '</td>' +
        '<td class="noprint"><div class="row nowrap">' + btn('cot-recu', 'Reçu', 'ghost small', ' data-id="' + c.id + '"') + (can('cotisations', 'modifier') ? btn('cot-edit', 'Corriger', 'ghost small', ' data-id="' + c.id + '"') : '') + btnAnnuler('cotisation', c.id, c) + '</div></td></tr>').join('') +
      '</tbody><tfoot><tr><th colspan="3">' + list.length + ' cotisation(s)</th><th>' + money(total) + '</th><th colspan="4"></th></tr></tfoot></table></div>';
  } else {
    const a = S.payAdh ? adh(S.payAdh) : null;
    body = '<form class="row" data-form="pay-pick">' + field('Client', 'padh', '<select id="padh" name="adh" data-change="pay-pick">' + adhOptions(S.payAdh, 'Choisir un client…') + '</select>', 'grow') + '</form>' + (a ? kpis([[money(soldes(a.id).dispo), '✅ disponible sur le compte tontine', 'g'], [money(soldes(a.id).attente), '⏳ en attente du versement du collecteur']]) + retraitsVue(a, soldes(a.id)) : '<div class="card muted">Choisissez le client à qui remettre de l’argent.</div>');
  }
  const auj = DB.cotisations.filter(c => c.date === today());
  return head('Cotisations', '') + tabs('cotisations', [['saisie', '✏️ Saisir'], ['liste', '📋 Liste et corrections'], ['paiement', '💸 Retraits']]) +
    kpis([[money(auj.reduce((x, c) => x + c.montant, 0)), 'encaissé aujourd’hui', 'g'], [String(auj.length), 'cotisations aujourd’hui'], [money(DB.adherents.reduce((x, a) => x + epargneSolde(a.id), 0)), 'sur les comptes tontine'], [money(DB.paiements.filter(p => p.date.slice(0, 7) === today().slice(0, 7)).reduce((x, p) => x + p.net, 0)), 'rendu aux membres ce mois']]) + body;
}

// ---------- Tontines ----------
function tontinesView() {
  if (S.tontineId === 'new') return tontineForm();
  const liste = DB.tontines.slice().sort((a, b) => (tontineTerminee(a) ? 1 : 0) - (tontineTerminee(b) ? 1 : 0));
  if (!S.tontineId || !DB.tontines.some(x => x.id === S.tontineId)) S.tontineId = liste.length ? liste[0].id : null;
  const pills = '<div class="pills noprint">' + liste.map(x => '<button class="' + (x.id === S.tontineId ? 'on' : '') + '" data-act="ton-open" data-id="' + x.id + '">' + esc(x.nom) + (tontineTerminee(x) ? ' ✓' : '') + '</button>').join('') + (can('tontines', 'ajouter') ? '<button data-act="ton-new">+ Nouvelle tontine</button>' : '') + '</div>';
  const t = S.tontineId ? DB.tontines.find(x => x.id === S.tontineId) : null;
  if (!t) return head('Tontines', '') + pills + '<div class="card muted">Aucune tontine pour le moment.' + (can('tontines', 'ajouter') ? ' Cliquez sur « + Nouvelle tontine ».' : '') + '</div>';
  return tontineDetail(t, pills);
}
function tontineForm() {
  return head('Nouvelle tontine', '', 'Nom, part, fréquence et ordre de passage des membres') + '<form class="card stack" data-form="ton-save" style="max-width:760px"><div class="row">' + field('Nom', 'tnom', inp('tnom', 'nom', ''), 'grow') +
    field('Part par membre et par tour', 'tpart', inp('tpart', 'part', '', 'inputmode="numeric" placeholder="25 000"')) + '</div><div class="row">' +
    field('Fréquence', 'tfreq', '<select id="tfreq" name="frequence">' + opt(1, 'Chaque jour', 7) + opt(7, 'Chaque semaine', 7) + opt(14, 'Toutes les 2 semaines', 7) + opt(30, 'Chaque mois', 7) + '</select>') +
    field('Date du premier tour', 'tdeb', '<input id="tdeb" name="debut" type="date" value="' + today() + '">') + '</div>' +
    '<div><label>Membres et ordre de passage (1 = reçoit en premier)</label><div class="tablebox"><table><tbody>' +
    DB.adherents.map(a => '<tr><td><label class="check"><input type="checkbox" name="m_' + a.id + '"> ' + esc(a.nom + ' ' + a.prenom) + '</label></td><td><input name="o_' + a.id + '" inputmode="numeric" placeholder="Ordre" style="height:38px;max-width:90px" aria-label="Ordre de ' + esc(a.prenom) + '"></td></tr>').join('') +
    '</tbody></table></div><div class="small muted">Sans ordre saisi, l’ordre de la liste est utilisé.</div></div>' +
    '<div class="row"><button class="btn" type="submit">Créer la tontine</button>' + btn('ton-back', 'Annuler', 'ghost') + '</div></form>';
}
function tontineDetail(t, pills) {
  const tours = tontineTours(t);
  const next = tours.find(x => !x.remise);
  const curTour = tours.filter(x => x.date <= today()).length || 1;
  const mem = t.membres.map((m, i) => { const c = tontineCotise(t.id, m), r = tontineRecu(t.id, m); return '<tr><td>' + (i + 1) + '</td><td>' + esc(adhName(m)) + '</td><td>' + money(c) + '</td><td>' + money(r) + '</td><td class="' + (c - r < 0 ? 'neg' : '') + '"><strong>' + money(c - r) + '</strong></td></tr>'; }).join('');
  const tl = tours.map(x => '<tr><td>' + x.numero + '</td><td>' + esc(adhName(x.beneficiaireId)) + '</td><td>' + fdate(x.date) + '</td><td>' + money(x.montant) + '</td><td>' +
    (x.remise ? '<span class="badge b-ok">Versé le ' + fdate(x.remise.date) + '</span>' : x.date <= today() ? '<span class="badge b-warn">À verser</span>' : '<span class="badge b-info">À venir</span>') + '</td><td>' +
    (x.enRetard.length ? '<span class="neg small">' + x.enRetard.map(adhName).map(esc).join(', ') + '</span>' : (x.date <= today() ? '<span class="small muted">Tous à jour</span>' : '')) + '</td></tr>').join('');
  const notPaid = t.membres.filter(m => tontineCotise(t.id, m) < curTour * t.part);
  const retardIds = curTour && tours[curTour - 1] ? notPaid : [];
  return head('Tontines', '') + (pills || '') +
    kpis([[money(t.part), 'part par membre et par tour'], [money(t.part * t.membres.length), 'cagnotte par tour (' + t.membres.length + ' membres)'], [tontineTerminee(t) ? 'Terminée' : 'Tour ' + curTour + ' / ' + tours.length, next ? 'prochain : ' + adhName(next.beneficiaireId) + ', le ' + fdate(next.date) : 'tous les tours sont versés'], [String(retardIds.length), 'membre(s) en retard', retardIds.length ? 'r' : '']]) +
    '<div class="row noprint" style="justify-content:flex-end">' + btn('ton-prevenir', '📣 Prévenir les membres', 'bwa', ' data-id="' + t.id + '"') + (retardIds.length ? btn('ton-relancer', '📣 Relancer les retards (' + retardIds.length + ')', 'bblue', ' data-id="' + t.id + '"') : '') + expBtns('tontine', 'tontines') + btn('print', 'Imprimer', 'ghost') + '</div>' +
    '<div class="grid2">' + (can('tontines', 'ajouter') ? '<form class="card stack noprint" data-form="ton-collect" data-id="' + t.id + '"><h2>Encaisser les cotisations du tour ' + curTour + '</h2>' +
    (notPaid.length ? notPaid.map(m => '<label class="check"><input type="checkbox" name="p_' + m + '" checked> ' + esc(adhName(m)) + ' · ' + money(t.part) + '</label>').join('') +
      '<div class="row">' + field('Date', 'tcd', '<input id="tcd" name="date" type="date" value="' + today() + '">') + field('Compte', 'tcc', '<select id="tcc" name="compteId">' + compteOptions('k1') + '</select>', 'grow') + '</div><button class="btn" type="submit">Encaisser</button>' : '<div class="muted">Tous les membres sont à jour pour ce tour.</div>') + '</form>' +
    '<form class="card stack noprint" data-form="ton-remise" data-id="' + t.id + '"><h2>Verser la cagnotte</h2>' +
    (next ? '<div>Tour ' + next.numero + ' · bénéficiaire : <strong>' + esc(adhName(next.beneficiaireId)) + '</strong> · prévu le ' + fdate(next.date) + '</div><div class="row">' +
      field('Montant', 'trm', inp('trm', 'montant', next.montant, 'inputmode="numeric"')) + field('Date', 'trd', '<input id="trd" name="date" type="date" value="' + today() + '">') + field('Compte', 'trc', '<select id="trc" name="compteId">' + compteOptions('k1', c => !c.terrain) + '</select>', 'grow') + '</div>' +
      '<div class="small muted">Disponible en caisse pour cette tontine : ' + money(t.membres.reduce((s, m) => s + tontineCotise(t.id, m) - tontineRecu(t.id, m), 0)) + '</div><button class="btn" type="submit">Verser au bénéficiaire</button>' : '<div class="muted">Tous les tours sont versés.</div>') + '</form>' : '') + '</div>' +
    '<h2>Calendrier des tours</h2><div class="tablebox"><table><thead><tr><th>Tour</th><th>Bénéficiaire</th><th>Date prévue</th><th>Cagnotte</th><th>État</th><th>En retard de cotisation</th></tr></thead><tbody>' + tl + '</tbody></table></div>' +
    '<h2>Soldes des membres</h2><div class="tablebox"><table><thead><tr><th>Ordre</th><th>Membre</th><th>Cotisé</th><th>Reçu</th><th>Solde</th></tr></thead><tbody>' + mem + '</tbody></table></div>';
}

// ---------- Collecte terrain ----------
// Tournée : une case par tontine, bien séparées (couleur et nom) : journalière avec sa mise, les autres à montant libre
function tourneeJournaliere(a, date) { const m = miseDe(a, cycleDe(a, date || today()).n), nb = cartesCycle(a.id, cycleDe(a, date || today()).n).length;
  return '<label class="tcase tj"><span>📒 Tontine journalière · mise ' + money(m) + (nb > 1 ? ' (' + nb + ' cartes)' : '') + '</span><input name="a_' + a.id + '" inputmode="numeric" placeholder="' + esc(String(m)) + '" aria-label="Tontine journalière pour ' + esc(a.prenom) + '"></label>'; }
function tourneeSections(a) { const L = (typeof sections === 'function' ? sections() : []).filter(sc => sc.actif !== false && inscritSection(a, sc)); return L.map(sc => '<label class="tcase ts"><span>🧺 ' + esc(sc.nom) + ' · montant libre</span><input name="s_' + sc.id + '_' + a.id + '" inputmode="numeric" placeholder="0" aria-label="' + esc(sc.nom) + ' pour ' + esc(a.prenom) + '"></label>').join(''); }
// Prêt en cours du client dans la tournée : remboursement + pénalité proposée (modifiable, 0 = annulée)
function tourneePret(a) {
  if (!moduleOn('prets')) return ''; const p = (DB.prets || []).find(x => x.adherentId === a.id && x.statut !== 'solde'); if (!p) return '';
  const E = etatPret(p), pp = penaliteProposee(p, today()), du = E.retard > 0 ? E.retard : (E.prochaine ? resteE(E.prochaine) : 0);
  return '<div class="small muted" style="margin-top:6px">Prêt ' + esc(p.numero) + ' : ' + (E.retard ? '<span class="neg">retard ' + money(E.retard) + '</span>' : 'à jour') + ' · échéance ' + money(du) + (pp ? ' · <b>pénalité due ' + money(pp) + '</b>' : '') + '</div><div class="row nowrap" style="gap:6px"><input name="p_' + a.id + '" inputmode="numeric" placeholder="Prêt" aria-label="Remboursement de prêt">' + (pp ? '<input name="pen_' + a.id + '" inputmode="numeric" placeholder="Pénalité" aria-label="Payé sur la pénalité" title="Pénalité due : ' + money(pp) + '. Le client peut en payer une partie ou rien." style="max-width:110px">' : '') + '</div>';
}
function collecteView() {
  const u = me();
  const isCol = u.modele === 'collecteur' || seulementSiens(u);
  const t = curTab('collecte', isCol ? 'tournee' : 'jour');
  const colId = isCol ? u.id : (S.colId || (collecteurs()[0] || {}).id || '');
  let body = '';
  if (t === 'jour' && !isCol) {
    const lignes = collecteurs().map(c => {
      const r = collecteJour(c.id, today()), e = r.collecte - r.verse, mem = DB.adherents.filter(a => a.collecteurId === c.id).length;
      const vus = new Set(DB.cotisations.filter(x => x.collecteurId === c.id && x.date === today()).map(x => x.adherentId)).size;
      return '<tr><td><div class="row nowrap" style="align-items:center">' + photoTag(c.id, (c.prenom[0] || '') + (c.nom[0] || ''), 'sm') + '<b>' + esc(c.prenom + ' ' + c.nom) + '</b></div></td><td>' + vus + ' / ' + mem + ' vus</td><td><b>' + money(r.collecte) + '</b></td><td>' + money(r.verse) + '</td><td>' + (!r.collecte && !r.verse ? tag('Tournée non faite', 'o') : e ? tag(money(-e), 'r') : tag('0', 'g')) + '</td>' +
        '<td class="noprint"><div class="row nowrap">' + (can('tresorerie', 'ajouter') ? btn('col-verser', 'Enregistrer le versement', 'small', ' data-id="' + c.id + '" data-m="' + Math.max(0, e) + '"') : '') + btn('pers-ecrire', '✉️ Écrire', 'small bblue', ' data-id="' + c.id + '"') + btn('col-voir', 'Tournée', 'ghost small', ' data-id="' + c.id + '"') + '</div></td></tr>';
    }).join('');
    body = '<div class="tablebox"><table><thead><tr><th>Collecteur</th><th>Membres vus</th><th>Collecté</th><th>Versé</th><th>Écart</th><th class="noprint">Actions</th></tr></thead><tbody>' + (lignes || '<tr><td colspan="6" class="muted">Aucun collecteur. Ajoutez-les dans Personnel › Collecteurs.</td></tr>') + '</tbody></table></div>';
  } else if (t === 'historique') {
    body = historiqueVue(colId, isCol);
  } else if (t === 'tournee' || isCol && t === 'jour') {
    const mine = DB.adherents.filter(a => a.collecteurId === colId);
    const date = S.f.tdate || today();
    const terrain = DB.comptes.find(c => c.terrain && c.actif) || DB.comptes[0];
    const deja = aid => DB.cotisations.filter(c => c.adherentId === aid && c.date === date && c.collecteurId === colId).reduce((s, c) => s + c.montant, 0);
    const total = mine.reduce((s, a) => s + deja(a.id), 0);
    body = (isCol ? '' : '<form class="row" data-form="col-pick">' + field('Collecteur', 'colsel', '<select id="colsel" name="col" data-change="col-pick">' + collecteurs().map(c => opt(c.id, c.prenom + ' ' + c.nom, colId)).join('') + '</select>') + '</form>') +
      '<form class="stack" data-form="col-save" data-col="' + colId + '"><div class="row">' + field('Date de la tournée', 'tdate', '<input id="tdate" name="date" type="date" value="' + date + '" data-change="col-date">') +
      '<div class="card soft">Argent encaissé dans : <strong>' + esc(terrain.nom) + '</strong></div><div class="card soft">Déjà collecté ce jour : <strong>' + money(total) + '</strong></div></div>' +
      '<div class="tlist">' + (mine.length ? mine.map(a => '<div class="card trow"><div class="row nowrap" style="align-items:center">' + adhPhoto(a, 'sm') + '<div><strong>' + esc(a.prenom + ' ' + a.nom) + '</strong><div class="small muted">' + esc(a.matricule) + ' · ' + esc(a.telephone) + ' · compte tontine ' + money(epargneSolde(a.id)) + (deja(a.id) ? ' · <span class="okc">déjà ' + money(deja(a.id)) + ' ce jour</span>' : '') + '</div></div></div>' +
        tourneeJournaliere(a, date) + tourneeSections(a) + tourneePret(a) + '</div>').join('') : '<div class="card muted">Aucun membre attribué à ce collecteur. Attribuez-les dans la fiche de l’adhérent.</div>') + '</div>' +
      (mine.length ? '<button class="btn block" type="submit">Enregistrer la tournée</button>' : '') + '</form>';
    if (S.lastTour && S.lastTour.length) body += '<div class="card stack"><h2>Reçus de la tournée</h2>' + S.lastTour.map(id => { const c = DB.cotisations.find(x => x.id === id); if (!c) return ''; const a = adh(c.adherentId); return '<div class="row between"><span>' + esc(a.prenom + ' ' + a.nom) + ' · ' + money(c.montant) + '</span><a class="btn small" target="_blank" rel="noopener" href="' + esc(waLink(a.telephone, recuTexte(recuCot(c)))) + '">Envoyer par WhatsApp</a></div>'; }).join('') + '</div>';
  } else {
    const days = []; for (let i = 0; i < 14; i++) days.push(daysAgo(i));
    const rows = [];
    days.forEach(d => collecteurs().filter(c => !isCol || c.id === u.id).forEach(c => { const r = collecteJour(c.id, d); if (r.collecte || r.verse) rows.push('<tr><td>' + fdate(d) + '</td><td>' + esc(c.prenom + ' ' + c.nom) + '</td><td>' + money(r.collecte) + '</td><td>' + money(r.verse) + '</td><td class="' + (r.collecte - r.verse ? 'neg' : '') + '"><strong>' + money(r.collecte - r.verse) + '</strong></td></tr>'); }));
    body = (can('tresorerie', 'ajouter') ? '<form class="card stack" data-form="col-verse" style="max-width:760px"><h2>Enregistrer un versement au bureau</h2><div class="row">' +
      field('Collecteur', 'vcol', '<select id="vcol" name="col">' + collecteurs().map(c => opt(c.id, c.prenom + ' ' + c.nom, colId)).join('') + '</select>', 'grow') + field('Montant remis', 'vmt', inp('vmt', 'montant', '', 'inputmode="numeric"')) +
      field('Date', 'vdat', '<input id="vdat" name="date" type="date" value="' + today() + '">') + field('Remis dans', 'vcpt', '<select id="vcpt" name="compteId">' + compteOptions(caissePrincipale(), caisseBureau) + '</select>') + '</div><button class="btn" type="submit" style="align-self:flex-start">Enregistrer le versement</button></form>' : '') +
      '<div class="row between"><h2>Contrôle des 14 derniers jours</h2><div class="row noprint">' + expBtns('ecarts', 'collecte') + '</div></div><div class="tablebox"><table><thead><tr><th>Date</th><th>Collecteur</th><th>Collecté</th><th>Versé au bureau</th><th>Écart</th></tr></thead><tbody>' + (rows.join('') || '<tr><td colspan="5" class="muted">Aucune collecte.</td></tr>') + '</tbody></table></div>';
  }
  const tot = collecteurs().filter(c => !isCol || c.id === u.id).map(c => collecteJour(c.id, today()));
  const coll = tot.reduce((x, r) => x + r.collecte, 0), ver = tot.reduce((x, r) => x + r.verse, 0), passes = tot.filter(r => r.collecte).length;
  return head(isCol ? 'Ma tournée' : 'Collecte terrain', '', isCol ? 'Vos membres du jour : saisissez les montants puis enregistrez' : null) +
    tabs('collecte', isCol ? [['tournee', '🛵 Tournée du jour'], ['versements', '📈 Mes versements'], ['historique', '🕘 Mon historique']] : [['jour', '📅 Aujourd’hui'], ['versements', '📈 14 derniers jours'], ['tournee', '🗺 Tournée d’un collecteur'], ['historique', '🕘 Historique des saisies']]) +
    (t !== 'historique' && (isCol || t === 'tournee') ? '<button class="btn block bigscan noprint" data-act="scan">📷 Scanner le carnet d’un client</button>' : '') +
    (isCol || t === 'historique' ? '' : kpis([[money(coll), 'collecté aujourd’hui (terrain)', 'g'], [money(ver), 'versé au bureau'], [money(ver - coll), 'écart à justifier', coll - ver ? 'r' : ''], [passes + ' / ' + tot.length, 'collecteurs passés']])) + body;
}
function recuCot(c) { const a = adh(c.adherentId), so = c.tontineId ? null : soldes(a.id); return { adhId: a.id, numero: c.id.slice(-6).toUpperCase(), date: c.date, titre: c.tontineId ? 'Cotisation tontine tournante' : 'Cotisation · tontine journalière', membre: a.prenom + ' ' + a.nom + ' (' + a.matricule + ')', montant: c.montant, detail: c.tontineId ? '' : 'Carnet de ' + nomPage(pageCle(c)) + ' : ' + casesPage(a, nLigne(a, c)).pleines + ' case(s) sur ' + CASES, solde: so ? so.total : null, bloque: so ? so.bloque : null, dispo: so ? so.dispo : null, tel: a.telephone }; }

// ---------- Trésorerie ----------
function journalOps() {
  let list = DB.ops.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1));
  const mois = S.f.jmois || today().slice(0, 7);
  if (mois !== 'tout') list = list.filter(o => o.date.slice(0, 7) === mois);
  if (S.f.jcpt) list = list.filter(o => o.compteId === S.f.jcpt);
  return list;
}
const jourLong = d => { const x = new Date(d + 'T12:00:00'); return JOURS[x.getDay()][0].toUpperCase() + JOURS[x.getDay()].slice(1) + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()]; };
function collecteEcarts() {
  const u = me(), isCol = u.modele === 'collecteur' || seulementSiens(u), out = [];
  for (let i = 0; i < 14; i++) { const d = daysAgo(i); collecteurs().filter(c => !isCol || c.id === u.id).forEach(c => { const r = collecteJour(c.id, d); if (r.collecte || r.verse) out.push({ d, c, r }); }); }
  return out;
}
function tresorerieView() {
  const t = curTab('tresorerie', 'journal');
  const cards = DB.comptes.map(c => '<div class="card kpi' + (c.actif ? '' : ' off') + '"><span>' + esc(c.nom) + (c.actif ? '' : ' (fermé)') + '</span><strong>' + money(soldeCompte(c.id)) + '</strong>' +
    (can('tresorerie', 'modifier') ? '<div class="row noprint">' + btn('cpt-rename', 'Renommer', 'ghost small', ' data-id="' + c.id + '"') + btn('cpt-toggle', c.actif ? 'Fermer' : 'Rouvrir', 'ghost small', ' data-id="' + c.id + '"') + '</div>' : '') + '</div>').join('');
  let body = '';
  if (t === 'journal') {
    const list = journalOps(), mois = S.f.jmois || today().slice(0, 7);
    const e = list.filter(o => o.sens === 'entree').reduce((s, o) => s + o.montant, 0), so = list.filter(o => o.sens === 'sortie').reduce((s, o) => s + o.montant, 0);
    const canMod = can('tresorerie', 'modifier'), moisL = [...new Set(DB.ops.map(o => o.date.slice(0, 7)).concat([today().slice(0, 7)]))].sort().reverse();
    const parJour = {}; list.forEach(o => (parJour[o.date] = parJour[o.date] || []).push(o));
    const ligne = o => '<tr><td>' + esc(o.libelle) + ((adh(o.tiers) || o.tiers || o.reference) ? '<div class="small muted">' + esc([adh(o.tiers) ? adhName(o.tiers) : o.tiers, o.reference].filter(Boolean).join(' · ')) + '</div>' : '') + '</td><td class="small">' + esc((compte(o.compteId) || {}).nom || '') + (canMod && o.categorie !== 'transfert' ? ' <button class="linkbtn noprint small muted" data-act="op-caisse" data-id="' + o.id + '" title="Changer de caisse">✎</button>' : '') + '</td><td class="small">' + esc(CATS[o.categorie] || o.categorie) + '</td><td class="r nowrap"><b class="' + (o.sens === 'sortie' ? 'neg' : 'okc') + '">' + (o.sens === 'sortie' ? '− ' : '+ ') + money(o.montant) + '</b>' + (!o.origine || o.origine.m === 'transfert' ? ' <span class="noprint">' + btnAnnuler('op', o.id) + '</span>' : '') + '</td></tr>';
    const jours = Object.keys(parJour).sort().reverse().slice(0, 62).map(d => { const L = parJour[d], en = L.filter(o => o.sens === 'entree').reduce((x, o) => x + o.montant, 0), sr = L.filter(o => o.sens === 'sortie').reduce((x, o) => x + o.montant, 0);
      return '<tr class="jourtete"><td colspan="3"><b>' + jourLong(d) + '</b> <span class="small muted">· ' + L.length + ' opération(s)</span></td><td class="r small nowrap"><span class="okc">+ ' + nf(en) + '</span> · <span class="neg">− ' + nf(sr) + '</span></td></tr>' + L.map(ligne).join(''); }).join('');
    body = '<form class="row toolbar noprint" data-form="j-filter"><input type="hidden" name="jcpt" value="' + esc(S.f.jcpt || '') + '">' + (S.f.jcpt ? '<span class="tag">' + esc((compte(S.f.jcpt) || {}).nom || '') + ' <button type="button" class="linkbtn" data-act="caisse-filtre" data-id="' + S.f.jcpt + '">✕</button></span>' : '') +
      '<select name="jmois" data-change="j-mois" aria-label="Mois">' + moisL.map(m => opt(m, MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4), mois)).join('') + opt('tout', 'Tous les mois', mois) + '</select><span class="grow"></span>' +
      '<details class="drop"><summary class="btn ghost">Exporter ▾</summary><div class="dropmenu">' + expBtns('tresorerie', 'tresorerie') + btn('print', 'Imprimer', 'ghost') + '</div></details></form>' +
      '<div class="tablebox"><table class="liste journal"><thead><tr><th>Opération</th><th>Caisse</th><th>Catégorie</th><th class="r">Montant</th></tr></thead><tbody>' + (jours || '<tr><td colspan="4" class="muted">Aucune opération ce mois-ci.</td></tr>') +
      '</tbody><tfoot><tr><th colspan="3">' + list.length + ' opération(s) · entrées ' + money(e) + ' · sorties ' + money(so) + '</th><th class="r">' + money(e - so) + '</th></tr></tfoot></table></div>';
  } else if (t === 'operation') {
    const ty = S.f.opType || 'op';
    body = '<div class="pills noprint">' + [['op', '➕ Dépense ou recette'], ['tr', '🔁 Transfert entre caisses']].map(([k, l]) => '<button class="' + (ty === k ? 'on' : '') + '" data-act="op-type" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
    if (ty === 'tr') body += transfertForm(); else body += '<form class="card stack" data-form="op-save" style="max-width:760px"><div class="row">' + field('Sens', 'osens', '<select id="osens" name="sens">' + opt('entree', 'Encaissement (entrée)', '') + opt('sortie', 'Décaissement (sortie)', '') + '</select>') +
      field('Compte de trésorerie', 'ocpt', '<select id="ocpt" name="compteId">' + compteOptions('k1') + '</select>', 'grow') + field('Date', 'odat', '<input id="odat" name="date" type="date" value="' + today() + '">') + '</div><div class="row">' +
      field('Tiers (adhérent)', 'otadh', '<select id="otadh" name="tiersAdh">' + adhOptions('', 'Autre tiers') + '</select>', 'grow') + field('ou autre tiers', 'otxt', inp('otxt', 'tiersTxt', '', 'placeholder="CEET, fournisseur…"'), 'grow') + '</div><div class="row">' +
      field('Libellé', 'olib', inp('olib', 'libelle', '', 'placeholder="Facture d’électricité"'), 'grow') + field('Référence', 'oref', inp('oref', 'reference', '', 'placeholder="N° de pièce"')) + field('Montant', 'omt', inp('omt', 'montant', '', 'inputmode="numeric"')) + '</div>' +
      '<div class="row">' + field('Type de dépense ou de gain (pour le tableau « Gains et dépenses »)', 'opos', '<input id="opos" name="poste" list="oposl" placeholder="Loyer, transport des collecteurs, impression des carnets…"><datalist id="oposl">' + POSTES.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>', 'grow') + field('Mode', 'omode', '<select id="omode" name="mode">' + opt('especes', 'Espèces', '') + opt('virement', 'Virement', '') + opt('mobile', 'Mobile money', '') + '</select>') + '</div>' +
      '<label class="check"><input type="checkbox" name="apport"> C’est un apport en capital</label><button class="btn" type="submit" style="align-self:flex-start">Enregistrer</button></form>';
  } else if (t === 'transfert') {
    body = transfertForm();

  } else if (t === 'bilan' || t === 'gains') {
    const bt = t === 'gains' ? 'gains' : (S.f.bilType || 'gains');
    body = '<div class="pills noprint">' + [['gains', '📊 Gains et dépenses'], ['mois', '📅 Bilan du mois'], ['financement', '💼 Pour une banque ou un bailleur']].map(([k, l]) => '<button class="' + (bt === k ? 'on' : '') + '" data-act="bil-type" data-v="' + k + '">' + l + '</button>').join('') + '</div>' + (bt === 'mois' ? bilanView() : bt === 'financement' ? financementVue() : gainsView());
  }
  const mois = today().slice(0, 7), M = DB.ops.filter(o => o.categorie !== 'transfert' && o.date.slice(0, 7) === mois);
  const terr = DB.comptes.filter(c => c.terrain).reduce((x, c) => x + soldeCompte(c.id), 0);
  const strip = '<div class="caisses">' + '<div class="caisse tot"><span>Toutes les caisses</span><b>' + money(soldeTotal()) + '</b><small>mois : +' + nf(M.filter(o => o.sens === 'entree').reduce((x, o) => x + o.montant, 0)) + ' / −' + nf(M.filter(o => o.sens === 'sortie').reduce((x, o) => x + o.montant, 0)) + '</small></div>' +
    DB.comptes.filter(c => c.actif).map(c => '<button class="caisse' + (S.f.jcpt === c.id ? ' on' : '') + '" data-act="caisse-filtre" data-id="' + c.id + '"><span>' + esc(c.nom) + '</span><b>' + money(soldeCompte(c.id)) + '</b>' + (c.terrain ? '<small>chez les collecteurs · à verser</small>' : c.banque ? '<small>banque (structure)</small>' : '') + '</button>').join('') + '</div>';
  return head('Caisses', '') + strip +
    tabs('tresorerie', [['journal', '📒 Journal']].concat(can('tresorerie', 'ajouter') ? [['operation', '➕ Nouvelle opération']] : [], [['bilan', '📊 Bilans']])) + body;
}
function caissesParamsVue() {
  const M = can('tresorerie', 'modifier');
  return '<div class="card stack" style="max-width:760px"><h2 style="margin:0">Caisses et banques</h2>' + DB.comptes.map(c => '<div class="li"><span><b>' + esc(c.nom) + '</b>' + (c.terrain ? ' ' + tag('chez les collecteurs') : c.banque ? ' ' + tag('banque') : ' ' + tag('caisse du bureau', 'g')) + (c.actif ? '' : ' ' + tag('fermée', 'o')) + '<div class="small muted">solde ' + money(soldeCompte(c.id)) + '</div></span>' + (M ? '<span class="row nowrap">' + btn('cpt-rename', 'Renommer', 'ghost small', ' data-id="' + c.id + '"') + (!c.terrain ? btn('cpt-banque', c.banque ? 'C’est une caisse' : 'C’est une banque', 'ghost small', ' data-id="' + c.id + '"') : '') + btn('cpt-toggle', c.actif ? 'Fermer' : 'Rouvrir', 'ghost small', ' data-id="' + c.id + '"') + '</span>' : '') + '</div>').join('') +
    '<div class="small muted">L’argent des clients entre et sort par les caisses du bureau. L’argent remis aux collecteurs reste « chez les collecteurs » jusqu’à ce qu’ils le versent au bureau. La banque sert à la structure : dépôts et retraits entre la caisse principale et la banque (Caisses › Nouvelle opération › Transfert).</div></div>' +
    (can('tresorerie', 'ajouter') ? '<form class="card stack" data-form="cpt-add" style="max-width:520px"><h2>Ajouter un compte de trésorerie</h2>' + field('Nom', 'cnom', inp('cnom', 'nom', '', 'placeholder="Banque B, Caisse agence 2…"')) + '<label class="check"><input type="radio" name="genre" value="caisse" checked> Caisse du bureau</label><label class="check"><input type="radio" name="genre" value="banque"> Banque</label><label class="check"><input type="radio" name="genre" value="terrain"> Argent chez les collecteurs</label><button class="btn" type="submit" style="align-self:flex-start">Ajouter</button></form>' : '');
}
function transfertForm() {
  return '<form class="card stack" data-form="tr-save" style="max-width:760px"><div class="row">' + field('Depuis', 'tsrc', '<select id="tsrc" name="src">' + compteOptions('k2') + '</select>', 'grow') + field('Vers', 'tdst', '<select id="tdst" name="dst">' + compteOptions('k1') + '</select>', 'grow') + '</div><div class="row">' +
      field('Montant sorti', 'tmt', inp('tmt', 'montant', '', 'inputmode="numeric"')) + field('Frais bancaires', 'tfr', inp('tfr', 'frais', '', 'inputmode="numeric" placeholder="0"')) + field('Date', 'tdt', '<input id="tdt" name="date" type="date" value="' + today() + '">') + field('Référence', 'tref', inp('tref', 'reference', '', 'placeholder="Bordereau de dépôt"'), 'grow') + '</div>' +
      '<div class="small muted">Exemple : 1 000 000 F sortis de la caisse, 1 000 F de frais de dépôt : la banque reçoit 999 000 F et les 1 000 F vont dans les dépenses (frais bancaires).</div><button class="btn" type="submit" style="align-self:flex-start">Transférer</button></form>';
}

// ---------- Paramétrage ----------
const MODS_CHOIX = [
  ['toujours', [['adherents', '👥', 'Adhérents', 'Fiches, photos, catégories'], ['personnel', '🪪', 'Personnel et accès', 'Équipe, droits, mots de passe'], ['journal', '🧾', 'Journal d’audit', 'Traçabilité de chaque action']]],
  ['activer', [['cotisations', '💰', 'Cotisations et comptes', 'Carnets, comptes épargne, retraits'], ['tontines', '🔄', 'Tontines tournantes', 'Tours, cagnottes, retards'], ['collecte', '🛵', 'Collecte terrain', 'Tournées et versements des collecteurs'], ['prets', '🤝', 'Prêts', 'Produits, échéanciers, retards, garanties'], ['paie', '💵', 'Paie du personnel', 'Parts des collecteurs, salaires, avances'], ['tresorerie', '🏦', 'Caisses', 'Caisses, banque, transferts, bilans']]],
  ['v2', [['mobile', '📱', 'Mobile Money automatique', 'Versements enregistrés tout seuls (service de paiement)'], ['sms', '✉️', 'Rappels SMS', 'Pour les membres sans WhatsApp']]]
];
function paramsView() {
  const s = DB.settings, t = curTab('parametres', 'structure'), M = can('parametres', 'modifier');
  const tb = tabs('parametres', [['structure', '🏢 Structure']].concat(M ? [['modules', '🧩 Modules'], ['epargne', '🔒 Épargne et carnets'], ['prets', '🤝 Produits de prêt'], ['remuneration', '💵 Rémunération'], ['messages', '💬 Messages et WhatsApp']] : [], can('import', 'modifier') ? [['import', '📥 Importer']] : [], [['serveur', '☁️ Serveur'], ['sauvegarde', '💾 Sauvegarde']], M ? [['apparence', '🎨 Apparence']] : []));
  const GR = [['structure', '🏢 Structure', [['structure', 'Identité'], ['apparence', 'Logo et couleurs'], ['caisses', 'Caisses et banques'], ['modules', 'Modules']]], ['epargne', '🧺 Tontines et comptes', [['epargne', '']]], ['prets', '🤝 Prêts', [['prets', '']]], ['remuneration', '💵 Équipe et paie', [['remuneration', '']]], ['messages', '💬 Messages', [['messages', '']]], ['donnees', '💾 Données', [['import', 'Importer'], ['sauvegarde', 'Sauvegarde'], ['serveur', 'Serveur']]]]
    .map(([k, l, sub]) => [k, l, sub.filter(([x]) => M || ['structure', 'serveur', 'sauvegarde'].includes(x) || (x === 'import' && can('import', 'modifier')))]).filter(g => g[2].length);
  const g = GR.find(x => x[2].some(([y]) => y === t)) || GR[0];
  const nav = '<div class="pnav noprint">' + GR.map(([k, l, sub]) => '<button class="' + (g[0] === k ? 'on' : '') + '" data-act="tab" data-page="parametres" data-tab="' + sub[0][0] + '">' + l + '</button>').join('') + '</div>';
  const sousOng = g[2].length > 1 ? '<div class="pills noprint">' + g[2].map(([k, l]) => '<button class="' + (t === k ? 'on' : '') + '" data-act="tab" data-page="parametres" data-tab="' + k + '">' + l + '</button>').join('') + '</div>' : '';
  const H = head('Paramètres', '') + '<div class="playout2">' + nav + '<div class="stack pcont">' + sousOng;
  const F = '</div></div>';
  if (t === 'messages' && M) return H + messagesView() + F;
  if (t === 'caisses') return H + caissesParamsVue() + F;
  if (t === 'epargne' && M) return H + epargneParamsVue() + F;
  if (t === 'prets' && M) return H + produitsParamsVue() + F;
  if (t === 'remuneration' && M) return H + remunerationVue() + F;
  if (t === 'serveur') return H + serveurView() + F;
  if (t === 'import' && can('import', 'modifier')) return H + importView() + F;
  if (t === 'sauvegarde') return H + '<div class="card stack" style="max-width:900px"><h2>Sauvegarde des données</h2><div>Les données sont enregistrées sur cet appareil. Faites une sauvegarde régulièrement (photos comprises).</div><div class="row">' + btn('backup', 'Télécharger une sauvegarde', 'ghost') +
    '<label class="btn ghost filebtn">Restaurer une sauvegarde<input type="file" accept="application/json,.json" data-change="restore" hidden></label>' + (LIC.etat() === 'demo' ? btn('reset', 'Remettre les données de démonstration', 'danger') : '') + '</div>' + (LIC.etat() === 'actif' ? '<div class="small muted">Restaurer une sauvegarde remplace aussi les données sur le serveur et sur tous les appareils de la structure.</div>' : '') + '</div>' + F;
  if (t === 'modules' && M) {
    const col = (titre, sous, list, mode) => '<div class="card"><h2>' + titre + '</h2><div class="small muted" style="margin-bottom:8px">' + sous + '</div>' + list.map(([k, ic, n, d]) => '<div class="modrow' + (mode === 'v2' ? ' off' : '') + '"><span class="mic">' + ic + '</span><div style="flex:1"><b>' + n + '</b><div class="small muted">' + d + '</div></div>' +
      (mode === 'toujours' ? tag('Toujours là', 'g') : mode === 'v2' ? tag('Version 2', 'o') : '<label class="switch"><input type="checkbox" data-change="mod-toggle" data-k="' + k + '"' + (s.modules[k] !== false ? ' checked' : '') + '><i></i></label>') + '</div>').join('') + '</div>';
    return H + '<div class="grid3">' + col('Toujours présents', 'La base de toute structure', MODS_CHOIX[0][1], 'toujours') + col('À activer selon votre activité', 'Un tontinier seul n’active que Cotisations, Tontines et Trésorerie', MODS_CHOIX[1][1], 'activer') + col('Bientôt', 'Prévus pour la version 2', MODS_CHOIX[2][1], 'v2') + '</div>' +
      '<div class="small muted">Un module désactivé disparaît du menu pour tout le monde ; ses données sont gardées.</div>' + F;
  }
  if (t === 'apparence' && M) {
    const COUL = ['#1F6F50', '#1B4F8A', '#7A3E9D', '#A33A0F', '#B7791F', '#16211C', '#0E7C86', '#C2185B'];
    return H + '<div class="card stack" style="max-width:900px"><h2>Couleur de la structure</h2><div class="small muted">Utilisée dans le menu, les boutons, les reçus et les PDF.</div><div class="row">' +
      COUL.map(c => '<button class="swatch' + (s.couleur.toLowerCase() === c.toLowerCase() ? ' on' : '') + '" data-act="couleur" data-c="' + c + '" style="background:' + c + '" aria-label="Couleur ' + c + '"></button>').join('') +
      '<label class="row nowrap small" style="align-items:center;gap:6px">Autre : <input type="color" value="' + esc(s.couleur) + '" data-change="couleur" style="width:48px;height:36px;padding:2px"></label></div></div>' +
      '<div class="card row" style="max-width:900px;align-items:center">' + logoTag() + '<div class="stack" style="gap:6px"><strong>Logo de la structure</strong><div class="small muted">Affiché dans le menu, sur les reçus, les impressions et les PDF. Sans logo, le sigle est utilisé.</div>' +
      '<div class="row"><label class="btn ghost small filebtn">' + (PHOTOS.logo ? 'Changer le logo' : 'Ajouter un logo') + '<input type="file" accept="image/*" data-change="logo-pick" hidden></label>' + (PHOTOS.logo ? btn('logo-clear', 'Retirer', 'ghost small') : '') + '</div></div></div>' + F;
  }
  return H + structureVue() + F;
}
function structureVue() {
  const s = DB.settings, M = can('parametres', 'modifier');
  return '<div class="card row" style="max-width:900px;align-items:center">' + logoTag() + '<div class="stack" style="gap:6px"><strong>' + esc(s.nom) + '</strong><div class="small muted">' + esc(s.contacts || '') + '</div>' + (M ? '<div class="small muted">Logo et couleur : onglet Apparence.</div>' : '') + '</div></div>' +
    '<form class="card stack" data-form="params" style="max-width:900px"><h2>Structure (marque blanche)</h2><div class="row">' +
    field('Raison sociale', 'pnom', inp('pnom', 'nom', s.nom), 'grow') + field('Sigle (logo)', 'psig', inp('psig', 'sigle', s.sigle, 'maxlength="5"')) + '</div>' +
    field('Contacts (affichés sur les documents)', 'pcon', inp('pcon', 'contacts', s.contacts)) + '<div class="row">' + field('Devise', 'pdev', inp('pdev', 'devise', s.devise)) + field('Frais d’adhésion par défaut', 'pfr', inp('pfr', 'fraisAdhesion', s.fraisAdhesion, 'inputmode="numeric"')) + '</div>' +
    field('Catégories / groupes d’adhérents (séparés par des virgules)', 'pcat', inp('pcat', 'categories', s.categories.join(', '))) +
    (M ? '<button class="btn" type="submit" style="align-self:flex-start">Enregistrer</button>' : '') + '</form>';
}

// ---------- Journal d'audit ----------
function journalView() {
  return head('Journal d’audit', expBtns('journal', 'journal') + btn('print', 'Imprimer', 'ghost')) + '<div class="tablebox"><table><thead><tr><th>Date et heure</th><th>Utilisateur</th><th>Action</th></tr></thead><tbody>' +
    DB.journal.slice(0, 500).map(j => '<tr><td>' + new Date(j.at).toLocaleString('fr-FR') + '</td><td>' + esc(j.user) + '</td><td>' + esc(j.action) + '</td></tr>').join('') + '</tbody></table></div>';
}

// ---------- Fenêtres ----------
function modalView() {
  const m = S.modal; let inner = '';
  if (m.type === 'recu') {
    const r = m.recu;
    inner = '<div class="recu"><div class="row between"><div><strong>' + esc(DB.settings.nom) + '</strong><div class="small muted">' + esc(DB.settings.contacts) + '</div></div>' + logoTag() + '</div>' +
      '<h2>Reçu n° ' + esc(r.numero) + '</h2><div class="kv"><span>Date</span><span>' + fdate(r.date) + '</span><span>Objet</span><span>' + esc(r.titre) + '</span><span>Membre</span><span>' + esc(r.membre) + '</span><span>Montant</span><strong>' + money(r.montant) + '</strong>' +
      (r.detail ? '<span>Détail</span><span>' + esc(r.detail) + '</span>' : '') + (r.solde != null ? '<span>Solde après opération</span><span>' + money(r.solde) + '</span>' : '') + '</div><div class="small muted">Édité par ' + esc((me() || {}).prenom || '') + ' le ' + fdate(today()) + '</div></div>' +
      '<div class="row noprint">' + btn('print', 'Imprimer') + btn('recu-pdf', 'Télécharger le PDF', 'ghost') + (r.tel ? (MSG.waPret() ? btn('recu-wa', 'Envoyer par WhatsApp (avec PDF)', 'ghost') : '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(waLink(r.tel, recuTexte(r))) + '">Envoyer par WhatsApp</a>') : '') + (r.adhId && adh(r.adhId) && adh(r.adhId).email && MSG.emailPossible() ? btn('recu-mail', 'Envoyer par e-mail', 'ghost') : '') + btn('modal-close', 'Fermer', 'ghost') + '</div>';
  } else if (m.type === 'fiche') {
    const a = adh(m.id);
    const cot = epargneLignes(a.id).slice(-10).reverse();
    const pays = DB.paiements.filter(p => p.adherentId === a.id);
    const tons = DB.tontines.filter(t => t.membres.includes(a.id));
    const totalCot = DB.cotisations.filter(c => c.adherentId === a.id && !c.tontineId).reduce((s, c) => s + c.montant, 0);
    const totalRendu = pays.reduce((s, p) => s + p.total, 0);
    inner = '<div class="row between"><div><h2>' + esc(a.civilite + ' ' + a.prenom + ' ' + a.nom) + '</h2><div class="muted small">' + esc(a.matricule) + ' · ' + esc(a.categorie) + ' · ' + esc(a.telephone) + ' · ' + esc(a.adresse) + '</div></div>' + adhPhoto(a, 'big') + '</div>' +
      '<div class="kpis"><div class="card kpi"><span>Total cotisé (épargne)</span><strong>' + money(totalCot) + '</strong></div><div class="card kpi"><span>Total rendu</span><strong>' + money(totalRendu) + '</strong></div><div class="card kpi"><span>Solde</span><strong>' + money(epargneSolde(a.id)) + '</strong></div></div>' +
      (tons.length ? '<h3>Tontines</h3>' + tons.map(t => '<div class="li"><span>' + esc(t.nom) + '</span><span>cotisé ' + money(tontineCotise(t.id, a.id)) + ' · reçu ' + money(tontineRecu(t.id, a.id)) + ' · solde <strong>' + money(tontineCotise(t.id, a.id) - tontineRecu(t.id, a.id)) + '</strong></span></div>').join('') : '') +
      '<h3>Dernières cotisations</h3>' + (cot.map(c => '<div class="li"><span>' + fdate(c.date) + '</span><span>' + money(c.montant) + (c.paye ? ' (rendu ' + money(c.paye) + ')' : '') + '</span></div>').join('') || '<div class="muted">Aucune.</div>') +
      '<div class="row noprint">' + btn('print', 'Imprimer la fiche') + btn('exp', 'Relevé PDF', 'ghost', ' data-k="releve" data-f="pdf" data-id="' + a.id + '"') + btn('exp', 'Relevé Excel', 'ghost', ' data-k="releve" data-f="xlsx" data-id="' + a.id + '"') + ((MSG.waPret() && a.telephone) || (MSG.emailPossible() && a.email) ? btn('releve-send', 'Envoyer le relevé (PDF)', 'ghost', ' data-id="' + a.id + '"') : '') + (a.telephone && !MSG.waPret() ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(waLink(a.telephone, DB.settings.nom + '\nRelevé de ' + a.prenom + ' ' + a.nom + ' au ' + fdate(today()) + '\nTotal cotisé : ' + money(totalCot) + '\nTotal rendu : ' + money(totalRendu) + '\nSolde : ' + money(epargneSolde(a.id)))) + '">Envoyer le relevé par WhatsApp</a>' : '') + btn('modal-close', 'Fermer', 'ghost') + '</div>';
  } else if (m.type === 'cot-edit') {
    const c = DB.cotisations.find(x => x.id === m.id);
    inner = '<form class="stack" data-form="cot-edit" data-id="' + c.id + '"><h2>Corriger la cotisation de ' + esc(adhName(c.adherentId)) + '</h2>' +
      field('Client', 'ecl', '<input id="ecl" name="client" list="ecl-l" value="' + esc(adhName(c.adherentId) + ' (' + (adh(c.adherentId) || {}).matricule + ')') + '"><datalist id="ecl-l">' + DB.adherents.map(x => '<option value="' + esc(x.nom + ' ' + x.prenom + ' (' + x.matricule + ')') + '">').join('') + '</datalist>') +
      field('Montant', 'emt', inp('emt', 'montant', c.montant, 'inputmode="numeric"')) + field('Date', 'edt', '<input id="edt" name="date" type="date" value="' + c.date + '">') + (c.compteId ? field('Compte', 'ecp', '<select id="ecp" name="compteId">' + compteOptions(c.compteId) + '</select>') : '<div class="small muted">Cotisation reprise à l’import, sans mouvement de caisse.</div>') +
      '<div class="small muted">Le solde du membre et la trésorerie se recalculent automatiquement.</div><div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  } else if (m.type === 'rename') {
    const c = compte(m.id);
    inner = '<form class="stack" data-form="cpt-rename" data-id="' + c.id + '"><h2>Renommer le compte</h2>' + field('Nom', 'rnom', inp('rnom', 'nom', c.nom)) + '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  else if (['adh-plus', 'adh-ecrire', 'col-verser'].includes(m.type)) inner = pagesModal(m);
  else if (['p-encaisser', 'p-anticipe', 'p-reech', 'p-garantie', 'p-penreduire'].includes(m.type)) inner = pretModal(m);
  else if (['avance', 'paie-pers'].includes(m.type)) inner = paieModal(m);
  else if (['car-mise', 'carte-new', 'ep-ouvrir', 'car-virer', 'car-demande', 'dem-voir', 'car-print', 'scan-res'].includes(m.type)) inner = carnetModal(m);
  else if (['acces', 'pers-plus', 'pers-fiche', 'pers-membres', 'pers-envoi', 'pers-ecrire', 'cat'].includes(m.type)) inner = persModal(m);
  else if (m.type === 'op-caisse') { const o = DB.ops.find(x => x.id === m.id); inner = '<form class="stack" data-form="op-caisse"><h2>Changer de caisse</h2><div class="muted">' + fdate(o.date) + ' · ' + esc(o.libelle) + ' · ' + money(o.montant) + '</div>' + field('Caisse', 'ocx', '<select id="ocx" name="compteId">' + DB.comptes.map(c => opt(c.id, c.nom, o.compteId)).join('') + '</select>') + '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>'; }
  else if (m.type === 'imp-prets') inner = impPretsCartes() + '<div class="row" style="justify-content:flex-end">' + btn('imp-prets-tard', 'Plus tard (ne pas reprendre ces prêts)', 'ghost') + btn('modal-close', 'Valider') + '</div>';
  else if (m.type === 'guide') inner = '<div class="row between"><h2 style="margin:0">📘 Guide d’utilisation</h2>' + btn('modal-close', 'Fermer', 'ghost small') + '</div><iframe class="guideframe" src="guide.html' + (m.s ? '#' + esc(m.s) : '') + '" title="Guide d’utilisation"></iframe>';
  else if (m.type.startsWith('corr-')) inner = corrModal(m);
  else if (m.type === 'confirm') inner = '<h2>Confirmation</h2><div>' + esc(m.text) + '</div><div class="row">' + btn('confirm-yes', 'Confirmer') + btn('modal-close', 'Annuler', 'ghost') + '</div>';
  return '<div class="overlay"><div class="modal card stack' + (m.type === 'acces' ? ' wide' : m.type === 'guide' ? ' guide' : '') + '" role="dialog" aria-modal="true">' + inner + '</div></div>';
}

// ---------- Bilan du mois (Trésorerie) ----------
function bilanData(mois) {
  const du = mois + '-01', au = mois + '-31', avant = o => o.date < du, dans = o => o.date >= du && o.date <= au;
  const lignes = Object.keys(CATS).filter(k => k !== 'transfert').map(k => [k, DB.ops.filter(o => dans(o) && o.categorie === k && o.sens === 'entree').reduce((x, o) => x + o.montant, 0), DB.ops.filter(o => dans(o) && o.categorie === k && o.sens === 'sortie').reduce((x, o) => x + o.montant, 0)]).filter(l => l[1] || l[2]);
  const comptes = DB.comptes.map(c => { const s0 = DB.ops.filter(o => o.compteId === c.id && avant(o)).reduce((x, o) => x + (o.sens === 'entree' ? o.montant : -o.montant), 0); const mv = DB.ops.filter(o => o.compteId === c.id && dans(o)).reduce((x, o) => x + (o.sens === 'entree' ? o.montant : -o.montant), 0); return [c.nom, s0, mv, s0 + mv]; });
  return { du, au, lignes, comptes };
}
function bilanView() {
  const mois = S.f.bmois || today().slice(0, 7), B = bilanData(mois);
  const te = B.lignes.reduce((x, l) => x + l[1], 0), ts = B.lignes.reduce((x, l) => x + l[2], 0);
  return '<form class="row noprint" data-form="bilan-mois" style="align-items:flex-end">' + field('Mois', 'bmois', '<input id="bmois" name="mois" type="month" value="' + mois + '" data-change="bilan-mois">') + expBtns('bilan', 'tresorerie') + btn('print', 'Imprimer', 'ghost') + '</form>' +
    '<div class="grid2"><div class="card"><h2>Entrées et sorties</h2><table><thead><tr><th>Poste</th><th>Entrées</th><th>Sorties</th></tr></thead><tbody>' + (B.lignes.map(l => '<tr><td>' + CATS[l[0]] + '</td><td>' + (l[1] ? money(l[1]) : '') + '</td><td class="neg">' + (l[2] ? money(l[2]) : '') + '</td></tr>').join('') || '<tr><td colspan="3" class="muted">Aucun mouvement ce mois.</td></tr>') + '</tbody><tfoot><tr><th>Total · résultat ' + money(te - ts) + '</th><th>' + money(te) + '</th><th>' + money(ts) + '</th></tr></tfoot></table></div>' +
    '<div class="card"><h2>Comptes</h2><table><thead><tr><th>Compte</th><th>Début du mois</th><th>Mouvement</th><th>Fin du mois</th></tr></thead><tbody>' + B.comptes.map(c => '<tr><td>' + esc(c[0]) + '</td><td>' + money(c[1]) + '</td><td class="' + (c[2] < 0 ? 'neg' : '') + '">' + money(c[2]) + '</td><td><b>' + money(c[3]) + '</b></td></tr>').join('') + '</tbody></table><div class="small muted">Les transferts entre comptes changent le solde de chaque compte, mais pas le résultat.</div></div></div>';
}

// ---------- Rapports ----------
function rapportsView() {
  const R = [
    ['📊', 'Tableau de bord', 'Chiffres clés, entrées et sorties de la période choisie sur le tableau de bord', 'tableau', 'tableau'],
    ['👥', 'Liste des adhérents', 'Matricule, contacts, catégorie, collecteur, épargne de chacun', 'adherents', 'adherents'],
    ['💰', 'Cotisations', 'Toutes les cotisations (filtres de la page Cotisations › Liste)', 'cotisations', 'cotisations'],
    ['🏦', 'Journal de trésorerie', 'Toutes les opérations de caisse et de banque', 'tresorerie', 'tresorerie'],
    ['📅', 'Bilan du mois', 'Entrées et sorties par poste, soldes des comptes au début et à la fin du mois', 'bilan', 'tresorerie'],
    ['🛵', 'Collecte : collecté et versé', 'Les 14 derniers jours, par collecteur, avec les écarts', 'ecarts', 'collecte'],
    ['🧾', 'Journal d’audit', 'Qui a fait quoi et quand', 'journal', 'journal']
  ].filter(r => can(r[4], 'editer') && (r[4] !== 'collecte' || moduleOn('collecte')));
  const finOk = estDirecteur() || can('tresorerie', 'voir');
  if (finOk && curTab('rapports', 'liste') === 'financement') return head('Rapports', '') + tabs('rapports', [['liste', '📑 Rapports'], ['financement', '💼 Financement']]) + financementVue();
  return head('Rapports', '') + (finOk ? tabs('rapports', [['liste', '📑 Rapports'], ['financement', '💼 Financement']]) : '') + '<div class="rgrid">' + R.map(([ic, t, d, k, m]) => '<div class="card rcard"><div class="ric">' + ic + '</div><div style="flex:1"><b>' + t + '</b><div class="small muted">' + d + '</div></div><div class="row nowrap">' + btn('exp', 'Excel', 'ghost small', ' data-k="' + k + '" data-f="xlsx"') + btn('exp', 'PDF', 'small', ' data-k="' + k + '" data-f="pdf"') + '</div></div>').join('') + '</div>' +
    '<div class="small muted">Le relevé d’un adhérent se trouve sur sa ligne dans Adhérents (bouton « Relevé »), et le reçu d’une opération dans Cotisations.</div>';
}

// ---------- Paramètres › Tontines et comptes ----------
function epargneParamsVue() {
  const e = ep(), R = (k, v, t, d) => '<label class="opt' + (e[k] === v ? ' on' : '') + '"><input type="radio" name="ep_' + k + '" value="' + v + '" data-change="ep-param" data-k="' + k + '"' + (e[k] === v ? ' checked' : '') + '><span><b>' + t + '</b>' + (d ? '<div class="small muted">' + d + '</div>' : '') + '</span></label>';
  const N = (k, l, suf, w) => field(l, 'ep' + k, '<div class="row nowrap" style="gap:6px;align-items:center"><input id="ep' + k + '" value="' + esc(e[k]) + '" data-change="ep-param" data-k="' + k + '" inputmode="decimal"' + (w ? ' style="max-width:' + w + '"' : '') + '>' + (suf ? '<span class="small muted">' + suf + '</span>' : '') + '</div>');
  const ex = (+e.miseDefaut || 500), part = e.commission === 'aucune' ? 0 : e.commission === 'pct' ? Math.round(ex * CASES * (+e.pct || 0) / 100) : ex * Math.max(1, +e.nbMises || 1);
  return '<div class="grid2"><div class="card stack"><h2 style="margin:0">📒 Tontine journalière <span class="tag g">toujours active</span></h2>' +
    '<div class="small muted">Le carnet a <b>une page par mois, toujours 31 cases</b>, même en février. Chaque case garde la date du versement. Les cases vides restent vides et peuvent être complétées plus tard.</div>' +
    '<div class="row">' + N('miseDefaut', 'Mise par défaut d’un nouveau carnet', 'par jour', '120px') + '</div>' +
    '<b>Part de la structure sur chaque page</b>' +
    R('commission', 'mise', 'Des mises par page', 'Le classique : 1 mise sur les 31 cases. Le client garde les 30 autres.') + (e.commission === 'mise' ? N('nbMises', 'Nombre de mises gardées par page', 'mise(s)', '80px') : '') +
    R('commission', 'pct', 'Un pourcentage de ce qui est versé', '') + (e.commission === 'pct' ? N('pct', 'Pourcentage', '%', '80px') : '') + R('commission', 'aucune', 'Rien', '') +
    '<div class="small">Exemple : mise de ' + money(ex) + ', page pleine (31 cases = ' + money(ex * CASES) + ') : la structure garde <b>' + money(part) + '</b>, le client <b>' + money(ex * CASES - part) + '</b>.</div>' +
    '<div class="small muted">Cette part n’apparaît jamais sur les reçus, relevés ou messages du client.</div></div>' +
    '<div class="stack"><div class="card stack"><h2 style="margin:0">🏦 Compte épargne</h2><div class="small muted">Ouvert à l’adhésion ou plus tard depuis la fiche du client. Dépôts et retraits libres ; le client peut y virer l’argent de son carnet et payer ses cotisations avec.</div><div class="row">' + N('fraisEpargne', 'Frais d’ouverture', '', '120px') + '</div></div>' +
    '<div class="card stack"><h2 style="margin:0">🤝 Prêt sur tontine</h2><div class="small muted">Pour un client sans compte épargne : le prêt se calcule sur sa mise (31 cases moins la part de la structure). ×2 : il reçoit 2 fois ce montant et rembourse avec la page du mois suivant. ×3 : 3 fois, remboursé avec les 2 pages suivantes.</div><div class="row">' + N('multiples', 'Multiples proposés (séparés par des virgules)', 'ex. 2,3', '120px') + '</div></div>' +
    '<div class="card stack"><h2 style="margin:0">🧾 Carnets papier</h2><div class="row">' + N('fraisDuplicata', 'Frais d’un duplicata', '', '120px') + field('Texte du filigrane', 'epfil', '<input id="epfil" value="' + esc(e.filigrane) + '" data-change="ep-param" data-k="filigrane" placeholder="' + esc(DB.settings.sigle || '') + '">', 'grow') + '</div><div class="small muted">Le filigrane est imprimé dans le fond des pages du carnet. Vide : le sigle de la structure.</div></div></div></div>' + sectionsParamsVue();
}
