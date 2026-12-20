// ===== Écrans : activation de la licence, verrouillage, mot de passe oublié, serveur, messages =====
S.acc = S.acc || { etape: 'code' }; S.oubli = null;

function carteCentre(contenu) { return '<div class="center"><div class="card login stack">' + contenu + '</div></div>'; }
const SOL_ICONE = '<svg class="solicone" width="48" height="48" aria-label="SOLIDOR" role="img" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#7A1F2B"/><circle cx="50" cy="50" r="30" fill="#E3B341"/><circle cx="50" cy="50" r="24" fill="none" stroke="#7A1F2B" stroke-width="2"/><path d="M60 38c-3-4-8-5-11-5-6 0-10 3-10 8 0 11 21 6 21 17 0 5-5 9-11 9-4 0-9-2-11-6" fill="none" stroke="#7A1F2B" stroke-width="5" stroke-linecap="round"/></svg>';
const SOL_PIECE = t => '<svg width="' + t + '" height="' + t + '" aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#E3B341"/><circle cx="50" cy="50" r="36" fill="none" stroke="#7A1F2B" stroke-width="2.5"/><path d="M62 34c-3-4-8-6-12-6-7 0-12 4-12 10 0 13 25 7 25 21 0 6-6 11-13 11-5 0-10-2-13-7" fill="none" stroke="#7A1F2B" stroke-width="7" stroke-linecap="round"/></svg>';
const enteteSol = sous => '<div class="row" style="align-items:center">' + SOL_ICONE + '<div><strong>SOLIDOR</strong><div class="muted small">' + sous + '</div></div></div>';

// --- Premier lancement : code de licence ---
function accueilView() {
  const A = S.acc, err = S.err ? '<div class="err">' + esc(S.err) + '</div>' : '';
  if (A.etape === 'recup') return carteCentre(enteteSol('Récupération des données') + '<div class="spin"></div><div>Récupération des données de <strong>' + esc(A.nom) + '</strong> (' + A.nb + ' éléments)…</div><div class="small muted">Ne fermez pas l’application.</div>' + err);
  if (A.etape === 'premier') {
    const v = A.f || {};
    return '<div class="center"><form class="card stack" data-form="acc-premier" style="max-width:560px;width:100%">' + enteteSol('Licence ' + esc(A.code)) +
      '<h2 style="margin:0">Bienvenue, ' + esc(A.nom) + '</h2>' +
      '<div class="ok small">Ce code est activé pour la première fois : <b>vous serez le directeur (administrateur) de la structure</b>. Choisissez vous-même votre identifiant et votre mot de passe : ce sont eux qui ouvriront SOLIDOR. Vous créerez ensuite les comptes du caissier et des collecteurs.</div>' + err +
      field('Nom de la structure', 'apstr', inp('apstr', 'structure', v.structure != null ? v.structure : A.nom)) +
      '<div class="row">' + field('Prénom', 'appre', inp('appre', 'prenom', v.prenom || ''), 'grow') + field('Nom', 'apnom', inp('apnom', 'nom', v.nom || ''), 'grow') + '</div>' +
      field('Votre identifiant (celui que vous taperez pour vous connecter)', 'aplog', inp('aplog', 'login', v.login || '', 'autocomplete="off" placeholder="ex. thierry"')) +
      '<div class="row">' + field('Mot de passe (6 caractères minimum)', 'appass', pwd('appass', 'pass', 'autocomplete="new-password"'), 'grow') + field('Retapez le mot de passe', 'appass2', pwd('appass2', 'pass2', 'autocomplete="new-password"'), 'grow') + '</div>' +
      field('Votre e-mail (pour recevoir un code si vous oubliez le mot de passe)', 'apem', inp('apem', 'email', v.email || '', 'type="email"')) +
      '<div class="small muted">Notez bien votre identifiant et votre mot de passe : personne d’autre ne les connaît.</div>' +
      '<div class="row"><button class="btn" type="submit"' + (A.busy ? ' disabled' : '') + '>' + (A.busy ? 'Envoi au serveur…' : 'Créer mon compte et démarrer') + '</button>' + btn('acc-retour', 'Retour', 'ghost') + '</div></form></div>';
  }
  const conf = LIC.serveurConfigure();
  return '<div class="center"><form class="card login stack" data-form="acc-code">' + enteteSol('Gestion microfinance et tontine') + err +
    (conf ? '<div>Saisissez le <strong>code de licence</strong> remis par votre fournisseur. Sur le téléphone d’un collecteur, c’est le même code que celui du bureau.</div>' +
      field('Code de licence', 'acode', inp('acode', 'code', A.code || '', 'placeholder="SOL-XXXXXXXXXX" autocomplete="off" style="text-transform:uppercase"')) +
      '<button class="btn block" type="submit"' + (A.busy ? ' disabled' : '') + '>' + (A.busy ? 'Vérification…' : 'Activer') + '</button>'
      : '<div class="small muted">Cette version n’est pas encore reliée à un serveur.</div>') +
    '<button type="button" class="linkbtn" data-act="acc-demo">Essayer en démonstration (sans serveur)</button></form></div>';
}

