// ===== Rapports › Financement : les données de SOLIDOR utiles pour une demande de financement =====
// Rien de nouveau à saisir : tout vient des données déjà enregistrées. Chiffres non certifiés.

function finPeriode() {
  const k = S.f.finp || '12m', t = today(), y = +t.slice(0, 4);
  if (k === 'annee') return { k, du: y + '-01-01', au: t, nom: 'année ' + y };
  if (k === 'anprec') return { k, du: (y - 1) + '-01-01', au: (y - 1) + '-12-31', nom: 'année ' + (y - 1) };
  return { k, du: addDays(ajoutMois(t, -12, +t.slice(8, 10)), 1), au: t, nom: '12 derniers mois' };
}
function finMois(P) { const out = []; let m = P.du.slice(0, 7); while (m <= P.au.slice(0, 7) && out.length < 36) { out.push(m); m = ajoutMois(m + '-01', 1, 1).slice(0, 7); } return out; }
const moisCourt = m => (MOIS_C ? MOIS_C[+m.slice(5, 7) - 1] : m.slice(5, 7)) + ' ' + m.slice(2, 4);
const dans = (d, P) => d && d >= P.du && d <= P.au;
const pct = (a, b) => b ? (Math.round(a / b * 1000) / 10).toString().replace('.', ',') + ' %' : '0 %';

