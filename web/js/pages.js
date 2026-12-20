// SOLIDOR 0.5 · fenêtres et actions des pages refaites (adhérents, tontines, collecte, trésorerie)

function pagesModal(m) {
  if (m.type === 'adh-plus') {
    const a = adh(m.id);
    return '<div class="stack"><div class="row nowrap" style="align-items:center">' + adhPhoto(a, 'lg') + '<div><h2 style="margin:0">' + esc(a.nom + ' ' + a.prenom) + '</h2><div class="muted">' + esc(a.matricule) + ' · ' + esc(a.categorie) + ' · épargne ' + money(epargneSolde(a.id)) + '</div></div></div>' +
      '<div class="menu">' + btn('adh-fiche', '🪪 Voir la fiche complète', 'ghost', ' data-id="' + a.id + '"') +
      (can('adherents', 'modifier') ? btn('adh-edit', '✏️ Modifier', 'ghost', ' data-id="' + a.id + '"') : '') +
      (can('cotisations', 'ajouter') ? btn('adh-cotiser', '💰 Saisir une cotisation', 'ghost', ' data-id="' + a.id + '"') : '') +
      btn('adh-ecrire', '✉️ Écrire', 'ghost', ' data-id="' + a.id + '"') +
      btn('exp', '📄 Relevé PDF', 'ghost', ' data-k="releve" data-f="pdf" data-id="' + a.id + '"') + btn('exp', '📊 Relevé Excel', 'ghost', ' data-k="releve" data-f="xlsx" data-id="' + a.id + '"') +
      (can('adherents', 'supprimer') ? btn('adh-del', '🗑 Supprimer', 'ghost danger', ' data-id="' + a.id + '"') : '') + '</div>' + btn('modal-close', 'Fermer', 'ghost') + '</div>';
  }
  if (m.type === 'adh-ecrire') {
    const dest = m.ids.map(adh).filter(Boolean), un = dest.length === 1 ? dest[0] : null;
    return '<form class="stack" data-form="adh-ecrire"><h2>Écrire à ' + esc(un ? un.prenom + ' ' + un.nom : dest.length + ' adhérents') + '</h2>' +
      '<textarea name="message" rows="6" style="height:auto;padding:10px" placeholder="Votre message…">' + esc(m.texte || '') + '</textarea>' +
      '<div class="row">' + field('Envoyer par', 'aecan', '<select id="aecan" name="canal">' + opt('', 'Le canal choisi par chaque membre', '') + opt('whatsapp', 'WhatsApp', '') + opt('email', 'E-mail', '') + opt('les2', 'WhatsApp et e-mail', '') + '</select>', 'grow') + '</div>' +
      (!MSG.waPret() ? '<div class="small muted">WhatsApp n’est pas lié sur cet appareil : ' + (un ? 'le message s’ouvrira dans WhatsApp.' : 'seuls les e-mails partiront. Liez WhatsApp dans Paramètres › Messages et WhatsApp pour un envoi groupé.') + '</div>' : '') +
      '<div class="row"><button class="btn" type="submit">Envoyer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  if (m.type === 'col-verser') {
    const c = DB.users.find(u => u.id === m.id), r = collecteJour(c.id, today());
    return '<form class="stack" data-form="col-verse"><h2>Versement de ' + esc(c.prenom + ' ' + c.nom) + '</h2><div class="muted">Aujourd’hui : collecté ' + money(r.collecte) + ', déjà versé ' + money(r.verse) + '.</div><input type="hidden" name="col" value="' + c.id + '">' +
      '<div class="row">' + field('Montant remis', 'cvm', inp('cvm', 'montant', m.montant || '', 'inputmode="numeric"')) + field('Date', 'cvd', '<input id="cvd" name="date" type="date" value="' + today() + '">') + field('Vers le compte', 'cvc', '<select id="cvc" name="compteId">' + compteOptions('k1', x => !x.terrain) + '</select>', 'grow') + '</div>' +
      '<div class="row"><button class="btn" type="submit">Enregistrer le versement</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  }
  return '';
}

function texteTontine(t, relance) {
  const tours = tontineTours(t), nx = tours.find(x => !x.remise);
  if (relance) return DB.settings.nom + '\nBonjour, votre cotisation pour la tontine « ' + t.nom + ' » (' + money(t.part) + ') n’est pas encore réglée. Merci de passer au bureau ou de la remettre à votre collecteur.';
  return DB.settings.nom + '\nTontine « ' + t.nom + ' »' + (nx ? ' : le tour ' + nx.numero + ' est prévu le ' + fdate(nx.date) + ', cagnotte ' + money(nx.montant) + ' pour ' + adhName(nx.beneficiaireId) + '.' : ' : tous les tours sont versés.') + '\nPart de chacun : ' + money(t.part) + '.';
}

Object.assign(Click, {
  couleur: el => { if (!guard('parametres', 'modifier')) return; DB.settings.couleur = el.dataset.c; document.documentElement.style.setProperty('--accent', el.dataset.c); audit('Couleur de la structure changée'); done('Couleur enregistrée.'); },
  'adh-plus': el => go({ modal: { type: 'adh-plus', id: el.dataset.id } }),
  'adh-ecrire': el => go({ modal: { type: 'adh-ecrire', ids: [el.dataset.id] } }),
  'adh-ecrire-tous': () => go({ modal: { type: 'adh-ecrire', ids: adherentsList().map(a => a.id) } }),
  'adh-releve': el => ouvrirFiche(el.dataset.id, 'carnet'),
  'adh-cotiser': el => { S.modal = null; ouvrirFiche(el.dataset.id, 'carnet'); },
  'ton-prevenir': el => { const t = DB.tontines.find(x => x.id === el.dataset.id); go({ modal: { type: 'adh-ecrire', ids: t.membres.slice(), texte: texteTontine(t) } }); },
  'ton-relancer': el => { const t = DB.tontines.find(x => x.id === el.dataset.id); const cur = tontineTours(t).filter(y => y.date <= today()).length || 1;
    go({ modal: { type: 'adh-ecrire', ids: t.membres.filter(m => tontineCotise(t.id, m) < cur * t.part), texte: texteTontine(t, true) } }); },
  'col-verser': el => go({ modal: { type: 'col-verser', id: el.dataset.id, montant: el.dataset.m } }),
  'col-voir': el => { S.tab.collecte = 'tournee'; go({ colId: el.dataset.id, lastTour: null }); }
});
Object.assign(Change, {
  'mod-toggle': el => { if (!guard('parametres', 'modifier')) return; DB.settings.modules[el.dataset.k] = el.checked; DB.settings.modulesOk = true; audit('Module ' + el.dataset.k + (el.checked ? ' activé' : ' désactivé')); done(el.checked ? 'Module activé.' : 'Module désactivé.'); },
  couleur: el => Click.couleur({ dataset: { c: el.value } }),
  'adh-filtre': el => { const f = el.form; go({ q: { cat: f.cat.value, col: f.col ? f.col.value : '', val: f.val.value } }); },
  'bilan-mois': el => { S.f.bmois = el.value; render(); }
});
Object.assign(Submit, {
  'adh-search': f => go({ q: { cat: f.cat || '', col: f.col || '', val: f.val || '' } }),
  'bilan-mois': f => { S.f.bmois = f.mois; render(); },
  'adh-ecrire': async f => {
    const msg = (f.message || '').trim(); if (!msg) return fail('Écrivez un message.');
    const dest = S.modal.ids.map(adh).filter(Boolean);
    if (dest.length === 1 && !MSG.waPret() && (f.canal || dest[0].canal || 'whatsapp') === 'whatsapp' && dest[0].telephone) { window.open(waLink(dest[0].telephone, msg), '_blank'); go({ modal: null }); return; }
    go({ modal: null }); toast('Envoi en cours…', true);
    let ok = 0, ko = 0; for (const a of dest) { const r = await MSG.versMembre(a, 'Message de ' + DB.settings.nom, msg, null, f.canal || null); r.ok ? ok++ : ko++; }
    audit('Message aux adhérents (' + dest.length + ' destinataire(s))'); save();
    toast(ok + ' envoyé(s)' + (ko ? ', ' + ko + ' non parti(s)' : '') + '.', ok > 0);
  }
});

// Saisie rapide : choix de l'adhérent sans redessiner la page
const Input = {
  'cot-adh': el => {
    const v = el.value, f = el.form; const a = DB.adherents.find(x => (x.nom + ' ' + x.prenom + ' · ' + x.matricule) === v) || DB.adherents.find(x => x.matricule.toLowerCase() === v.trim().toLowerCase());
    S.f.cadh = a ? a.id : ''; f.adherentId.value = S.f.cadh;
    const info = document.getElementById('cadhinfo');
    if (info) info.innerHTML = a ? 'Solde actuel de ' + esc(a.prenom) + ' : <b>' + money(epargneSolde(a.id)) + '</b>' + (DB.settings.envoiAuto && (a.canal || 'whatsapp') !== 'aucun' ? ' · reçu envoyé automatiquement' : '') : '<span class="muted">Choisissez l’adhérent dans la liste qui s’affiche en tapant son nom.</span>';
    const sel = f.tontineId; if (sel) sel.innerHTML = opt('', 'Épargne', '') + DB.tontines.filter(x => !tontineTerminee(x) && (!a || x.membres.includes(a.id))).map(x => opt(x.id, 'Tontine : ' + x.nom, '')).join('');
  }
};