// --- Changer de code de licence : écran caché, ouvert en cliquant sur le logo de l'écran de connexion ---
function licChgView() {
  const C = S.licChg, err = S.err ? '<div class="err">' + esc(S.err) + '</div>' : '';
  return '<div class="center"><form class="card login stack" data-form="lic-chg">' + enteteSol('Code de licence') + err +
    '<div class="small muted">Saisissez le code de licence de la structure. Si c’est un autre code que celui de cet appareil, SOLIDOR récupère les données de cette structure.</div>' +
    field('Code de licence', 'lccode', inp('lccode', 'code', C.code || '', 'placeholder="SOL-XXXXXXXXXX" autocomplete="off" style="text-transform:uppercase"')) +
    '<div class="row"><button class="btn" type="submit"' + (C.busy ? ' disabled' : '') + '>' + (C.busy ? 'Vérification…' : 'Valider') + '</button>' + btn('lic-chg-annuler', 'Annuler', 'ghost') + '</div></form></div>';
}

// --- Licence suspendue, inconnue ou sans contact depuis trop longtemps ---
function verrouView() {
  const e = LIC.etat(), l = LIC.get() || {};
  const titre = e === 'bloque' ? 'Accès suspendu' : e === 'inconnu' ? 'Licence non reconnue' : 'Connexion au serveur nécessaire';
  const txt = e === 'bloque' ? 'L’accès de cette structure est suspendu' + (l.motif ? ' : ' + esc(l.motif) : '') + '. Contactez votre fournisseur. Vos données restent intactes sur cet appareil.'
    : e === 'inconnu' ? 'Le code de licence de cet appareil n’existe plus sur le serveur. Contactez votre fournisseur.'
    : 'Cet appareil n’a pas pu joindre le serveur depuis plus de ' + GRACE_JOURS + ' jours. Connectez-le à internet puis cliquez sur « Réessayer ». Vos données restent intactes.';
  return carteCentre(enteteSol(esc(l.nom || '')) + '<h2 style="margin:0">' + titre + '</h2><div>' + txt + '</div>' + (S.err ? '<div class="err">' + esc(S.err) + '</div>' : '') +
    '<div class="row">' + btn('lic-retry', 'Réessayer') + btn('lic-change', 'Changer de code de licence', 'ghost') + '</div>');
}

// --- Mot de passe oublié ---
function oubliView() {
  const O = S.oubli, err = S.err ? '<div class="err">' + esc(S.err) + '</div>' : '';
  if (O.etape === 'code') return '<div class="center"><form class="card login stack" data-form="oubli-code">' + enteteSol(esc(DB.settings.nom)) + '<h2 style="margin:0">Nouveau mot de passe</h2>' +
    '<div class="ok small">Un code à 6 chiffres a été envoyé à ' + esc(O.masque) + '. Il est valable 10 minutes.</div>' + err +
    field('Code reçu par e-mail', 'ocode', inp('ocode', 'code', '', 'inputmode="numeric" maxlength="6" autocomplete="one-time-code"')) +
    field('Nouveau mot de passe', 'onp', pwd('onp', 'pass', 'autocomplete="new-password"')) + field('Confirmer le mot de passe', 'onp2', pwd('onp2', 'pass2', 'autocomplete="new-password"')) +
    '<button class="btn block" type="submit"' + (O.busy ? ' disabled' : '') + '>Valider</button><div class="row between">' + btn('oubli-renvoi', 'Renvoyer un code', 'ghost small') + btn('oubli-fin', 'Retour à la connexion', 'ghost small') + '</div></form></div>';
  return '<div class="center"><form class="card login stack" data-form="oubli-id">' + enteteSol(esc(DB.settings.nom)) + '<h2 style="margin:0">Mot de passe oublié</h2>' +
    '<div class="small muted">Saisissez votre identifiant : un code sera envoyé à l’adresse e-mail de votre compte.</div>' + err +
    field('Identifiant', 'oid', inp('oid', 'login', O.login || '', 'autocomplete="username"')) +
    '<button class="btn block" type="submit"' + (O.busy ? ' disabled' : '') + '>' + (O.busy ? 'Envoi…' : 'Recevoir un code') + '</button>' + btn('oubli-fin', 'Retour à la connexion', 'ghost') + '</form></div>';
}
const masquerEmail = e => { const [u, d] = String(e).split('@'); return (u.length <= 2 ? u[0] + '*' : u.slice(0, 2) + '***' + u.slice(-1)) + '@' + d; };