function finDonnees(P) {
  const s = DB.settings, M = finMois(P), Ad = DB.adherents, U = DB.users.filter(u => u.actif !== false);
  // 1. Structure
  const parRole = {}; U.forEach(u => { const l = (MODELES[u.modele] || {}).label || u.poste || 'Autre'; parRole[l] = (parRole[l] || 0) + 1; });
  const paies = (DB.paies || []).filter(p => p.payeLe && dans(p.mois + '-15', P)), moisPayes = new Set(paies.map(p => p.mois)).size;
  const masse = moisPayes ? Math.round(paies.reduce((x, p) => x + (p.net || 0), 0) / moisPayes) : U.reduce((x, u) => x + ((u.paie && +u.paie.base) || 0), 0);
  const debut = [Ad.map(a => a.dateAdhesion || a.ouverture), DB.cotisations.map(c => c.date)].flat().filter(Boolean).sort()[0];
  const S1 = [['Nom', s.nom + (s.sigle ? ' (' + s.sigle + ')' : '')], ['Contacts', s.contacts || '—'], ['Activité enregistrée dans SOLIDOR depuis', debut ? fdate(debut) : '—'], ['Personnel actif', U.length + ' personne(s)']]
    .concat(Object.keys(parRole).map(k => ['· ' + k, String(parRole[k])]), [['Masse salariale (moyenne par mois)', money(masse)]]);
  // 2. Clients
  const H = Ad.filter(a => sexe(a) === 'H').length, F = Ad.length - H, il30 = daysAgo(30);
  const actifs = new Set(DB.cotisations.filter(c => c.date >= il30).map(c => c.adherentId)).size;
  const nouv = Ad.filter(a => dans(a.dateAdhesion || a.ouverture, P)).length, ton = Ad.filter(a => a.typeCompte === 'tontine').length;
  const parCat = {}; Ad.forEach(a => { const c = a.categorie || 'Sans catégorie'; parCat[c] = (parCat[c] || 0) + 1; });
  const S2 = [['Clients inscrits', String(Ad.length)], ['Femmes', F + ' (' + pct(F, Ad.length) + ')'], ['Hommes', H + ' (' + pct(H, Ad.length) + ')'], ['Clients actifs (cotisé ces 30 derniers jours)', actifs + ' (' + pct(actifs, Ad.length) + ')'], ['Nouveaux clients sur la période', String(nouv)], ['Compte complet / tontine seule', (Ad.length - ton) + ' / ' + ton]]
    .concat(Object.keys(parCat).sort((a, b) => parCat[b] - parCat[a]).map(k => ['· ' + k, String(parCat[k])]));
  // 3. Épargne et collecte
  const cotP = DB.cotisations.filter(c => dans(c.date, P) && !c.reprise), ep = cotP.filter(c => !c.tontineId), tn = cotP.filter(c => c.tontineId);
  const collecte = ep.reduce((x, c) => x + c.montant, 0), retraits = DB.paiements.filter(p => dans(p.date, P)).reduce((x, p) => x + p.total, 0);
  const C = argentClients(), mises = commissionsPeriode(P.du, P.au);
  const parMoisCol = M.map(m => ep.filter(c => c.date.slice(0, 7) === m).reduce((x, c) => x + c.montant, 0));
  const cols = moduleOn('collecte') ? collecteurs().map(u => { const col = cotP.filter(c => c.collecteurId === u.id).reduce((x, c) => x + c.montant, 0), ver = DB.ops.filter(o => o.origine && o.origine.m === 'versement' && o.origine.id === u.id && o.sens === 'sortie' && dans(o.date, P)).reduce((x, o) => x + o.montant, 0); return [u.prenom + ' ' + u.nom, col, ver]; }).filter(x => x[1] || x[2]) : [];
  const S3 = [['Épargne collectée sur la période', money(collecte)], ['Moyenne par mois', money(Math.round(collecte / Math.max(1, M.length)))], ['Cotisations de tontine sur la période', money(tn.reduce((x, c) => x + c.montant, 0))], ['Retraits des clients sur la période', money(retraits)], ['Mises gagnées par la structure (1re mise de chaque cycle)', money(mises)], ['Sections annuelles (tontine alimentaire…) : solde des clients', money(C.carte || 0)], ['Argent des clients aujourd’hui (épargne, sections, garanties, tontines)', money(C.total)]]
    .concat(cols.map(([n, c, v]) => ['· Collecteur ' + n + ' : collecté / versé', money(c) + ' / ' + money(v)]));
  // 4. Prêts
  const P4 = DB.prets || [], acc = P4.filter(p => dans(p.date, P)), enc = P4.filter(p => p.statut !== 'solde').map(p => [p, etatPret(p)]);
  const cap = enc.reduce((x, [, e]) => x + e.capRestant, 0), c30 = enc.filter(([, e]) => e.jours > 30).reduce((x, [, e]) => x + e.capRestant, 0), retard = enc.filter(([, e]) => e.retard > 0).length;
  const opsP = k => DB.ops.filter(o => o.categorie === k && o.sens === 'entree' && dans(o.date, P)).reduce((x, o) => x + o.montant, 0);
  const prevu = P4.reduce((x, p) => x + p.echeances.filter(e => dans(e.date, P) && e.date <= today()).reduce((y, e) => y + e.capital + e.interet, 0), 0);
  const recu = P4.reduce((x, p) => x + p.echeances.filter(e => dans(e.date, P) && e.date <= today()).reduce((y, e) => y + Math.min(e.pC + e.pI, e.capital + e.interet), 0), 0);
  const S4 = [['Prêts accordés sur la période', acc.length + ' · ' + money(acc.reduce((x, p) => x + p.montant, 0))], ['Prêts en cours aujourd’hui', String(enc.length)], ['Encours (capital restant dû)', money(cap)], ['Prêts en retard', String(retard)], ['PAR 30 (encours en retard de plus de 30 jours)', pct(c30, cap)], ['Taux de remboursement (échues de la période)', pct(recu, prevu)], ['Remboursements de capital encaissés', money(opsP('pret_capital'))], ['Intérêts encaissés', money(opsP('pret_interet'))], ['Pénalités encaissées', money(opsP('pret_penalite'))], ['Frais de dossier encaissés', money(opsP('frais_dossier'))]]
    .concat(produits().map(x => ['· Produit « ' + x.nom + ' »', (x.methode === 'fixe' ? 'taux fixe' : 'dégressif') + (x.taux != null ? ' · ' + String(x.taux).replace('.', ',') + ' % / mois' : '')]));
  // 5. Résultats
  const G = gainsPeriode(P.du, P.au), X = situation(), GM = M.map(m => gainsPeriode(m + '-01', m + '-31'));
  const S5 = [['Gains de la période', money(G.sg)], ['Dépenses de la période', money(G.sd)], ['Bénéfice de la période', money(G.benef)]]
    .concat(Object.keys(G.g).map(k => ['· Gain : ' + libPoste(k), money(G.g[k])]), Object.keys(G.dep).map(k => ['· Dépense : ' + libPoste(k), money(G.dep[k])]),
      [['Soldes des caisses et de la banque aujourd’hui', money(X.caisses)], ['Argent disponible pour la structure aujourd’hui', money(X.dispo)], ['Valeur totale de la structure (caisses + prêts dehors − dû aux clients)', money(X.valeur)]]);
  return { M, sections: [['1. La structure', S1], ['2. Les clients', S2], ['3. Épargne et collecte', S3], ['4. Les prêts', S4], ['5. Résultats financiers', S5]], parMoisCol, GM, cols, enc, cap, c30, sexe: [['Femmes', F, C_ACC], ['Hommes', H, C_2]] };
}

