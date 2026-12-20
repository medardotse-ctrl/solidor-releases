// ===== Personnel (équipe par catégorie) et Accès et droits — même organisation qu'AcademiaGO =====
const PAYS_TEL = [['228', 'Togo (+228)'], ['229', 'Bénin (+229)'], ['233', 'Ghana (+233)'], ['226', 'Burkina Faso (+226)'], ['225', 'Côte d’Ivoire (+225)'], ['221', 'Sénégal (+221)'], ['227', 'Niger (+227)'], ['223', 'Mali (+223)'], ['234', 'Nigeria (+234)'], ['33', 'France (+33)']];
const initiales = u => ((u.prenom || '')[0] || '') + ((u.nom || '')[0] || '');
const persNom = u => (u.nom || '') + ' ' + (u.prenom || '');
const telAffiche = t => { t = String(t || ''); const p = PAYS_TEL.find(([c]) => t.startsWith(c) && t.length > c.length + 6); return p ? '+' + p[0] + ' ' + t.slice(p[0].length).replace(/(\d{2})(?=\d)/g, '$1 ') : t; };
function provisoire() { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 8; i++) s += a[Math.floor(Math.random() * a.length)]; return s.slice(0, 4) + '-' + s.slice(4); }
function loginLibre(prenom, nom) {
  const n = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let base = n(prenom) || n(nom) || 'agent', l = base, i = 2;
  if (DB.users.some(u => u.login === l)) l = base + '.' + n(nom).slice(0, 1);
  while (DB.users.some(u => u.login === l)) l = base + (i++);
  return l;
}
// Donne un compte (identifiant + mot de passe provisoire) à une personne
function donnerCompte(u) { if (!u.login) u.login = loginLibre(u.prenom, u.nom); u.provisoire = provisoire(); setPass(u, u.provisoire); u.mdpProvisoire = true; return u.provisoire; }
function histDroits(u, texte) { const m = me(); DB.journal.unshift({ id: uid('j'), at: nowISO(), user: m ? m.prenom + ' ' + m.nom : '—', action: texte, cible: u.id, type: 'droits' }); }
const nbDirecteursActifs = () => DB.users.filter(u => u.modele === 'directeur' && u.actif && u.login).length;

// ---------- Page Personnel ----------
function personnelView() {
  const cats = persCats();
  if (!S.persCat || !persCat(S.persCat)) S.persCat = (cats.find(c => c.modele === 'collecteur') || cats[0]).id;
  const cat = persCat(S.persCat), gens = DB.users.filter(u => u.categorieId === cat.id).sort((a, b) => (a.matricule || '').localeCompare(b.matricule || ''));
  const peutAjouter = can('personnel', 'ajouter');
  const gauche = cats.map(c => '<button class="pcat' + (c.id === cat.id ? ' on' : '') + '" data-act="pers-cat" data-id="' + c.id + '"><i style="background:' + esc(c.couleur) + '"></i>' + esc(c.nom) + '<b>' + DB.users.filter(u => u.categorieId === c.id).length + '</b></button>').join('') +
    (estDirecteur() ? '<button class="pcat add" data-act="cat-new">+ Nouvelle catégorie</button>' : '');
  const ajout = peutAjouter ? '<form class="card stack" data-form="pers-add"><div class="row between"><strong style="font-size:17px">Ajouter ' + esc(cat.un) + '</strong>' + (can('import', 'modifier') ? btn('pers-import', 'Importer depuis un fichier', 'small bwa') : '') + '</div>' +
    '<div class="row">' + field('Nom', 'pnom', inp('pnom', 'nom', '', 'placeholder="Ex. : AGBEMADON"'), 'grow') + field('Prénom', 'ppre', inp('ppre', 'prenom', ''), 'grow') +
    field('WhatsApp / téléphone', 'pind', '<select id="pind" name="indicatif">' + PAYS_TEL.map(([k, l]) => opt(k, l, S.f.pind || '228')).join('') + '</select>' + inp('ptel', 'telephone', '', 'inputmode="tel" placeholder="Numéro, sans l’indicatif" style="margin-top:6px"'), 'grow') +
    field('E-mail', 'pem', inp('pem', 'email', '', 'type="email" placeholder="prenom@exemple.com"'), 'grow') + '</div>' +
    '<div class="row">' + field('Genre *', 'pgen', '<select id="pgen" name="genre">' + opt('', '— choisir —', '') + opt('H', 'Homme', '') + opt('F', 'Femme', '') + '</select>', 'grow') +
    '<div class="field grow"><label>Photo</label><div class="row" style="align-items:center">' + (S.pendingPhoto ? '<img class="avatar sm" src="' + S.pendingPhoto + '" alt="">' : '') + '<label class="btn ghost filebtn" style="flex:1">' + (S.pendingPhoto ? 'Changer la photo' : 'Ajouter une photo') + '<input type="file" accept="image/*" data-change="photo-pick" hidden></label></div></div>' +
    '<button class="btn" type="submit">Ajouter ' + esc(cat.un.replace(/^(un|une) /, 'le ').replace(/^le (membre|personne)/, 'la $1').replace('la membre', 'le membre')) + '</button></div>' +
    (cat.modele !== 'aucun' ? '<div class="small muted">Droits donnés automatiquement : modèle « ' + esc(MODELES[cat.modele].label) + ' ». Un identifiant et un mot de passe provisoire sont créés ; envoyez-les avec « Envoyer son accès ».</div>' : '<div class="small muted">Cette catégorie n’a pas de compte dans SOLIDOR (fiche, badge et messages seulement).</div>') + '</form>' : '';
  const lignes = gens.map(u => {
    const membres = u.modele === 'collecteur' ? ' · ' + DB.adherents.filter(a => a.collecteurId === u.id).length + ' membres' : '';
    const acc = !u.login ? '<span class="acc">🔑 Pas de compte</span>' : (u.actif ? '<span class="acc v">🔑 Compte actif</span>' : '<span class="acc r">🔑 Désactivé</span>') + (u.accesEnvoye ? '<span class="acc v">📲 Accès envoyé le ' + fdate(u.accesEnvoye.slice(0, 10)) + '</span>' : '<span class="acc">📲 Accès non envoyé</span>');
    return '<tr' + (u.actif ? '' : ' class="muted"') + '><td><div class="row nowrap" style="align-items:center">' + photoTag(u.id, initiales(u), 'sm') + '<div><strong>' + esc(u.nom) + '</strong> ' + esc(u.prenom) + (u.titre ? ' <span class="small muted">· ' + esc(u.titre) + '</span>' : '') + '<div class="small muted">' + esc(u.matricule || '') + membres + (u.telephone ? ' · ' + esc(telAffiche(u.telephone)) : '') + '</div></div></div></td>' +
      '<td>' + acc + '</td><td><div class="row nowrap">' + btn('pers-ecrire', '✉️ Écrire', 'small bblue', ' data-id="' + u.id + '"') + (u.login && can('personnel', 'modifier') ? btn('pers-acces', '📲 Envoyer son accès', 'small bwa', ' data-id="' + u.id + '"') : '') + btn('pers-plus', '··· Plus', 'ghost small', ' data-id="' + u.id + '"') + '</div></td></tr>';
  }).join('');
  const T = tabs('personnel', [['liste', '🪪 Personnel'], ['badges', '🏷 Badges']]);
  if (curTab('personnel', 'liste') === 'badges') return head('Personnel', estDirecteur() ? btn('acces-open', '🔐 Accès et droits') : '') + T + badgesVue();
  return head('Personnel', estDirecteur() ? btn('acces-open', '🔐 Accès et droits') : '') + T +
    '<div class="playout"><div class="noprint">' + gauche + '</div><div class="stack">' +
    '<div class="row between"><div><span style="color:' + esc(cat.couleur) + '">●</span> <strong style="font-size:17px">' + esc(cat.nom) + '</strong> <span class="muted">' + gens.length + ' personne(s) · matricules ' + esc(cat.prefixe) + '-001…</span></div><div class="row noprint">' + (estDirecteur() ? btn('cat-edit', 'Modifier la catégorie', 'ghost small') : '') + (gens.length ? btn('pers-badges', 'Badges', 'ghost small') : '') + '</div></div>' +
    ajout +
    '<div class="card stack" style="padding:0"><div class="row noprint" style="padding:14px 16px 0">' + (gens.length ? btn('pers-ecrire-tous', 'Écrire à tous les ' + esc(cat.nom.toLowerCase()), 'bblue') : '') + (cat.modele === 'collecteur' && gens.length ? btn('pers-listes', 'Envoyer à chacun sa liste de membres', 'ghost') : '') + '</div>' +
    '<div class="tablebox" style="border:0"><table><thead><tr><th>' + esc(cat.nom.toUpperCase()) + '</th><th>ACCÈS</th><th class="noprint">ACTIONS</th></tr></thead><tbody>' + (lignes || '<tr><td colspan="3" class="muted">Personne dans cette catégorie pour le moment.</td></tr>') + '</tbody></table></div></div></div></div>';
}