// --- Paramétrage › Serveur ---
function serveurView() {
  const e = LIC.etat(), l = LIC.get() || {};
  if (e === 'demo') return '<div class="card stack" style="max-width:760px"><h2>Mode démonstration</h2><div>Cet appareil fonctionne seul, sans serveur : rien n’est partagé avec les téléphones des collecteurs, et l’e-mail n’est pas disponible.</div>' +
    (LIC.serveurConfigure() ? '<div class="row">' + btn('lic-quitter-demo', 'Activer une licence') + '</div><div class="small muted">Les données de démonstration ne sont pas envoyées : à l’activation, vous choisirez de partir d’une base vide.</div>' : '<div class="small muted">Cette version n’est pas encore reliée à un serveur.</div>') + '</div>';
  const [t, c] = SYNC.texte();
  return '<div class="card stack" style="max-width:760px"><h2>Serveur et synchronisation</h2><div class="kv"><span>Structure</span><strong>' + esc(l.nom || DB.settings.nom) + '</strong><span>Code de licence</span><span>' + esc(l.code) + '</span>' +
    '<span>État</span><span style="color:' + c.replace('#8FD3A8', '#1E7A45').replace('#E7A06A', '#A33A0F').replace('#E7C66A', '#6B4A0E') + '">' + esc(t) + '</span><span>Modifications en attente</span><span>' + SYNC.enAttente() + '</span>' +
    '<span>Dernier contact</span><span>' + (l.dernierContact ? new Date(l.dernierContact).toLocaleString('fr-FR') : '—') + '</span></div>' +
    (SYNC.erreur ? '<div class="small neg">' + esc(SYNC.erreur) + '</div>' : '') +
    '<div class="small muted">Chaque modification part au serveur quelques secondes après l’enregistrement, et les autres appareils la reçoivent dans les 30 secondes. Sans internet, l’application continue de fonctionner et envoie tout au retour de la connexion.</div>' +
    '<div class="row">' + btn('sync-go', 'Synchroniser maintenant') + (can('parametres', 'supprimer') ? btn('lic-detacher', 'Détacher cet appareil', 'ghost') : '') + '</div></div>';
}