function financementVue() {
  const P = finPeriode(), D = finDonnees(P), s = DB.settings;
  const table = rows => '<div class="tablebox"><table><tbody>' + rows.map(([l, v]) => '<tr><td' + (l.startsWith('· ') ? ' class="small muted" style="padding-left:22px"' : '') + '>' + esc(l.replace(/^· /, '')) + '</td><td class="r"><b>' + esc(v) + '</b></td></tr>').join('') + '</tbody></table></div>';
  const lab = D.M.map(moisCourt), sec = (i, extra) => '<div class="card stack fin-sec"><h2 style="margin:0">' + esc(D.sections[i][0]) + '</h2>' + (extra || '') + table(D.sections[i][1]) + '</div>';
  return '<form class="card row noprint" data-form="finp" style="align-items:flex-end;gap:10px">' + field('Période', 'finp', '<select id="finp" name="finp" data-change="finp">' + opt('12m', '12 derniers mois', P.k) + opt('annee', 'Cette année', P.k) + opt('anprec', 'L’année dernière', P.k) + '</select>') +
      '<span style="flex:1"></span>' + btn('print', '📄 Dossier PDF (avec graphiques)') + btn('exp', '📊 Excel', 'ghost', ' data-k="financement" data-f="xlsx"') + '</form>' +
    '<div class="card stack"><div class="row" style="align-items:center">' + logoTag() + '<div><h1 style="margin:0;font-size:22px">' + esc(s.nom) + ' · données pour une demande de financement</h1><div class="small muted">Période : ' + esc(P.nom) + ' (du ' + fdate(P.du) + ' au ' + fdate(P.au) + ') · édité le ' + fdate(today()) + '</div></div></div>' +
      '<div class="note small">Données issues de SOLIDOR au ' + fdate(today()) + ', calculées à partir des opérations enregistrées. Elles ne sont pas certifiées. Les documents officiels (statuts, agrément, RCCM, états financiers certifiés, garanties) sont à joindre à part.</div></div>' +
    sec(0) +
    sec(1, '<div class="row nowrap" style="align-items:center;gap:14px">' + svgDonut(D.sexe, String(DB.adherents.length), 'clients') + legende(D.sexe) + '</div>') +
    sec(2, '<div><div class="small muted">Épargne collectée par mois</div>' + svgLigne(D.parMoisCol, lab) + '</div>' + (D.cols.length ? '<div><div class="small muted">Collecté par collecteur sur la période</div>' + svgHBarres(D.cols.map(x => [x[0], x[1]]), C_ACC) + '</div>' : '')) +
    sec(3, D.enc.length ? '<div class="row nowrap" style="align-items:center;gap:14px">' + svgDonut([['À jour', D.enc.filter(([, e]) => !e.retard).length, C_ACC], ['1 à 30 jours de retard', D.enc.filter(([, e]) => e.retard && e.jours <= 30).length, C_OR], ['Plus de 30 jours', D.enc.filter(([, e]) => e.jours > 30).length, C_R]], String(D.enc.length), 'prêts') + legende([['À jour', D.enc.filter(([, e]) => !e.retard).length, C_ACC], ['1 à 30 jours de retard', D.enc.filter(([, e]) => e.retard && e.jours <= 30).length, C_OR], ['Plus de 30 jours', D.enc.filter(([, e]) => e.jours > 30).length, C_R]]) + '</div>' : '') +
    sec(4, '<div><div class="small muted">Gains et dépenses par mois</div>' + svgBarresGD(D.GM.map(x => x.sg), D.GM.map(x => x.sd), lab) + '</div>');
}

EXPORTS.financement = () => {
  const P = finPeriode(), D = finDonnees(P), rows = [];
  D.sections.forEach(([t, L]) => L.forEach(([l, v]) => rows.push([t, l.replace(/^· /, '   '), v])));
  D.M.forEach((m, i) => rows.push(['Épargne collectée par mois', moisCourt(m), money(D.parMoisCol[i])]));
  D.M.forEach((m, i) => rows.push(['Gains / dépenses par mois', moisCourt(m), money(D.GM[i].sg) + ' / ' + money(D.GM[i].sd)]));
  return { m: 'tableau', name: 'donnees_financement', titre: DB.settings.nom + ' · données pour un financement (' + P.nom + ', non certifiées)', money: [], cols: ['Partie', 'Indicateur', 'Valeur'], rows };
};
Object.assign(Change, { finp: el => { S.f.finp = el.value; render(); } });
