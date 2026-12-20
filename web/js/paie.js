// SOLIDOR 0.7 · Rémunération et paie du personnel
// Gain de la structure = première mise de chaque cycle (ou le % choisi). Il est partagé entre la structure et la personne
// qui suit le client. Le partage, les salaires de base (0 possible) et les avances sont réglés par la structure.

const paieSet = () => DB.settings.paie || (DB.settings.paie = { part: null });
const partDe = u => (u.paie && u.paie.part != null && u.paie.part !== '') ? +u.paie.part : (paieSet().part != null && paieSet().part !== '' ? +paieSet().part : null);
const moisLib = m => MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
// Gains (commissions) des clients d'une personne pour un mois : le cycle compte dans le mois où le client a payé sa première mise
function gainsClient(a, mois) {
  const e = ep(); if (e.commission === 'aucune') return 0;
  const L = epargneLignes(a.id).filter(c => !c.reprise && cotEncaissee(c));
  if (e.commission === 'pct') return Math.round(L.filter(c => c.date.slice(0, 7) === mois).reduce((s, c) => s + c.montant, 0) * (+e.pct || 0) / 100);
  const parCycle = {}; L.forEach(c => { const n = nLigne(a, c); (parCycle[n] = parCycle[n] || []).push(c); });
  let g = 0; Object.keys(parCycle).forEach(n => { const l = parCycle[n].sort((x, y) => x.date.localeCompare(y.date)); if (l[0].date.slice(0, 7) !== mois) return;
    g += commissionDe(a, +n, l.reduce((s, c) => s + c.montant, 0)); });
  return g;
}
function lignePaie(u, mois) {
  const fig = (DB.paies || []).find(p => p.mois === mois && p.userId === u.id);
  if (fig) return Object.assign({}, fig, { figee: true });
  const clients = DB.adherents.filter(a => a.collecteurId === u.id), gainsT = clients.reduce((s, a) => s + gainsClient(a, mois), 0), gainsS = typeof gainsSections === 'function' ? clients.reduce((s, a) => s + gainsSections(a, mois), 0) : 0, gains = gainsT + gainsS;
  const pct = partDe(u), partS = typeof partAgentSections === 'function' ? clients.reduce((s, a) => s + partAgentSections(a, mois), 0) : 0, part = (pct == null ? 0 : Math.round(gainsT * pct / 100)) + partS, base = +((u.paie || {}).base || 0);
  const avances = (DB.avances || []).filter(x => x.userId === u.id && x.mois === mois).reduce((s, x) => s + x.montant, 0);
  return { userId: u.id, mois, clients: clients.length, gains, pct, part, base, avances, net: part + base - avances, figee: false };
}
const personnesPaie = () => DB.users.filter(u => u.actif && (u.modele === 'collecteur' || (u.paie && (u.paie.terrain || +u.paie.base > 0)) || DB.adherents.some(a => a.collecteurId === u.id)));
function paieView() {
  const mois = S.f.pmois || today().slice(0, 7), P = personnesPaie(), L = P.map(u => [u, lignePaie(u, mois)]), M = can('paie', 'modifier');
  const tot = k => L.reduce((s, [, l]) => s + (l[k] || 0), 0), part = paieSet().part, gainsTous = DB.adherents.reduce((s, a) => s + gainsClient(a, mois) + (typeof gainsSections === 'function' ? gainsSections(a, mois) : 0), 0);
  const valide = L.length && L.every(([, l]) => l.figee), paye = L.length && L.every(([, l]) => l.payeLe);
  const rows = L.map(([u, l]) => '<tr><td><b>' + esc(u.prenom + ' ' + u.nom) + '</b><div class="small muted">' + esc(u.titre || u.poste) + ' · ' + l.clients + ' client(s)</div></td><td class="r">' + money(l.gains) + '</td><td class="r">' + (l.pct == null ? '<span class="neg">à régler</span>' : String(l.pct).replace('.', ',') + ' % = ' + money(l.part)) + '</td><td class="r">' + money(l.base) + '</td><td class="r">' + (l.avances ? '− ' + money(l.avances) : '0') + '</td><td class="r"><b>' + money(l.net) + '</b></td><td>' + (l.payeLe ? tag('Payé le ' + fdate(l.payeLe), 'g') : l.figee ? tag('Validé', 'o') : tag('En cours')) + '</td></tr>').join('');
  const fin = mois === today().slice(0, 7) ? addDays(ajoutMois(mois + '-01', 1, 1), -1) : null;
  return head('Paie du personnel', '', moisLib(mois) + ' · calculée au fil des encaissements') +
    '<div class="row noprint">' + field('Mois', 'pmois', '<input id="pmois" type="month" value="' + mois + '" data-change="pmois">') + '<span style="flex:1"></span>' + (M ? btn('avance-new', '➕ Avance sur salaire', 'ghost') + btn('nav', '⚙️ Règles de partage', 'ghost', ' data-page="parametres" data-tab="remuneration"') : '') + '</div>' +
    '<div class="card stack"><div class="row between"><h2 style="margin:0">Règle de partage du gain (première mise de chaque cycle)</h2>' + (M ? btn('nav', 'Modifier', 'ghost small', ' data-page="parametres" data-tab="remuneration"') : '') + '</div><div class="row" style="align-items:center"><div class="kpi"><span>Part du collecteur</span><strong>' + (part == null || part === '' ? '— à régler' : String(part).replace('.', ',') + ' %') + '</strong></div><div class="big">→</div><div class="kpi"><span>Part de la structure (automatique)</span><strong>' + (part == null || part === '' ? '—' : String(100 - part).replace('.', ',') + ' %') + '</strong></div><div class="small muted" style="flex:1">Un autre % peut être mis pour une personne précise. Le salaire de base peut être 0 : la personne touche alors seulement sa part.</div></div></div>' +
    '<div class="card stack"><div class="row between"><h2 style="margin:0">Fiches du mois</h2>' + (paye ? tag('Payé', 'g') : valide ? tag('Validé · à payer', 'o') : tag(fin ? 'En cours · arrêtée le ' + fdate(fin) + ' au soir' : 'Non validée', 'o')) + '</div>' +
    '<div class="tablebox"><table class="tb"><thead><tr><th>Personne</th><th class="r">Gains du mois</th><th class="r">Part</th><th class="r">Salaire de base</th><th class="r">Avance retenue</th><th class="r">Net à payer</th><th>État</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="muted">Personne à payer. Réglez les salaires dans Paramètres › Rémunération.</td></tr>') + '</tbody><tfoot><tr><th>Total</th><th class="r">' + money(tot('gains')) + '</th><th class="r">' + money(tot('part')) + '</th><th class="r">' + money(tot('base')) + '</th><th class="r">' + (tot('avances') ? '− ' + money(tot('avances')) : '0') + '</th><th class="r">' + money(tot('net')) + '</th><th></th></tr></tfoot></table></div>' +
    '<div class="sum" style="max-width:560px"><span>Gains tontine du mois (tous les clients)</span><b>' + money(gainsTous) + '</b><span>Parts versées au personnel</span><b class="neg">− ' + money(tot('part')) + '</b><span class="hl"><b>Reste à la structure</b></span><b class="hl">' + money(gainsTous - tot('part')) + '</b></div>' +
    (M ? '<div class="row noprint" style="justify-content:flex-end">' + btn('paie-fiches', '🖨️ Fiches de paie', 'ghost') + (!valide ? btn('paie-valider', 'Valider la paie', 'ghost') : '') + (!paye ? '<form class="row" data-form="paie-payer" style="gap:8px">' + '<select name="compteId" style="width:auto">' + compteOptions('k1', c => !c.terrain) + '</select><button class="btn" type="submit">Payer depuis cette caisse</button></form>' : (estDirecteur() ? btn('paie-annuler', 'Annuler le paiement', 'ghost danger') : '')) + '</div>' : '') + '</div>' +
    (DB.avances.length ? '<h2>Avances sur salaire</h2><div class="tablebox"><table><thead><tr><th>Date</th><th>Personne</th><th>Montant</th><th>Retenue sur</th><th class="noprint"></th></tr></thead><tbody>' + DB.avances.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(x => '<tr><td>' + fdate(x.date) + '</td><td>' + esc(userName(x.userId)) + '</td><td>' + money(x.montant) + '</td><td>' + moisLib(x.mois) + '</td><td class="noprint">' + (M && !(DB.paies || []).some(p => p.mois === x.mois && p.userId === x.userId) ? btn('avance-del', 'Supprimer', 'ghost small', ' data-id="' + x.id + '"') : '') + '</td></tr>').join('') + '</tbody></table></div>' : '');
}
function remunerationVue() {
  const P = DB.users.filter(u => u.actif), part = paieSet().part;
  return '<form class="stack" data-form="remun-save"><div class="card stack" style="max-width:900px"><h2 style="margin:0">Partage du gain de la tontine</h2><div class="small muted">Le gain de la structure est la première mise de chaque cycle (voir Épargne et carnets). Il est partagé avec la personne qui suit le client. Remplissez la part du collecteur : celle de la structure se calcule toute seule.</div>' +
    '<div class="row" style="align-items:flex-end">' + field('Part du collecteur (%)', 'rpart', inp('rpart', 'part', part == null ? '' : String(part).replace('.', ','), 'inputmode="decimal" placeholder="ex. 60"')) + '<div class="big" style="padding-bottom:8px">→</div>' + field('Part de la structure (auto)', 'rstr', '<input id="rstr" value="' + (part == null || part === '' ? '' : String(100 - part).replace('.', ',') + ' %') + '" disabled>') + '</div></div>' +
    '<div class="card stack"><h2 style="margin:0">Salaires et parts par personne</h2><div class="small muted">Salaire de base : 0 si la personne touche seulement sa part. « Part » vide : la règle générale s’applique. Cochez « Va sur le terrain » pour un caissier qui suit aussi des clients : il pourra être choisi comme collecteur dans la fiche du client.</div>' +
    '<div class="tablebox"><table class="tb trs"><thead><tr><th>Personne</th><th>Poste</th><th>Salaire de base</th><th>Part (%) si différente</th><th>Va sur le terrain</th></tr></thead><tbody>' +
    P.map(u => '<tr><td><b>' + esc(u.prenom + ' ' + u.nom) + '</b></td><td>' + esc(u.titre || u.poste) + '</td><td><input name="base_' + u.id + '" value="' + ((u.paie || {}).base || 0) + '" inputmode="numeric"></td><td><input name="part_' + u.id + '" value="' + ((u.paie || {}).part == null ? '' : String(u.paie.part).replace('.', ',')) + '" inputmode="decimal" placeholder="règle générale"></td><td>' + (u.modele === 'collecteur' ? tag('Collecteur', 'g') : '<label class="check"><input type="checkbox" name="ter_' + u.id + '"' + ((u.paie || {}).terrain ? ' checked' : '') + '> Oui</label>') + '</td></tr>').join('') + '</tbody></table></div>' +
    '<button class="btn" type="submit" style="align-self:flex-start">Enregistrer</button></div></form>';
}
function paieModal(m) {
  if (m.type === 'avance') return '<form class="stack" data-form="avance-save"><h2>Avance sur salaire</h2><div class="row">' + field('Personne', 'avp', '<select id="avp" name="userId">' + DB.users.filter(u => u.actif).map(u => opt(u.id, u.prenom + ' ' + u.nom, '')).join('') + '</select>', 'grow') + field('Montant', 'avm', inp('avm', 'montant', '', 'inputmode="numeric"')) + '</div><div class="row">' + field('Date', 'avd', '<input id="avd" name="date" type="date" value="' + today() + '">') + field('Retenue sur la paie de', 'avmo', '<input id="avmo" name="mois" type="month" value="' + today().slice(0, 7) + '">') + field('Caisse', 'avc', '<select id="avc" name="compteId">' + compteOptions('k1', c => !c.terrain) + '</select>', 'grow') + '</div><div class="row"><button class="btn" type="submit">Enregistrer</button>' + btn('modal-close', 'Annuler', 'ghost') + '</div></form>';
  return '';
}
function fichesPaiePdf(mois) {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a5' }); let first = true;
  personnesPaie().forEach(u => { const l = lignePaie(u, mois); if (!first) doc.addPage(); first = false; let y = pdfHeader(doc, 'Fiche de paie · ' + moisLib(mois)) + 4;
    [['Nom', u.prenom + ' ' + u.nom], ['Matricule', u.matricule || ''], ['Poste', u.titre || u.poste], ['Clients suivis', String(l.clients)], ['Gains du mois (premières mises)', money(l.gains)], ['Part (' + (l.pct == null ? '—' : l.pct + ' %') + ')', money(l.part)], ['Salaire de base', money(l.base)], ['Avance retenue', l.avances ? '- ' + money(l.avances) : '0'], ['NET À PAYER', money(l.net)], ['Payé le', l.payeLe ? fdate(l.payeLe) : '']].forEach(([k, v], i) => { doc.setFont('helvetica', i === 8 ? 'bold' : 'normal'); doc.setFontSize(i === 8 ? 12 : 10); doc.setTextColor(i === 8 ? 20 : 90); doc.text(pdfTxt(k), 14, y); doc.setTextColor(20); doc.text(pdfTxt(v), 134, y, { align: 'right' }); y += i === 7 ? 10 : 7; });
    y += 14; doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(pdfTxt('Signature de l’employé'), 14, y); doc.text(pdfTxt('Pour la structure'), 95, y); });
  pdfFooter(doc); doc.save('fiches_de_paie_' + mois + '.pdf');
}
Object.assign(Click, {
  'avance-new': () => guard('paie', 'modifier') && go({ modal: { type: 'avance' } }),
  'avance-del': el => { if (!guard('paie', 'modifier')) return; const x = DB.avances.find(a => a.id === el.dataset.id); removeOpsOf('avance', x.id); DB.avances = DB.avances.filter(a => a.id !== x.id); audit('Avance supprimée : ' + userName(x.userId) + ' ' + money(x.montant)); done('Avance supprimée.'); },
  'paie-fiches': () => { try { fichesPaiePdf(S.f.pmois || today().slice(0, 7)); } catch (e) { fail('PDF impossible : ' + e.message); } },
  'paie-valider': () => { if (!guard('paie', 'modifier')) return; const mois = S.f.pmois || today().slice(0, 7); personnesPaie().forEach(u => { if (DB.paies.some(p => p.mois === mois && p.userId === u.id)) return; const l = lignePaie(u, mois); DB.paies.push(Object.assign({ id: 'paie-' + mois + '-' + u.id }, l, { figee: undefined, valideLe: today(), valideePar: me().id })); }); audit('Paie validée : ' + moisLib(mois)); done('Paie de ' + moisLib(mois) + ' validée : les montants sont figés.'); },
  'paie-annuler': () => { if (!estDirecteur()) return fail(DENIED); const mois = S.f.pmois || today().slice(0, 7); if (!confirmOr('Annuler le paiement de ' + moisLib(mois) + ' ? Les sorties de caisse seront supprimées.', () => Click['paie-annuler']())) return; DB.paies.filter(p => p.mois === mois).forEach(p => { removeOpsOf('paie', p.id); }); DB.paies = DB.paies.filter(p => p.mois !== mois); audit('Paiement de la paie annulé : ' + moisLib(mois)); done('Paiement annulé.'); }
});
Object.assign(Change, { pmois: el => { S.f.pmois = el.value; render(); } });
Object.assign(Submit, {
  'paie-payer': f => {
    if (!guard('paie', 'modifier')) return; const mois = S.f.pmois || today().slice(0, 7);
    Click['paie-valider'] && personnesPaie().forEach(u => { if (!DB.paies.some(p => p.mois === mois && p.userId === u.id)) DB.paies.push(Object.assign({ id: 'paie-' + mois + '-' + u.id }, lignePaie(u, mois), { figee: undefined, valideLe: today(), valideePar: me().id })); });
    const L = DB.paies.filter(p => p.mois === mois && !p.payeLe && p.net > 0), tot = L.reduce((s, p) => s + p.net, 0);
    if (!L.length) return fail('Rien à payer pour ' + moisLib(mois) + '.'); if (tot > soldeCompte(f.compteId)) return fail('Solde insuffisant dans « ' + compte(f.compteId).nom + ' » (' + money(soldeCompte(f.compteId)) + ').');
    if (!confirmOr('Payer ' + money(tot) + ' à ' + L.length + ' personne(s) depuis « ' + compte(f.compteId).nom + ' » ?', () => Submit['paie-payer'](f))) return;
    L.forEach(p => { addOp({ compteId: f.compteId, sens: 'sortie', montant: p.net, date: today(), libelle: 'Paie ' + moisLib(mois) + ' · ' + userName(p.userId), categorie: 'salaire', origine: { m: 'paie', id: p.id } }); p.payeLe = today(); p.compteId = f.compteId; });
    DB.paies.filter(p => p.mois === mois && !p.payeLe).forEach(p => { p.payeLe = today(); });
    audit('Paie payée : ' + moisLib(mois) + ' · ' + money(tot)); done('Paie de ' + moisLib(mois) + ' payée : ' + money(tot) + '.');
  },
  'avance-save': f => {
    if (!guard('paie', 'modifier')) return; const m = num(f.montant); if (m <= 0) return fail('Saisissez le montant.');
    if (m > soldeCompte(f.compteId)) return fail('Solde insuffisant dans « ' + compte(f.compteId).nom + ' ».');
    if (DB.paies.some(p => p.mois === f.mois && p.userId === f.userId)) return fail('La paie de ' + moisLib(f.mois) + ' est déjà validée pour cette personne : choisissez le mois suivant.');
    const x = { id: uid('av'), userId: f.userId, montant: m, date: f.date || today(), mois: f.mois || today().slice(0, 7), compteId: f.compteId, par: me().id }; DB.avances.push(x);
    addOp({ compteId: f.compteId, sens: 'sortie', montant: m, date: x.date, libelle: 'Avance sur salaire · ' + userName(x.userId), categorie: 'avance_salaire', origine: { m: 'avance', id: x.id } });
    audit('Avance sur salaire : ' + userName(x.userId) + ' ' + money(m)); done('Avance enregistrée : elle sera retenue sur la paie de ' + moisLib(x.mois) + '.', { modal: null });
  },
  'remun-save': f => {
    if (!guard('parametres', 'modifier')) return; const dec = v => v === '' || v == null ? null : (parseFloat(String(v).replace(',', '.')));
    const part = dec(f.part); if (part != null && (isNaN(part) || part < 0 || part > 100)) return fail('La part du collecteur doit être entre 0 et 100 %.');
    paieSet().part = part;
    DB.users.forEach(u => { if (f['base_' + u.id] == null) return; const pp = dec(f['part_' + u.id]); if (pp != null && (isNaN(pp) || pp < 0 || pp > 100)) return; u.paie = Object.assign(u.paie || {}, { base: num(f['base_' + u.id]), part: pp, terrain: u.modele === 'collecteur' ? true : !!f['ter_' + u.id] }); });
    audit('Règles de rémunération modifiées'); done('Règles de rémunération enregistrées.');
  }
});