// --- Paramétrage › Messages (e-mail et WhatsApp) ---
function messagesView() {
  const s = DB.settings, w = MSG.waEtat || {};
  let wa;
  if (!MSG.waDispo()) wa = '<div class="muted">La liaison WhatsApp se fait depuis le logiciel PC. Sur téléphone, les reçus s’envoient en un clic avec le lien WhatsApp.</div>';
  else {
    wa = '<div class="row between"><div><strong>État : </strong><span class="' + (w.pret ? 'okc' : '') + '">' + esc(w.etat || 'Non connecté') + '</span>' + (w.numero ? ' · numéro lié : +' + esc(w.numero) : '') + (w.attente ? ' · ' + w.attente + ' message(s) en attente' : '') + '</div></div>' +
      (w.erreur ? '<div class="err small">' + esc(w.erreur) + '</div>' : '') +
      (w.qr ? '<div class="row" style="align-items:center"><img src="' + w.qr + '" alt="QR code WhatsApp" class="qrimg"><div class="small">Sur le téléphone : WhatsApp › Paramètres › <strong>Appareils connectés</strong> › Connecter un appareil, puis scannez ce code.</div></div>' : '') +
      (w.code ? '<div class="stack" style="gap:6px"><div class="wacode">' + esc(w.code) + '</div><div class="small">Sur le téléphone : WhatsApp › Appareils connectés › Connecter un appareil › <strong>Connecter avec le numéro de téléphone</strong>, puis saisissez ce code.</div></div>' : '') +
      (w.pret ? '<div class="row">' + btn('wa-test', 'Envoyer un message d’essai', 'ghost') + btn('wa-off', 'Déconnecter / changer de numéro', 'ghost') + '</div>'
        : '<div class="row">' + btn('wa-qr', 'Lier avec un QR code') + field('ou avec le numéro', 'wanum', inp('wanum', 'wanum', '', 'inputmode="tel" placeholder="90 12 34 56"')) + btn('wa-num', 'Lier avec le numéro', 'ghost') + btn('wa-reset', 'Réinitialiser la liaison', 'ghost') + '</div>') +
      '<div class="small muted">Utilisez de préférence un numéro WhatsApp propre à la structure. Les envois sont espacés de quelques secondes pour éviter que WhatsApp ne limite le numéro.</div>';
  }
  return '<form class="card stack" data-form="msg-params" style="max-width:900px"><h2>E-mail</h2>' +
    (MSG.emailPossible() ? '' : '<div class="small muted">L’envoi d’e-mails passe par le serveur : il fonctionne dès que l’appareil est activé avec une licence.</div>') +
    field('E-mail de la structure (les réponses des membres y arrivent)', 'msem', inp('msem', 'email', s.email, 'type="email" placeholder="contact@structure.com"')) +
    field('Lien de la version téléphone (Netlify), envoyé avec les accès du personnel', 'mslien', inp('mslien', 'lienTelephone', s.lienTelephone || '', 'placeholder="https://….netlify.app"')) +
    field('Lien de l’espace client (imprimé en QR code sur la dernière page du carnet). Laissez vide tant qu’il n’existe pas.', 'mslc', inp('mslc', 'lienClient', s.lienClient || '', 'placeholder="https://…"')) +
    '<label class="check"><input type="checkbox" name="envoiAuto"' + (s.envoiAuto ? ' checked' : '') + '> Envoyer automatiquement le reçu au membre après chaque opération (cotisation, paiement, cagnotte), selon le canal choisi dans sa fiche</label>' +
    '<div class="row"><button class="btn" type="submit">Enregistrer</button>' + (MSG.emailPossible() ? btn('mail-test', 'Envoyer un e-mail d’essai', 'ghost') : '') + '</div></form>' +
    '<div class="card stack" style="max-width:900px"><h2>WhatsApp Web</h2>' + wa + '</div>';
}

