// ===== Historique des saisies d'un collecteur (onglet « Mon historique ») =====
// Filtré par période (aujourd'hui par défaut), par client (liste déroulante), par type et par état.
// Une ligne repliée par jour ; 10 saisies au plus par jour, puis « Voir les autres ».
const heureDe = (r, p) => { if (r.at) return r.at.slice(11, 16); const ms = parseInt(String(r.id).slice(p, -5), 36); if (!ms || ms < 1.6e12) return ''; const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function histF() { S.h = S.h || { per: 'jour', du: today(), au: today(), client: '', type: '', etat: '', ouverts: {}, plus: {} }; return S.h; }
function histBornes() { const h = histF(), t = today();
  if (h.per === 'hier') return [daysAgo(1), daysAgo(1)]; if (h.per === '7') return [daysAgo(6), t]; if (h.per === 'mois') return [t.slice(0, 8) + '01', t];
  if (h.per === 'dates') return [h.du || t, h.au || t]; return [t, t]; }
function histLignes(colId) {
  const [du, au] = histBornes(), h = histF(), out = [], dans = d => d >= du && d <= au;
  const etat = r => cotEncaissee(r) ? 'remis' : 'chez';
  DB.cotisations.forEach(c => { if (c.collecteurId === colId && !c.reprise && dans(c.date)) out.push({ k: 'cotisation', id: c.id, r: c, d: c.date, h: heureDe(c, 1), aid: c.adherentId, type: 'tontine', lib: 'Tontine journalière', m: c.montant, e: etat(c) }); });
  (DB.carte || []).forEach(x => { if (x.collecteurId === colId && x.sens === 'depot' && !x.part && !x.reprise && dans(x.date)) { const s = sectionDe(x.sectionId); out.push({ k: 'carte', id: x.id, r: x, d: x.date, h: heureDe(x, 2), aid: x.adherentId, type: 'autre', lib: s ? s.nom : 'Autre tontine', m: x.montant, e: etat(x) }); } });
  (DB.epargnes || []).forEach(x => { if (x.collecteurId === colId && x.sens === 'depot' && dans(x.date)) out.push({ k: 'epargne', id: x.id, r: x, d: x.date, h: heureDe(x, 2), aid: x.adherentId, type: 'epargne', lib: 'Dépôt sur le compte épargne', m: x.montant, e: etat(x) }); });
  (DB.remboursements || []).forEach(x => { if (x.origine === 'collecte:' + colId && dans(x.date)) { const p = (DB.prets || []).find(z => z.id === x.pretId); out.push({ k: 'pret', id: x.id, r: x, d: x.date, h: heureDe(x, 2), aid: x.adherentId, type: 'pret', lib: 'Remboursement du prêt' + (p ? ' ' + p.numero : ''), m: x.montant, e: 'pret' }); } });
  annulations().forEach(a => { if (a.kind === 'fusion' || a.kind === 'import') return; const L = (a.lignes || [])[0]; if (!L || L.row.collecteurId !== colId || !dans(a.date)) return;
    out.push({ k: a.kind, id: a.id, r: L.row, d: a.date, h: heureDe(L.row, L.t === 'cotisations' ? 1 : 2), aid: a.adherentId, type: L.t === 'carte' ? 'autre' : L.t === 'epargnes' ? 'epargne' : 'tontine', lib: a.libelle, m: a.montant, e: 'annule', motif: a.motif, par: a.userId }); });
  return out.filter(x => (!h.client || x.aid === h.client) && (!h.type || x.type === h.type) && (!h.etat || x.e === h.etat)).sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h));
}
const ETAT_H = { chez: ['chez moi', 'o'], remis: ['remis au bureau', 'g'], annule: ['annulé', 'r'], pret: ['prêt', ''] };
function historiqueVue(colId, isCol) {
  const h = histF(), L = histLignes(colId), [du, au] = histBornes(), t = today();
  const clients = DB.adherents.filter(a => a.collecteurId === colId || L.some(x => x.aid === a.id));
  const chip = (k, l) => '<button type="button" class="chip' + (h.per === k ? ' on' : '') + '" data-act="h-per" data-k="' + k + '">' + l + '</button>';
  const cl = h.client ? adh(h.client) : null;
  const filtres = '<div class="stack hfiltres noprint">' + (isCol ? '' : field('Collecteur', 'hcol', '<select id="hcol" data-change="col-pick">' + collecteurs().map(c => opt(c.id, c.prenom + ' ' + c.nom, colId)).join('') + '</select>')) +
    '<div class="chips">' + chip('jour', 'Aujourd’hui') + chip('hier', 'Hier') + chip('7', '7 jours') + chip('mois', 'Ce mois') + chip('dates', '📅 Dates…') + '</div>' +
    (h.per === 'dates' ? '<div class="row"><input type="date" data-change="h-du" value="' + du + '" aria-label="Du"><input type="date" data-change="h-au" value="' + au + '" aria-label="Au"></div>' : '') +
    '<div class="row nowrap"><input id="hcli" list="hcli-l" data-change="h-cli" placeholder="🔍 Client : tapez un nom ou un matricule" value="' + (cl ? esc(cl.nom + ' ' + cl.prenom + ' (' + cl.matricule + ')') : '') + '" class="grow"><datalist id="hcli-l">' + clients.map(a => '<option value="' + esc(a.nom + ' ' + a.prenom + ' (' + a.matricule + ')') + '">').join('') + '</datalist>' + (cl ? btn('h-cli0', '✕', 'ghost small', ' aria-label="Tous les clients"') : '') + '</div>' +
    '<div class="row"><select data-change="h-type" class="grow" aria-label="Type">' + opt('', 'Tout : tontine, épargne, prêts, autres tontines', h.type) + opt('tontine', 'Tontine journalière', h.type) + opt('epargne', 'Épargne', h.type) + opt('pret', 'Prêts', h.type) + opt('autre', 'Autres tontines', h.type) + '</select>' +
    '<select data-change="h-etat" class="grow" aria-label="État">' + opt('', 'Tous les états', h.etat) + opt('chez', isCol ? 'Encore chez moi' : 'Encore chez le collecteur', h.etat) + opt('remis', 'Remis au bureau', h.etat) + opt('annule', 'Annulés', h.etat) + '</select></div></div>';
  const ok = L.filter(x => x.e !== 'annule'), tot = ok.reduce((s, x) => s + x.m, 0), chez = ok.filter(x => x.e === 'chez').reduce((s, x) => s + x.m, 0);
  const res = kpis([[String(ok.length), 'saisie(s)'], [money(tot), 'collecté', 'g'], [money(chez), isCol ? 'encore chez moi' : 'encore chez le collecteur', chez ? 'o' : '']]);
  const jours = []; for (let d = au; d >= du && jours.length < 62; d = addDays(d, -1)) jours.push(d);
  const parJour = {}; L.forEach(x => (parJour[x.d] = parJour[x.d] || []).push(x));
  const nomJour = d => (d === t ? 'Aujourd’hui, ' : d === daysAgo(1) ? 'Hier, ' : '') + jourLong(d);
  const premier = jours.find(d => parJour[d]);
  const blocs = jours.filter(d => parJour[d] || jours.length <= 7).map(d => {
    const X = parJour[d] || [], somme = X.filter(x => x.e !== 'annule').reduce((s, x) => s + x.m, 0), ouvert = h.ouverts[d] != null ? h.ouverts[d] : d === premier;
    if (!X.length) return '<div class="hjour vide"><span><b>' + nomJour(d) + '</b> <small>· aucune saisie</small></span><span>—</span></div>';
    const max = h.plus[d] ? X.length : 10;
    const lignes = X.slice(0, max).map(x => { const a = adh(x.aid), et = ETAT_H[x.e];
      const act = x.k === 'cotisation' ? 'data-act="cot-recu" data-id="' + x.id + '"' : x.k === 'epargne' && x.e !== 'annule' ? 'data-act="ep-recu" data-id="' + x.id + '"' : a ? 'data-act="adh-fiche" data-id="' + a.id + '"' : '';
      return '<div class="hl' + (x.e === 'annule' ? ' barre' : '') + '"><span class="hh">' + (x.h || '') + '</span><button type="button" class="hm linkbtn" ' + (x.e === 'annule' ? (a ? 'data-act="adh-fiche" data-id="' + a.id + '"' : '') : act) + '><b>' + esc(a ? a.nom + ' ' + a.prenom : '—') + '</b><small>' + esc(x.lib) + '</small></button><span class="hmt">' + (x.e === 'annule' ? '<s>' + money(x.m) + '</s>' : money(x.m)) + '</span>' +
        '<span class="he">' + (et[1] || x.e !== 'pret' ? tag(et[0] + (x.motif ? ' · ' + esc(x.motif) : ''), et[1]) : '') + (x.e === 'chez' && peutAnnulerLigne(x.k, x.r) ? ' ' + btnAnnuler(x.k, x.id, x.r) : '') + '</span></div>'; }).join('');
    return '<div class="hjour' + (ouvert ? ' ouvert' : '') + '"><button type="button" class="hjt" data-act="h-jour" data-d="' + d + '"><span><b>' + nomJour(d) + '</b> <small>· ' + X.length + ' saisie(s)</small></span><span>' + money(somme) + (ouvert ? ' ▾' : ' ▸') + '</span></button>' +
      (ouvert ? lignes + (X.length > max ? btn('h-plus', 'Voir les ' + (X.length - max) + ' autres', 'ghost block', ' data-d="' + d + '"') : '') : '') + '</div>';
  }).join('');
  return filtres + res + (blocs || '<div class="card muted">Aucune saisie sur cette période.</div>') + '<div class="row noprint">' + btn('exp', 'Excel', 'ghost', ' data-k="historique" data-f="xlsx" data-col="' + colId + '"') + btn('exp', 'PDF', 'ghost', ' data-k="historique" data-f="pdf" data-col="' + colId + '"') + '</div>';
}
Object.assign(Click, {
  'h-per': el => { const h = histF(); h.per = el.dataset.k; h.ouverts = {}; h.plus = {}; if (h.per === 'dates' && !h.du) { h.du = daysAgo(6); h.au = today(); } render(); },
  'h-jour': el => { const h = histF(), d = el.dataset.d, b = el.closest('.hjour'); h.ouverts[d] = !(b && b.classList.contains('ouvert')); keepInputs = true; render(); },
  'h-plus': el => { histF().plus[el.dataset.d] = true; keepInputs = true; render(); },
  'h-cli0': () => { histF().client = ''; render(); }
});
Object.assign(Change, {
  'h-du': el => { histF().du = el.value; render(); }, 'h-au': el => { histF().au = el.value; render(); },
  'h-type': el => { histF().type = el.value; render(); }, 'h-etat': el => { histF().etat = el.value; render(); },
  'h-cli': el => { const m = String(el.value).match(/\(([^()]+)\)\s*$/), a = m ? DB.adherents.find(x => x.matricule === m[1].trim()) : null; histF().client = a ? a.id : ''; if (!a && el.value) return; render(); }
});
EXPORTS.historique = () => { const u = me(), col = (u.modele === 'collecteur' || seulementSiens(u)) ? u.id : (S.colId || (collecteurs()[0] || {}).id), [du, au] = histBornes();
  return { m: 'collecte', name: 'historique_' + du + '_' + au, titre: 'Historique des saisies de ' + userName(col) + ' du ' + fdate(du) + ' au ' + fdate(au), money: [4], total: true,
    cols: ['Date', 'Heure', 'Client', 'Opération', 'Montant', 'État'], rows: histLignes(col).map(x => [fdate(x.d), x.h, adhName(x.aid), x.lib, x.e === 'annule' ? 0 : x.m, ETAT_H[x.e][0] + (x.motif ? ' (' + x.motif + ')' : '')]) }; };