// ---------- Fenêtres liées au personnel ----------
function persModal(m) {
  if (m.type === 'acces') return accesModal(m);
  const u = m.id ? DB.users.find(x => x.id === m.id) : null;
  if (m.type === 'pers-plus') {
    const autresCats = persCats().filter(c => c.id !== u.categorieId);
    return '<h2>' + esc(u.prenom + ' ' + u.nom) + ' <span class="small muted">' + esc(u.matricule || '') + '</span></h2><div class="stack" style="gap:8px">' +
      (can('personnel', 'modifier') ? btn('pers-fiche', 'Modifier la fiche (nom, téléphone, photo…)', 'ghost', ' data-id="' + u.id + '"') : '') +
      (u.modele === 'collecteur' && can('personnel', 'modifier') ? btn('pers-membres', 'Membres de sa tournée', 'ghost', ' data-id="' + u.id + '"') : '') +
      (estDirecteur() ? btn('acces-open', 'Accès et droits', 'ghost', ' data-id="' + u.id + '"') : '') +
      (estDirecteur() && !u.login && persCat(u.categorieId) ? btn('pers-compte', 'Créer un compte pour cette personne', 'ghost', ' data-id="' + u.id + '"') : '') +
      (estDirecteur() && autresCats.length ? '<form class="row" data-form="pers-chcat" data-id="' + u.id + '">' + field('Changer de catégorie', 'chcat', '<select id="chcat" name="cat">' + autresCats.map(c => opt(c.id, c.nom, '')).join('') + '</select>', 'grow') + '<button class="btn ghost" type="submit">Déplacer</button></form>' : '') +
      (estDirecteur() && u.id !== me().id ? btn('pers-actif', u.actif ? 'Désactiver' : 'Réactiver', 'ghost', ' data-id="' + u.id + '"') : '') +
      (estDirecteur() && u.id !== me().id ? btn('pers-del', 'Supprimer', 'danger', ' data-id="' + u.id + '"') : '') +
      btn('modal-close', 'Fermer', 'ghost') + '</div>';
  }
  if (m.type === 'pers-fiche') {
    return '<form class="stack" data-form="pers-fiche" data-id="' + u.id + '"><h2>Fiche de ' + esc(u.prenom + ' ' + u.nom) + '</h2>' + photoField(u.id, initiales(u), 'Photo') +
      '<div class="row">' + field('Nom', 'fpn', inp('fpn', 'nom', u.nom), 'grow') + field('Prénom', 'fpp', inp('fpp', 'prenom', u.prenom), 'grow') + field('Genre', 'fpg', '<select id="fpg" name="genre">' + opt('H', 'Homme', u.genre) + opt('F', 'Femme', u.genre) + '</select>') + '</div>' +
      '<div class="row">' + field('Téléphone WhatsApp (avec indicatif)', 'fpt', inp('fpt', 'telephone', u.telephone ? '+' + u.telephone : '', 'inputmode="tel"'), 'grow') + field('E-mail', 'fpe', inp('fpe', 'email', u.email, 'type="email"'), 'grow') + '</div>' +
      field('Titre (libre) — ex. Chef collecteur, Caissière principale', 'fpti', inp('fpti', 'titre', u.titre)) +
      '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'pers-membres') {
    const q = (m.q || '').toLowerCase();
    const liste = DB.adherents.slice().sort((a, b) => a.nom.localeCompare(b.nom)).filter(a => !q || (a.nom + ' ' + a.prenom + ' ' + a.adresse).toLowerCase().includes(q));
    return '<form class="stack" data-form="pers-membres" data-id="' + u.id + '"><h2>Membres de la tournée de ' + esc(u.prenom) + '</h2>' +
      '<input data-change="pers-membres-q" value="' + esc(m.q || '') + '" placeholder="Chercher un membre… (puis Entrée)">' +
      '<div class="tablebox" style="max-height:380px;overflow:auto"><table><tbody>' + liste.map(a => '<tr><td><label class="check"><input type="checkbox" name="m_' + a.id + '"' + (a.collecteurId === u.id ? ' checked' : '') + '> ' + esc(a.nom + ' ' + a.prenom) + '</label></td><td class="small muted">' + esc(a.adresse || '') + '</td><td class="small muted">' + (a.collecteurId && a.collecteurId !== u.id ? 'chez ' + esc(userName(a.collecteurId)) : '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="small muted">Cocher un membre suivi par un autre collecteur le transfère à ' + esc(u.prenom) + '.</div><div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'pers-envoi') {
    const txt = accesTexte(u);
    return '<h2>Envoyer son accès à ' + esc(u.prenom + ' ' + u.nom) + '</h2><textarea id="envtxt" rows="9" readonly style="height:auto;padding:10px">' + esc(txt) + '</textarea><div class="row">' +
      (u.telephone ? (MSG.waPret() ? btn('acces-wa', 'Par WhatsApp', 'bwa', ' data-id="' + u.id + '"') : '<a class="btn bwa" target="_blank" rel="noopener" data-lien="acces" data-id="' + u.id + '" href="' + esc(waLink(u.telephone, txt)) + '">Par WhatsApp</a>') : '') +
      (u.email && MSG.emailPossible() ? btn('acces-mail', 'Par e-mail', 'bblue', ' data-id="' + u.id + '"') : '') + btn('acces-copier', 'Copier le message', 'ghost', ' data-id="' + u.id + '"') + btn('modal-close', 'Fermer', 'ghost') + '</div>' +
      (u.mdpProvisoire ? '' : '<div class="small muted">' + esc(u.prenom) + ' a déjà choisi son mot de passe : il n’est pas renvoyé. En cas d’oubli, « Mot de passe oublié » sur l’écran de connexion, ou un mot de passe provisoire depuis Accès et droits.</div>');
  }
  if (m.type === 'pers-ecrire') {
    const dest = m.id ? [u] : DB.users.filter(x => x.categorieId === m.cat && x.actif);
    return '<form class="stack" data-form="pers-ecrire" data-id="' + (m.id || '') + '" data-cat="' + (m.cat || '') + '"><h2>Écrire à ' + esc(m.id ? u.prenom + ' ' + u.nom : 'tous les ' + persCat(m.cat).nom.toLowerCase() + ' (' + dest.length + ')') + '</h2>' +
      '<textarea name="message" rows="6" style="height:auto;padding:10px" placeholder="Votre message…"></textarea>' +
      '<div class="row">' + field('Envoyer par', 'ecan', '<select id="ecan" name="canal">' + opt('whatsapp', 'WhatsApp', '') + opt('email', 'E-mail', '') + opt('les2', 'WhatsApp et e-mail', '') + '</select>') + '</div>' +
      (!MSG.waPret() ? '<div class="small muted">WhatsApp n’est pas lié sur cet appareil : ' + (m.id ? 'le message s’ouvrira dans WhatsApp.' : 'seuls les e-mails partiront. Liez WhatsApp dans Paramétrage › Messages pour un envoi groupé.') + '</div>' : '') +
      '<div class="row"><button class="btn" type="submit">Envoyer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'cat') {
    const c = m.id ? persCat(m.id) : { nom: '', un: '', couleur: '#2B6CB0', prefixe: '', modele: 'caissier' };
    return '<form class="stack" data-form="cat-save" data-id="' + (m.id || '') + '"><h2>' + (m.id ? 'Modifier la catégorie' : 'Nouvelle catégorie') + '</h2>' +
      '<div class="row">' + field('Nom (au pluriel)', 'cnm', inp('cnm', 'nom', c.nom, 'placeholder="Ex. : Comptables"'), 'grow') + field('Pour « Ajouter … »', 'cun', inp('cun', 'un', c.un, 'placeholder="un comptable"'), 'grow') + '</div>' +
      '<div class="row">' + field('Couleur', 'ccl', '<input id="ccl" name="couleur" type="color" value="' + esc(c.couleur) + '">') + field('Préfixe des matricules', 'cpf', inp('cpf', 'prefixe', c.prefixe, 'maxlength="4" placeholder="CPT" style="text-transform:uppercase"')) +
      field('Modèle de droits de départ', 'cmd', '<select id="cmd" name="modele">' + Object.keys(MODELES).map(k => opt(k, MODELES[k].label, c.modele)).join('') + '</select>', 'grow') + '</div>' +
      '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + (m.id && !DB.users.some(u => u.categorieId === m.id) ? btn('cat-del', 'Supprimer la catégorie', 'danger', ' data-id="' + m.id + '"') : '') + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  return '';
}

function accesTexte(u) {
  const l = LIC.get(), lien = DB.settings.lienTelephone || '';
  return 'Bonjour ' + u.prenom + ',\nVoici votre accès à SOLIDOR pour ' + DB.settings.nom + '.\n' +
    (l && l.code ? 'Code de la structure : ' + l.code + '\n' : '') + (lien ? 'Sur téléphone : ' + lien + '\n' : '') +
    'Identifiant : ' + u.login + '\n' + (u.mdpProvisoire && u.provisoire ? 'Mot de passe provisoire : ' + u.provisoire + ' (vous choisirez le vôtre à la première connexion)' : 'Mot de passe : celui que vous avez choisi') + '\nNe partagez pas ces informations.';
}

// ---------- Accès et droits (directeur) ----------
function accesModal(m) {
  const comptes = DB.users.filter(u => u.login).sort((a, b) => (a.modele === 'directeur' ? 0 : 1) - (b.modele === 'directeur' ? 0 : 1) || a.nom.localeCompare(b.nom));
  if (m.sel !== 'nouveau' && !comptes.some(u => u.id === m.sel)) m.sel = comptes.length ? comptes[0].id : 'nouveau';
  const q = (m.q || '').toLowerCase();
  const liste = comptes.filter(u => !q || (u.prenom + ' ' + u.nom + ' ' + u.login).toLowerCase().includes(q)).map(u => '<button class="cpt' + (u.id === m.sel ? ' on' : '') + '" data-act="acces-sel" data-id="' + u.id + '"><div style="flex:1;min-width:0;text-align:left"><b>' + esc(u.prenom + ' ' + u.nom) + '</b><small>' + esc(u.login) + (u.actif ? '' : ' · <span class="neg">désactivé</span>') + '</small></div><span class="pill">' + esc(u.titre || u.poste) + '</span></button>').join('');
  let droite;
  if (m.sel === 'nouveau') droite = nouveauCompteHtml();
  else {
    const u = DB.users.find(x => x.id === m.sel);
    const ong = [['id', '① Identité'], ['dr', '② Droits précis'], ['re', '③ Récapitulatif'], ['hi', '④ Historique']].map(([k, t]) => '<button class="ong' + ((m.onglet || 'id') === k ? ' on' : '') + '" data-act="acces-ong" data-ong="' + k + '">' + t + '</button>').join('');
    const corps = { id: accesIdentite, dr: accesDroits, re: accesRecap, hi: accesHistorique }[m.onglet || 'id'](u, m);
    droite = '<div class="row" style="align-items:center">' + photoTag(u.id, initiales(u), 'mid') + '<div style="flex:1"><b style="font-size:17px">' + esc(u.prenom + ' ' + u.nom) + '</b><div class="small muted">' + esc(u.titre || u.poste) + (estPersonnalise(u) ? ' (personnalisé)' : '') + ' · identifiant ' + esc(u.login) + ' · ' + esc(u.matricule || '') + '</div></div><span class="pill' + (u.actif ? '' : ' off') + '">' + (u.actif ? 'Actif' : 'Désactivé') + '</span></div>' +
      '<div class="row" style="gap:8px;margin:12px 0">' + ong + '</div>' + corps;
  }
  return '<div class="row between"><h1 style="font-size:24px">Accès et droits</h1>' + btn('modal-close', 'Fermer', 'ghost small') + '</div>' +
    (m.msg ? '<div class="ok small">' + esc(m.msg) + '</div>' : '') +
    '<div class="accgrid"><div><input id="accq" data-change="acces-q" value="' + esc(m.q || '') + '" placeholder="🔎 Chercher un compte" style="margin-bottom:8px"><div class="cptlist">' + (liste || '<div class="muted small" style="padding:12px">Aucun compte.</div>') + '</div>' + btn('acces-nouveau', '+ Nouveau compte', 'block') + '</div>' +
    '<div class="fichecpt">' + droite + '</div></div>';
}
function nouveauCompteHtml() {
  const cats = persCats().filter(c => c.modele !== 'aucun');
  return '<form class="stack" data-form="acces-nouveau"><strong style="font-size:17px">Nouveau compte</strong>' +
    field('Catégorie (donne le modèle de droits)', 'ncat', '<select id="ncat" name="cat">' + cats.map(c => opt(c.id, c.nom + ' — ' + MODELES[c.modele].label, '')).join('') + '</select>') +
    '<div class="row">' + field('Prénom', 'npre', inp('npre', 'prenom', ''), 'grow') + field('Nom', 'nnom', inp('nnom', 'nom', ''), 'grow') + '</div>' +
    '<div class="row">' + field('Identifiant (vide = proposé)', 'nlog', inp('nlog', 'login', '', 'autocomplete="off"'), 'grow') + field('E-mail (mot de passe oublié)', 'nem', inp('nem', 'email', '', 'type="email"'), 'grow') + '</div>' +
    field('Mot de passe (vide = provisoire créé automatiquement)', 'npass', pwd('npass', 'pass', 'autocomplete="new-password"')) +
    '<button class="btn" type="submit">Créer le compte</button></form>';
}
function accesIdentite(u) {
  return '<form class="stack" data-form="acces-id" data-id="' + u.id + '" style="gap:10px">' +
    '<div class="row">' + field('Nom', 'aidn', inp('aidn', 'nom', u.nom), 'grow') + field('Prénom', 'aidp', inp('aidp', 'prenom', u.prenom), 'grow') + '</div>' +
    field('Titre (libre) — ex. Chef collecteur, Caissière principale', 'aidt', inp('aidt', 'titre', u.titre)) +
    field('E-mail (connexion et mot de passe oublié)', 'aide', inp('aide', 'email', u.email, 'type="email"')) +
    field('Téléphone WhatsApp (avec indicatif)', 'aidw', inp('aidw', 'telephone', u.telephone ? '+' + u.telephone : '', 'inputmode="tel"')) +
    '<button class="btn block" type="submit">Enregistrer l’identité</button></form><hr class="sep"><strong style="font-size:13px">Mot de passe et état</strong>' +
    '<form class="row nowrap" data-form="acces-mdp" data-id="' + u.id + '" style="margin-top:8px"><div style="flex:1">' + pwd('aimdp', 'pass', 'autocomplete="new-password" placeholder="Nouveau mot de passe"') + '</div><button class="btn" type="submit">Changer</button></form>' +
    (u.mdpProvisoire && u.provisoire ? '<div class="small" style="margin-top:6px">Mot de passe provisoire en cours : <b>' + esc(u.provisoire) + '</b> (pas encore remplacé par ' + esc(u.prenom) + ')</div>' : '') +
    '<div class="row" style="margin-top:10px">' + btn('acces-prov', 'Mot de passe provisoire', 'ghost', ' data-id="' + u.id + '"') + btn('acces-actif', u.actif ? 'Désactiver ce compte' : 'Réactiver ce compte', 'ghost', ' data-id="' + u.id + '"') + '</div>';
}
function accesDraft(u, m) {
  if (!m.draft || m.draft.id !== u.id) m.draft = { id: u.id, modele: u.modele, niveaux: Object.assign({}, MODELES[u.modele === 'directeur' ? 'aucun' : u.modele].d, u.niveaux || {}), siens: seulementSiens(u) };
  return m.draft;
}
function accesDroits(u, m) {
  const d = accesDraft(u, m), autres = DB.users.filter(x => x.login && x.id !== u.id && x.modele !== 'directeur');
  let h = '<div class="row">' + field('Modèle de droits', 'admod', '<select id="admod" data-change="acces-modele">' + Object.keys(MODELES).filter(k => k !== 'aucun').map(k => opt(k, MODELES[k].label, d.modele)).join('') + '</select>', 'grow') +
    field('Copier les droits d’un autre compte', 'adcop', '<select id="adcop" data-change="acces-copie">' + opt('', '— choisir —', '') + autres.map(x => opt(x.id, x.prenom + ' ' + x.nom, '')).join('') + '</select>', 'grow') + '</div>';
  if (d.modele === 'directeur') h += '<p class="small muted" style="margin:12px 4px">Le directeur a accès à tout et gère les comptes (non modifiable).</p>';
  else {
    const base = MODELES[d.modele].d;
    MODS_DROITS.forEach(x => {
      if (x.g) { h += '<div class="gt">' + x.g + '</div>'; return; }
      const n = d.niveaux[x.k] || 'n';
      h += '<div class="drow"><div style="flex:1"><b>' + x.n + '</b>' + (n !== (base[x.k] || 'n') ? ' <span class="badge b-warn">modifié</span>' : '') +
        (x.k === 'collecte' && n !== 'n' ? '<label class="check fine"><input type="checkbox" data-change="acces-siens"' + (d.siens ? ' checked' : '') + '> Seulement ses propres membres</label>' : '') + '</div>' +
        '<span class="seg">' + ['n', 'l', 'm'].map(v => '<button type="button" data-act="acces-niv" data-k="' + x.k + '" data-v="' + v + '" class="' + (n === v ? (v === 'n' ? 'r' : 'a') : '') + '">' + ({ n: 'Aucun', l: 'Voir', m: 'Modifier' })[v] + '</button>').join('') + '</span></div>';
    });
  }
  return h + btn('acces-droits-ok', 'Enregistrer les droits', 'block', ' style="margin-top:12px"');
}
function resumeDroits(u) {
  if (u.modele === 'directeur') return { peut: ['Tout : toutes les pages, tous les réglages, la gestion des comptes'], voit: [], non: [] };
  const peut = [], voit = [], non = [];
  MODS_DROITS.filter(x => x.k).forEach(x => { const n = niveau(u, x.k), nom = x.n.split(' (')[0].split(' :')[0] + (x.k === 'collecte' && seulementSiens(u) && n !== 'n' ? ' (seulement ses propres membres)' : ''); (n === 'm' ? peut : n === 'l' ? voit : non).push(nom); });
  return { peut, voit, non };
}
function accesRecap(u) {
  const r = resumeDroits(u), L = t => t.length ? t.join(', ') : '—';
  return '<div class="box g"><b>' + esc(u.prenom + ' ' + u.nom) + ' peut :</b><br>✔ Modifier : ' + esc(L(r.peut)) + '</div>' + (r.voit.length ? '<div class="box b">👁 Voir seulement : ' + esc(L(r.voit)) + '</div>' : '') + (r.non.length ? '<div class="box r"><b>Ne peut pas :</b><br>✘ ' + esc(L(r.non)) + '</div>' : '') +
    '<p class="small" style="margin:10px 0 0">Accès : <b>' + (u.accesEnvoye ? 'envoyé le ' + fdate(u.accesEnvoye.slice(0, 10)) : 'pas encore envoyé') + '</b> · Mot de passe : <b>' + (u.mdpProvisoire ? 'provisoire (pas encore changé)' : 'choisi par la personne') + '</b></p>';
}
function accesHistorique(u) {
  const h = DB.journal.filter(j => j.cible === u.id).slice(0, 40);
  return h.length ? '<table class="hist">' + h.map(j => '<tr><td class="muted" style="white-space:nowrap">' + new Date(j.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</td><td>' + esc(j.action) + '<div class="small muted">par ' + esc(j.user) + '</div></td></tr>').join('') + '</table>' : '<p class="small muted">Aucun changement enregistré pour ce compte pour le moment.</p>';
}

// ---------- Premier mot de passe (après un mot de passe provisoire) ----------
function changerMdpView(u) {
  return '<div class="center"><form class="card login stack" data-form="mdp-premier">' + '<div class="row" style="align-items:center">' + logoTag() + '<div><strong>' + esc(DB.settings.nom) + '</strong><div class="muted small">Bienvenue, ' + esc(u.prenom) + '</div></div></div>' +
    '<h2 style="margin:0">Choisissez vos accès</h2><div class="small muted">Vous vous êtes connecté avec un mot de passe provisoire. Choisissez votre identifiant et votre mot de passe (6 caractères minimum) : personne d’autre ne les connaîtra.</div>' +
    (S.err ? '<div class="err">' + esc(S.err) + '</div>' : '') + field('Votre identifiant', 'pm0', inp('pm0', 'login', u.login, 'autocomplete="off"')) + field('Nouveau mot de passe', 'pm1', pwd('pm1', 'pass', 'autocomplete="new-password"')) + field('Confirmer', 'pm2', pwd('pm2', 'pass2', 'autocomplete="new-password"')) +
    '<button class="btn block" type="submit">Valider</button>' + btn('logout', 'Se déconnecter', 'ghost') + '</form></div>';
}

// ---------- Badges PDF ----------
function badgesPdf(cat, gens) {
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 85.6, H = 54, mx = 14, my = 16, gx = 10, gy = 8, coul = hexRgb(cat.couleur), s = DB.settings;
  gens.forEach((u, i) => {
    const k = i % 8; if (i && !k) doc.addPage();
    const x = mx + (k % 2) * (W + gx), y = my + Math.floor(k / 2) * (H + gy);
    doc.setDrawColor(200); doc.setLineWidth(0.3); doc.roundedRect(x, y, W, H, 3, 3);
    doc.setFillColor(...coul); doc.rect(x, y, W, 11, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(pdfTxt(s.nom).slice(0, 40), x + 4, y + 7);
    if (PHOTOS[u.id]) { try { doc.addImage(PHOTOS[u.id], 'JPEG', x + 4, y + 15, 24, 24); } catch (e) {} }
    else { doc.setFillColor(235, 238, 234); doc.rect(x + 4, y + 15, 24, 24, 'F'); doc.setTextColor(120); doc.setFontSize(14); doc.text(pdfTxt(initiales(u).toUpperCase()), x + 16, y + 29, { align: 'center' }); }
    doc.setTextColor(20); doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.text(doc.splitTextToSize(pdfTxt(u.nom + ' ' + u.prenom), W - 36), x + 32, y + 20);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...coul); doc.text(pdfTxt(u.titre || MODELES[u.modele] && cat.nom), x + 32, y + 30);
    doc.setTextColor(60); doc.text(pdfTxt('Matricule : ' + (u.matricule || '')), x + 32, y + 35); if (u.telephone) doc.text(pdfTxt(telAffiche(u.telephone)), x + 32, y + 40);
    doc.setFontSize(7); doc.setTextColor(120); doc.text(pdfTxt(s.contacts || ''), x + 4, y + H - 4);
  });
  doc.save('badges_' + cat.prefixe + '_' + today() + '.pdf');
}

// ---------- Actions ----------
const persParId = el => DB.users.find(x => x.id === el.dataset.id);
Object.assign(Click, {
  'pers-cat': el => go({ persCat: el.dataset.id, pendingPhoto: undefined }),
  'cat-new': () => go({ modal: { type: 'cat' } }),
  'cat-edit': () => go({ modal: { type: 'cat', id: S.persCat } }),
  'cat-del': el => { if (!estDirecteur()) return fail(DENIED); const c = persCat(el.dataset.id); DB.settings.equipe = persCats().filter(x => x.id !== c.id); audit('Catégorie du personnel supprimée : ' + c.nom); done('Catégorie supprimée.', { modal: null, persCat: null }); },
  'pers-import': () => { S.tab.parametres = 'import'; go({ page: 'parametres', impType: 'personnel', impCat: S.persCat, imp: null }); },
  'pers-plus': el => go({ modal: { type: 'pers-plus', id: el.dataset.id } }),
  'pers-fiche': el => { if (!guard('personnel', 'modifier')) return; go({ modal: { type: 'pers-fiche', id: el.dataset.id }, pendingPhoto: undefined }); },
  'pers-membres': el => go({ modal: { type: 'pers-membres', id: el.dataset.id } }),
  'pers-ecrire': el => go({ modal: { type: 'pers-ecrire', id: el.dataset.id } }),
  'pers-ecrire-tous': () => go({ modal: { type: 'pers-ecrire', cat: S.persCat } }),
  'pers-acces': el => go({ modal: { type: 'pers-envoi', id: el.dataset.id } }),
  'pers-badges': () => { S.tab.personnel = 'badges'; S.f.bcat = S.persCat; go(); },
  'pers-compte': el => { if (!estDirecteur()) return fail(DENIED); const u = persParId(el); const cat = persCat(u.categorieId); if (cat.modele === 'aucun') { u.modele = 'caissier'; u.niveaux = Object.assign({}, MODELES.caissier.d); u.poste = MODELES.caissier.label; } donnerCompte(u); histDroits(u, 'Compte « ' + u.login + ' » créé (' + u.poste + ')'); done('Compte créé : identifiant ' + u.login + '. Envoyez-lui son accès.', { modal: { type: 'pers-envoi', id: u.id } }); },
  'pers-actif': el => {
    if (!estDirecteur()) return fail(DENIED); const u = persParId(el);
    if (u.actif && u.modele === 'directeur' && nbDirecteursActifs() <= 1) return fail('Impossible : il doit rester au moins un directeur actif.');
    u.actif = !u.actif; histDroits(u, 'Compte « ' + (u.login || u.matricule) + ' » ' + (u.actif ? 'réactivé' : 'désactivé')); done(u.actif ? 'Réactivé.' : 'Désactivé.', { modal: null });
  },
  'pers-del': el => {
    if (!estDirecteur()) return fail(DENIED); const u = persParId(el);
    if (DB.cotisations.some(c => c.userId === u.id || c.collecteurId === u.id) || DB.ops.some(o => o.userId === u.id) || DB.adherents.some(a => a.collecteurId === u.id)) return fail(u.prenom + ' a des opérations ou des membres attribués : désactivez plutôt son compte.');
    if (!confirmOr('Supprimer ' + u.prenom + ' ' + u.nom + ' du personnel ?', () => Click['pers-del'](el))) return;
    DB.users = DB.users.filter(x => x.id !== u.id); setPhoto(u.id, null); audit('Personnel supprimé : ' + u.prenom + ' ' + u.nom + ' (' + (u.matricule || '') + ')'); done('Supprimé.', { modal: null });
  },
  'pers-listes': async () => {
    const cols = DB.users.filter(u => u.categorieId === S.persCat && u.actif); let ok = 0, ko = 0;
    for (const u of cols) {
      const mem = DB.adherents.filter(a => a.collecteurId === u.id);
      const txt = 'Bonjour ' + u.prenom + ',\nVoici la liste de vos membres (' + mem.length + ') au ' + fdate(today()) + ' :\n' + mem.map(a => '- ' + a.nom + ' ' + a.prenom + (a.telephone ? ' · ' + a.telephone : '') + (a.adresse ? ' · ' + a.adresse : '')).join('\n') + '\n' + DB.settings.nom;
      const r = await MSG.versMembre(u, 'Vos membres · ' + DB.settings.nom, txt, null, MSG.waPret() ? (u.email ? 'les2' : 'whatsapp') : 'email');
      r.ok ? ok++ : ko++;
    }
    toast(ok + ' liste(s) envoyée(s)' + (ko ? ', ' + ko + ' échec(s) (WhatsApp non lié ou e-mail manquant)' : '') + '.', ok > 0);
  },
  'acces-open': el => { if (!estDirecteur()) return fail(DENIED); go({ modal: { type: 'acces', sel: (el.dataset && el.dataset.id) || null, onglet: 'id' } }); },
  'acces-sel': el => { S.modal.sel = el.dataset.id; S.modal.draft = null; S.modal.msg = ''; go({ modal: S.modal }); },
  'acces-nouveau': () => { S.modal.sel = 'nouveau'; S.modal.msg = ''; go({ modal: S.modal }); },
  'acces-ong': el => { S.modal.onglet = el.dataset.ong; S.modal.msg = ''; go({ modal: S.modal }); },
  'acces-niv': el => { const d = S.modal.draft; d.niveaux[el.dataset.k] = el.dataset.v; go({ modal: S.modal }); },
  'acces-droits-ok': () => {
    const u = DB.users.find(x => x.id === S.modal.sel), d = S.modal.draft;
    if (u.modele === 'directeur' && d.modele !== 'directeur' && nbDirecteursActifs() <= 1) return fail('Impossible : il doit rester au moins un directeur actif.');
    const avant = {}; CLES_DROITS.forEach(k => avant[k] = niveau(u, k)); const modAvant = u.modele;
    u.modele = d.modele; u.poste = MODELES[d.modele].label;
    if (d.modele !== 'directeur') { u.niveaux = Object.assign({}, d.niveaux); u.f = Object.assign({}, u.f, { siens: !!d.siens }); }
    const diffs = d.modele === 'directeur' ? [] : MODS_DROITS.filter(x => x.k && avant[x.k] !== niveau(u, x.k)).map(x => x.n.split(' (')[0].split(' :')[0] + ' : ' + NIV[avant[x.k]] + ' → ' + NIV[niveau(u, x.k)]);
    histDroits(u, 'Droits de « ' + u.login + ' » : ' + (modAvant !== u.modele ? 'modèle ' + MODELES[u.modele].label + '. ' : '') + (diffs.length ? diffs.join(' ; ') : 'aucun changement de niveau'));
    S.modal.draft = null; S.modal.msg = 'Droits enregistrés.'; done('Droits enregistrés.', { modal: S.modal });
  },
  'acces-prov': el => {
    const u = persParId(el); const p = donnerCompte(u); histDroits(u, 'Mot de passe provisoire de « ' + u.login + ' » créé');
    S.modal.msg = 'Mot de passe provisoire de ' + u.prenom + ' : ' + p + ' — envoyez-lui son accès ; il choisira le sien à sa connexion.'; done('', { modal: S.modal });
  },
  'acces-actif': el => {
    const u = persParId(el);
    if (u.id === me().id && u.actif) return fail('Vous ne pouvez pas désactiver votre propre compte.');
    if (u.actif && u.modele === 'directeur' && nbDirecteursActifs() <= 1) return fail('Impossible : il doit rester au moins un directeur actif.');
    u.actif = !u.actif; histDroits(u, 'Compte « ' + u.login + ' » ' + (u.actif ? 'réactivé' : 'désactivé')); S.modal.msg = u.actif ? 'Compte réactivé.' : 'Compte désactivé.'; done('', { modal: S.modal });
  },
  'acces-wa': async el => { const u = persParId(el); const r = await MSG.wa(u.telephone, accesTexte(u)); if (r.ok) { u.accesEnvoye = nowISO(); histDroits(u, 'Accès de « ' + u.login + ' » envoyé par WhatsApp'); save(); } toast(r.ok ? 'Accès envoyé par WhatsApp.' : 'Échec : ' + r.raison, r.ok); go({ modal: null }); },
  'acces-mail': async el => { const u = persParId(el); const r = await MSG.email(u.email, 'Votre accès SOLIDOR · ' + DB.settings.nom, accesTexte(u)); if (r.ok) { u.accesEnvoye = nowISO(); histDroits(u, 'Accès de « ' + u.login + ' » envoyé par e-mail'); save(); } toast(r.ok ? 'Accès envoyé à ' + u.email + '.' : 'Échec : ' + r.raison, r.ok); go({ modal: null }); },
  'acces-copier': el => { const u = persParId(el); const t = accesTexte(u); try { navigator.clipboard.writeText(t); } catch (e) { const a = document.getElementById('envtxt'); if (a) { a.select(); document.execCommand('copy'); } } u.accesEnvoye = u.accesEnvoye || nowISO(); save(); toast('Message copié : collez-le où vous voulez.', true); }
});
// Le lien WhatsApp doit s'ouvrir normalement (pas d'empêchement par le gestionnaire de clics)
document.addEventListener('click', e => { const a = e.target.closest('a[data-lien="acces"]'); if (!a) return; const u = DB.users.find(x => x.id === a.dataset.id); if (!u) return; u.accesEnvoye = nowISO(); histDroits(u, 'Accès de « ' + u.login + ' » envoyé par WhatsApp (lien)'); save(); setTimeout(() => go({ modal: null }), 300); });

Object.assign(Change, {
  'acces-q': el => { S.modal.q = el.value; go({ modal: S.modal }); },
  'acces-modele': el => { const d = S.modal.draft; d.modele = el.value; if (el.value !== 'directeur') { d.niveaux = Object.assign({}, MODELES[el.value].d); d.siens = !!MODELES[el.value].siens; } go({ modal: S.modal }); },
  'acces-copie': el => { const src = DB.users.find(x => x.id === el.value); if (!src) return; const d = S.modal.draft; d.modele = src.modele; CLES_DROITS.forEach(k => d.niveaux[k] = niveau(src, k)); d.siens = seulementSiens(src); go({ modal: S.modal }); },
  'acces-siens': el => { S.modal.draft.siens = el.checked; },
  'pers-membres-q': el => { S.modal.q = el.value; go({ modal: S.modal }); }
});

const telComplet = (ind, num) => { let d = String(num || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('00')) d = d.slice(2); if (ind && !d.startsWith(ind)) d = ind + d.replace(/^0+/, ''); return d; };
Object.assign(Submit, {
  'pers-add': f => {
    if (!guard('personnel', 'ajouter')) return;
    const cat = persCat(S.persCat);
    if (!(f.nom || '').trim() || !(f.prenom || '').trim()) return fail('Nom et prénom obligatoires.');
    if (!f.genre) return fail('Choisissez le genre.');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return fail('Adresse e-mail invalide.');
    if (cat.modele === 'directeur' && !estDirecteur()) return fail('Seul un directeur peut ajouter un membre de la direction.');
    S.f.pind = f.indicatif;
    const u = personne({ categorieId: cat.id, modele: cat.modele, poste: MODELES[cat.modele].label, matricule: nextMatPers(cat.prefixe), nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), genre: f.genre, telephone: telComplet(f.indicatif, f.telephone), email: (f.email || '').trim() });
    if (cat.modele !== 'aucun') donnerCompte(u);
    DB.users.push(u); if (S.pendingPhoto) setPhoto(u.id, S.pendingPhoto);
    if (u.login) histDroits(u, 'Compte « ' + u.login + ' » créé (' + u.poste + ')');
    audit('Personnel ajouté : ' + u.prenom + ' ' + u.nom + ' (' + cat.nom + ', ' + u.matricule + ')');
    done(u.prenom + ' ' + u.nom + ' ajouté(e) : matricule ' + u.matricule + (u.login ? ', identifiant ' + u.login + ', mot de passe provisoire ' + u.provisoire : '') + '.', { pendingPhoto: undefined, modal: u.login ? { type: 'pers-envoi', id: u.id } : null });
  },
  'pers-fiche': (f, form) => {
    if (!guard('personnel', 'modifier')) return; const u = DB.users.find(x => x.id === form.dataset.id);
    if (!(f.nom || '').trim() || !(f.prenom || '').trim()) return fail('Nom et prénom obligatoires.');
    Object.assign(u, { nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), genre: f.genre, telephone: telComplet('', f.telephone), email: (f.email || '').trim(), titre: (f.titre || '').trim().slice(0, 60) });
    if (S.pendingPhoto !== undefined) setPhoto(u.id, S.pendingPhoto || null);
    audit('Fiche du personnel modifiée : ' + u.prenom + ' ' + u.nom); done('Fiche enregistrée.', { modal: null, pendingPhoto: undefined });
  },
  'pers-membres': (f, form) => {
    if (!guard('personnel', 'modifier')) return; const u = DB.users.find(x => x.id === form.dataset.id); let n = 0;
    const visibles = Object.keys(f).filter(k => k.startsWith('m_')).map(k => k.slice(2));
    document.querySelectorAll('form[data-form="pers-membres"] input[name^="m_"]').forEach(i => {
      const a = adh(i.name.slice(2)); if (!a) return;
      if (i.checked && a.collecteurId !== u.id) { a.collecteurId = u.id; n++; }
      else if (!i.checked && a.collecteurId === u.id) { a.collecteurId = null; n++; }
    });
    audit('Tournée de ' + u.prenom + ' ' + u.nom + ' : ' + DB.adherents.filter(a => a.collecteurId === u.id).length + ' membres'); done('Tournée enregistrée (' + n + ' changement(s)).', { modal: null });
  },
  'pers-chcat': (f, form) => {
    if (!estDirecteur()) return fail(DENIED); const u = DB.users.find(x => x.id === form.dataset.id), c = persCat(f.cat);
    if (u.modele === 'directeur' && c.modele !== 'directeur' && nbDirecteursActifs() <= 1) return fail('Impossible : il doit rester au moins un directeur actif.');
    u.categorieId = c.id; u.modele = c.modele; u.poste = MODELES[c.modele].label; u.niveaux = Object.assign({}, MODELES[c.modele].d); u.f = {};
    if (c.modele !== 'aucun' && !u.login) donnerCompte(u);
    histDroits(u, (u.login ? '« ' + u.login + ' »' : u.prenom) + ' déplacé(e) vers ' + c.nom + ' : droits du modèle ' + u.poste);
    done(u.prenom + ' est maintenant dans ' + c.nom + '. Ses droits suivent le modèle « ' + u.poste + ' ».', { modal: null, persCat: c.id });
  },
  'pers-ecrire': async (f, form) => {
    const msg = (f.message || '').trim(); if (!msg) return fail('Écrivez un message.');
    const dest = form.dataset.id ? [DB.users.find(x => x.id === form.dataset.id)] : DB.users.filter(x => x.categorieId === form.dataset.cat && x.actif);
    if (dest.length === 1 && !MSG.waPret() && (f.canal === 'whatsapp') && dest[0].telephone) { window.open(waLink(dest[0].telephone, msg), '_blank'); go({ modal: null }); return; }
    go({ modal: null }); toast('Envoi en cours…', true);
    let ok = 0, ko = 0; for (const u of dest) { const r = await MSG.versMembre(u, 'Message de ' + DB.settings.nom, msg, null, f.canal); r.ok ? ok++ : ko++; }
    audit('Message au personnel (' + dest.length + ' destinataire(s))'); save();
    toast(ok + ' envoyé(s)' + (ko ? ', ' + ko + ' échec(s)' : '') + '.', ok > 0);
  },
  'cat-save': (f, form) => {
    if (!estDirecteur()) return fail(DENIED);
    const nom = (f.nom || '').trim(), pre = (f.prefixe || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (!nom) return fail('Donnez un nom à la catégorie.'); if (pre.length < 2) return fail('Préfixe des matricules : 2 à 4 lettres.');
    const cats = persCats().slice(); DB.settings.equipe = cats;
    if (cats.some(c => c.prefixe === pre && c.id !== form.dataset.id)) return fail('Ce préfixe est déjà utilisé.');
    if (form.dataset.id) { const c = cats.find(x => x.id === form.dataset.id); Object.assign(c, { nom, un: (f.un || '').trim() || 'une personne', couleur: f.couleur, prefixe: pre, modele: f.modele }); audit('Catégorie du personnel modifiée : ' + nom); done('Catégorie enregistrée.', { modal: null }); }
    else { const c = { id: uid('cat'), nom, un: (f.un || '').trim() || 'une personne', couleur: f.couleur, prefixe: pre, modele: f.modele }; cats.push(c); audit('Catégorie du personnel créée : ' + nom); done('Catégorie créée.', { modal: null, persCat: c.id }); }
  },
  'acces-nouveau': f => {
    if (!estDirecteur()) return fail(DENIED); const cat = persCat(f.cat);
    if (!(f.prenom || '').trim() || !(f.nom || '').trim()) return fail('Prénom et nom obligatoires.');
    const login = (f.login || '').trim() || loginLibre(f.prenom, f.nom);
    if (DB.users.some(u => u.login === login)) return fail('Cet identifiant existe déjà.');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return fail('Adresse e-mail invalide.');
    if (f.pass && f.pass.length < 6) return fail('Mot de passe : 6 caractères minimum.');
    const u = personne({ categorieId: cat.id, modele: cat.modele, poste: MODELES[cat.modele].label, matricule: nextMatPers(cat.prefixe), nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), email: (f.email || '').trim(), login });
    if (f.pass) { setPass(u, f.pass); u.mdpProvisoire = false; } else donnerCompte(u);
    DB.users.push(u); histDroits(u, 'Compte « ' + login + ' » créé (' + u.poste + ')');
    S.modal.sel = u.id; S.modal.onglet = 'id'; S.modal.msg = 'Compte créé' + (u.provisoire ? ' — mot de passe provisoire : ' + u.provisoire : '') + '.'; done('', { modal: S.modal });
  },
  'acces-id': (f, form) => {
    const u = DB.users.find(x => x.id === form.dataset.id);
    if (!(f.nom || '').trim() || !(f.prenom || '').trim()) return fail('Nom et prénom obligatoires.');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return fail('Adresse e-mail invalide.');
    Object.assign(u, { nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), titre: (f.titre || '').trim().slice(0, 60), email: (f.email || '').trim(), telephone: telComplet('', f.telephone) });
    histDroits(u, 'Identité de « ' + u.login + ' » modifiée'); S.modal.msg = 'Identité enregistrée.'; done('', { modal: S.modal });
  },
  'acces-mdp': (f, form) => {
    const u = DB.users.find(x => x.id === form.dataset.id);
    if ((f.pass || '').length < 6) return fail('Mot de passe : 6 caractères minimum.');
    setPass(u, f.pass); u.mdpProvisoire = false; delete u.provisoire; histDroits(u, 'Mot de passe de « ' + u.login + ' » changé');
    S.modal.msg = 'Mot de passe de ' + u.login + ' modifié.'; done('', { modal: S.modal });
  },
  'mdp-premier': f => {
    const u = me(); if (!u) return go();
    if ((f.pass || '').length < 6) return fail('Mot de passe : 6 caractères minimum.');
    if (f.pass !== f.pass2) return fail('Les deux mots de passe ne sont pas identiques.');
    if (u.provisoire && f.pass === u.provisoire) return fail('Choisissez un mot de passe différent du mot de passe provisoire.');
    const lg = (f.login || '').trim();
    if (lg && lg !== u.login) {
      if (lg.length < 3 || /\s/.test(lg)) return fail('Identifiant : 3 caractères minimum, sans espace.');
      if (DB.users.some(x => x !== u && x.login === lg)) return fail('Cet identifiant est déjà pris.');
      histDroits(u, 'Identifiant « ' + u.login + ' » changé en « ' + lg + ' » par ' + u.prenom); u.login = lg;
    }
    setPass(u, f.pass); u.mdpProvisoire = false; delete u.provisoire; histDroits(u, 'Mot de passe choisi par ' + u.prenom + ' à sa première connexion');
    done('Accès enregistrés : identifiant « ' + u.login + ' » et votre nouveau mot de passe. Bienvenue !', { page: null });
  }
});