// ---- Actions de ces écrans ----
Object.assign(Click, {
  'acc-demo': () => { ls.set(DEMO_KEY, true); load(); go({ acc: { etape: 'code' } }); },
  'acc-retour': () => go({ acc: { etape: 'code', code: S.acc.code } }),
  'lic-logo': () => go({ licChg: {}, err: '', msg: '' }),
  'lic-chg-annuler': () => go({ licChg: null, err: '' }),
  'lic-retry': async () => {
    const l = LIC.get(); if (!l) return go();
    try { const r = await serveur('sol_ping', { p_code: l.code, p_version: VERSION_ENVOI() }); l.statut = r.statut; l.motif = r.motif || ''; if (r.statut === 'actif') l.dernierContact = Date.now(); LIC.set(l); if (r.statut === 'actif') SYNC.demarrer(); go({ msg: r.statut === 'actif' ? 'Connexion rétablie.' : '' }); }
    catch (e) { fail('Toujours pas de connexion au serveur.'); }
  },
  'lic-change': () => { if (!confirmOr('Changer de code de licence ? Les données de cet appareil seront remplacées par celles de la nouvelle licence.', () => Click['lic-change']())) return; quitterLicence(); go({ acc: { etape: 'code' }, page: null }); },
  'lic-quitter-demo': () => { if (!confirmOr('Quitter la démonstration et activer une licence ?', () => Click['lic-quitter-demo']())) return; ls.del(DEMO_KEY); SESSION.del('mf_user'); go({ acc: { etape: 'code' }, page: null }); },
  'lic-detacher': () => {
    if (!guard('parametres', 'supprimer')) return;
    const n = SYNC.enAttente();
    if (!confirmOr('Détacher cet appareil du serveur ? Il faudra saisir de nouveau le code de licence.' + (n ? ' Attention : ' + n + ' modification(s) ne sont pas encore parties au serveur et seront perdues.' : ''), () => Click['lic-detacher']())) return;
    quitterLicence(); go({ acc: { etape: 'code' }, page: null });
  },
  'sync-go': async () => { SYNC.reperer(); await SYNC.lancer(true); keepInputs = true; render(); toast(SYNC.texte()[0], SYNC.etat === 'ok'); },
  oubli: () => go({ oubli: { etape: 'id', login: (document.getElementById('llog') || {}).value || '' } }),
  'oubli-fin': () => go({ oubli: null }),
  'oubli-renvoi': () => go({ oubli: { etape: 'id', login: S.oubli.login } }),
  'mail-test': async () => {
    if (!DB.settings.email) return fail('Saisissez et enregistrez d’abord l’e-mail de la structure.');
    toast('Envoi de l’e-mail d’essai…', true);
    const r = await MSG.email(DB.settings.email, 'E-mail d’essai SOLIDOR', 'Bonjour,\nCet e-mail confirme que les envois de ' + DB.settings.nom + ' fonctionnent.\nSOLIDOR');
    toast(r.ok ? 'E-mail d’essai envoyé à ' + DB.settings.email + '.' : 'Échec : ' + r.raison, r.ok);
  },
  'wa-qr': () => { window.solidorWA.connecter('').then(e => { MSG.waEtat = e; keepInputs = true; render(); }); },
  'wa-num': () => { const n = (document.getElementById('wanum') || {}).value || ''; if (String(n).replace(/\D/g, '').length < 8) return fail('Saisissez le numéro WhatsApp de la structure.'); window.solidorWA.connecter(n).then(e => { MSG.waEtat = e; keepInputs = true; render(); }); },
  'wa-off': () => { if (!confirmOr('Déconnecter WhatsApp ? Vous pourrez lier un autre numéro.', () => Click['wa-off']())) return; window.solidorWA.deconnecter().then(e => { MSG.waEtat = e; audit('WhatsApp déconnecté'); save(); render(); }); },
  'wa-reset': () => { window.solidorWA.reinitialiser().then(e => { MSG.waEtat = e; render(); }); },
  'wa-test': async () => {
    const u = me(); const tel = (u && u.telephone) || (MSG.waEtat && MSG.waEtat.numero);
    const r = await MSG.wa(tel, 'Message d’essai de ' + DB.settings.nom + ' (SOLIDOR) : la liaison WhatsApp fonctionne.');
    toast(r.ok ? 'Message d’essai envoyé au numéro lié.' : 'Échec : ' + r.raison, r.ok);
  }
});

Object.assign(Submit, {
  'acc-code': async f => {
    S.acc = { etape: 'code', code: (f.code || '').trim().toUpperCase(), busy: true }; S.err = ''; render();
    const r = await activerLicence(f.code);
    if (!r.ok) { S.acc.busy = false; return fail(r.message); }
    if (r.nb > 0) {
      go({ acc: { etape: 'recup', code: r.code, nom: r.nom, nb: r.nb } });
      try { await recupererTout(r.code, r.nom); SYNC.demarrer(); go({ acc: { etape: 'code' }, page: null, msg: '' }); }
      catch (e) { quitterLicence(); load(); go({ acc: { etape: 'code', code: r.code }, err: 'La récupération a échoué (' + (e.message || e) + '). Vérifiez internet et réessayez.' }); }
    } else go({ acc: { etape: 'premier', code: r.code, nom: r.nom } });
  },
  'lic-chg': async f => {
    const code = (f.code || '').trim().toUpperCase(), l = LIC.get() || {};
    S.licChg = { code }; S.err = '';
    if (!code) return fail('Saisissez le code de licence.');
    if (l.code && code === l.code) return go({ licChg: null, msg: 'C’est déjà le code de licence de cet appareil.' });
    S.licChg.busy = true; render();
    if (LIC.etat() !== 'aucune' && LIC.etat() !== 'demo') { try { SYNC.reperer(); await SYNC.lancer(true); } catch (e) {} if (SYNC.enAttente()) { S.licChg.busy = false; return fail(SYNC.enAttente() + ' modification(s) de cet appareil ne sont pas encore parties au serveur. Connectez-vous à internet et réessayez : sinon elles seraient perdues.'); } }
    const r = await activerLicence(code);
    S.licChg.busy = false;
    if (!r.ok) return fail(r.message);
    const go2 = () => { quitterLicence(); ls.del(DEMO_KEY); S.licChg = null; Submit['acc-code']({ code }); };
    if (confirmOr('Passer cet appareil sur la licence ' + code + ' (' + r.nom + ') ? Les données de la licence actuelle restent sur le serveur.', go2)) go2();
  },
  'acc-premier': async f => {
    S.acc.f = { structure: f.structure, prenom: f.prenom, nom: f.nom, login: f.login, email: f.email };
    f.login = (f.login || '').trim();
    if (!(f.prenom || '').trim() || !(f.nom || '').trim() || !f.login) return fail('Prénom, nom et identifiant obligatoires.');
    if (f.login.length < 3 || /\s/.test(f.login)) return fail('Identifiant : 3 caractères minimum, sans espace.');
    if ((f.pass || '').length < 6) return fail('Mot de passe : 6 caractères minimum.');
    if (f.pass !== f.pass2) return fail('Les deux mots de passe ne sont pas identiques.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((f.email || '').trim())) return fail('Indiquez une adresse e-mail valide : elle sert si vous oubliez le mot de passe.');
    const garder = false;
    S.acc.busy = true; keepInputs = true; render();
    try {
      await demarrerStructure(S.acc.code, S.acc.nom, f, garder); SYNC.demarrer();
      const adm = DB.users.find(x => x.login === f.login); if (adm) SESSION.set('mf_user', adm.id);
      go({ acc: { etape: 'code' }, page: adm ? 'assistant' : null, msg: 'Structure activée. Vous êtes le directeur. Vos accès : identifiant « ' + f.login + ' » et le mot de passe que vous venez de choisir (e-mail : ' + f.email.trim() + '). Notez-les bien.' });
    }
    catch (e) { S.acc.busy = false; fail('L’envoi au serveur a échoué (' + (e.message || e) + '). Vérifiez internet puis réessayez.'); }
  },
  'oubli-id': async f => {
    const login = (f.login || '').trim(); S.oubli.login = login;
    if (LIC.etat() !== 'actif') return fail('En démonstration, demandez à l’administrateur de changer votre mot de passe (Utilisateurs › Modifier).');
    const u = DB.users.find(x => x.login === login && x.actif);
    if (!u) return fail('Identifiant inconnu sur cet appareil.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(u.email || '')) return fail('Aucune adresse e-mail n’est enregistrée pour ce compte. Demandez à l’administrateur de changer votre mot de passe.');
    S.oubli.busy = true; render();
    const r = await fonctionServeur('code-email', { action: 'envoyer', code_licence: LIC.get().code, email: u.email });
    S.oubli.busy = false;
    if (!r.ok) return fail(r.message || 'L’e-mail n’a pas pu être envoyé.');
    go({ oubli: { etape: 'code', login, uid: u.id, email: u.email, masque: masquerEmail(u.email) } });
  },
  'oubli-code': async f => {
    const O = S.oubli; const code = String(f.code || '').replace(/\D/g, '');
    if (code.length !== 6) return fail('Le code contient 6 chiffres.');
    if ((f.pass || '').length < 6) return fail('Mot de passe : 6 caractères minimum.');
    if (f.pass !== f.pass2) return fail('Les deux mots de passe ne sont pas identiques.');
    O.busy = true; keepInputs = true; render();
    const r = await fonctionServeur('code-email', { action: 'verifier', code_licence: LIC.get().code, email: O.email, code });
    O.busy = false;
    if (!r.ok) return fail(r.message || 'Code refusé.');
    const u = DB.users.find(x => x.id === O.uid); setPass(u, f.pass);
    DB.journal.unshift({ id: uid('j'), at: nowISO(), user: u.prenom + ' ' + u.nom, action: 'Mot de passe réinitialisé par code e-mail' });
    save(); go({ oubli: null, msg: 'Mot de passe changé. Connectez-vous avec le nouveau mot de passe.' });
  },
  'msg-params': f => {
    if (!guard('parametres', 'modifier')) return;
    const em = (f.email || '').trim(); if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return fail('Adresse e-mail invalide.');
    DB.settings.email = em; DB.settings.envoiAuto = !!f.envoiAuto; DB.settings.lienTelephone = (f.lienTelephone || '').trim(); DB.settings.lienClient = (f.lienClient || '').trim(); audit('Réglages des messages modifiés'); done('Réglages des messages enregistrés.');
  }
});
