// SOLIDOR 0.7 · Tableau de bord général, situation de la structure, gains et dépenses
const POSTES = ['Loyer', 'Électricité et eau', 'Transport des collecteurs', 'Impression des carnets', 'Communication (crédit, internet)', 'Fournitures de bureau', 'Entretien', 'Impôts et taxes', 'Autre'];
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const C_ACC = 'var(--accent)', C_2 = '#8FC3A6', C_OR = '#D49A1E', C_R = '#C2410C', C_G = '#B8C2BC', C_B = '#4F7F9E';
const kf = v => Math.abs(v) >= 1e6 ? (Math.round(v / 1e5) / 10).toString().replace('.', ',') + ' M' : Math.abs(v) >= 1000 ? Math.round(v / 1000) + 'k' : String(Math.round(v));

// ---------- Calculs ----------
function soldeAu(d) { return DB.ops.filter(o => o.date <= d).reduce((s, o) => s + (o.sens === 'entree' ? o.montant : -o.montant), 0); }
function commissionsPeriode(du, au) { return DB.adherents.reduce((s, a) => s + commissionsDe(a, true).filter(p => p.date >= du && p.date <= au).reduce((x, p) => x + p.montant, 0), 0); }
function gainsPeriode(du, au) {
  const g = {}, dep = {}; if (commissionsPeriode(du, au)) g.commission = commissionsPeriode(du, au);
  DB.ops.filter(o => o.date >= du && o.date <= au && NATURE[o.categorie]).forEach(o => { const n = NATURE[o.categorie], k = o.categorie === 'autre_sortie' ? 'poste:' + (o.poste || 'Autres dépenses') : o.categorie === 'autre_entree' ? 'poste+:' + (o.poste || 'Autres entrées') : o.categorie;
    if (n === 'g' && o.sens === 'entree') g[k] = (g[k] || 0) + o.montant; else if (n === 'd' && o.sens === 'sortie') dep[k] = (dep[k] || 0) + o.montant; else if (n === 'g' && o.sens === 'sortie') g[k] = (g[k] || 0) - o.montant; });
  const sg = Object.values(g).reduce((a, b) => a + b, 0), sd = Object.values(dep).reduce((a, b) => a + b, 0);
  return { g, dep, sg, sd, benef: sg - sd };
}
const libPoste = k => k === 'commission' ? 'Commissions tontine (premières mises)' : k.startsWith('poste:') ? k.slice(6) : k.startsWith('poste+:') ? k.slice(7) : CATS[k] || k;
function argentClients() {
  const ep = DB.adherents.reduce((s, a) => s + soldes(a.id).total, 0);
  const gar = (DB.prets || []).filter(p => p.garantie && ['retenue', 'depot'].includes(p.garantie.type) && p.garantie.statut === 'bloquee').reduce((s, p) => s + p.garantie.montant - (p.garantie.utilise || 0), 0);
  const ton = DB.tontines.reduce((s, t) => s + t.membres.reduce((x, m) => x + Math.max(0, tontineCotise(t.id, m) - tontineRecu(t.id, m)), 0), 0);
  const carte = typeof totalCarte === 'function' ? totalCarte() : 0;
  return { ep, gar, ton, carte, total: ep + gar + ton + carte };
}
function situation() {
  const caisses = soldeTotal(), C = argentClients(), mois = today().slice(0, 7);
  const paieDue = moduleOn('paie') ? personnesPaie().map(u => lignePaie(u, mois)).filter(l => !l.payeLe).reduce((s, l) => s + Math.max(0, l.net), 0) : 0;
  const PE = (DB.prets || []).filter(p => p.statut !== 'solde').map(p => [p, etatPret(p)]), dehors = PE.reduce((s, [, e]) => s + e.capRestant, 0);
  const intAvenir = PE.reduce((s, [, e]) => s + e.intRestant, 0), intRetard = PE.reduce((s, [p]) => s + p.echeances.filter(e => e.date < today()).reduce((x, e) => x + e.interet - e.pI, 0), 0);
  let comAvenir = 0; const parMois = {};
  PE.forEach(([p]) => p.echeances.forEach(e => { const r = e.interet - e.pI; if (r > 0) { const m = (e.date < today() ? today() : e.date).slice(0, 7); parMois[m] = (parMois[m] || 0) + r; } }));
  const an = today().slice(0, 4) + '-01-01', G = gainsPeriode(mois + '-01', today()), GA = gainsPeriode(an, today());
  return { caisses, clients: C, paieDue, dispo: caisses - C.total - paieDue, benefMois: G.benef, benefAn: GA.benef, intAvenir, intRetard, comAvenir, avenir: intAvenir + comAvenir, parMois, dehors, valeur: caisses + dehors - C.total - paieDue };
}

// ---------- Graphiques (SVG dessinés à la main) ----------
function svgLigne(vals, labels, w, h) {
  w = w || 620; h = h || 210; if (!vals.length) return '';
  let mn = Math.min(...vals), mx = Math.max(...vals); if (mn === mx) { mn -= 1; mx += 1; } const pad = (mx - mn) * 0.08; mn -= pad; mx += pad; const n = vals.length;
  const X = i => 44 + (n === 1 ? (w - 64) / 2 : i * (w - 64) / (n - 1)), Y = v => h - 28 - (v - mn) / (mx - mn) * (h - 48);
  const pts = vals.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ');
  let s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Évolution">';
  for (let k = 0; k < 4; k++) { const v = mn + (mx - mn) * k / 3, y = Y(v); s += '<line x1="44" x2="' + (w - 16) + '" y1="' + y + '" y2="' + y + '" stroke="#E3E6E1"/><text x="38" y="' + (y + 4) + '" font-size="10" text-anchor="end" fill="#5B635F">' + kf(v) + '</text>'; }
  s += '<polygon points="44,' + (h - 28) + ' ' + pts + ' ' + X(n - 1) + ',' + (h - 28) + '" fill="' + C_ACC + '" opacity=".08"/><polyline points="' + pts + '" fill="none" stroke="' + C_ACC + '" stroke-width="2.5"/>';
  const step = Math.max(1, Math.ceil(n / 8)); labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) s += '<text x="' + X(i) + '" y="' + (h - 9) + '" font-size="10" text-anchor="middle" fill="#5B635F">' + esc(l) + '</text>'; });
  return s + '<circle cx="' + X(n - 1) + '" cy="' + Y(vals[n - 1]) + '" r="4" fill="' + C_ACC + '"/><text x="' + (X(n - 1) - 6) + '" y="' + (Y(vals[n - 1]) - 9) + '" font-size="11" text-anchor="end" font-weight="700" fill="' + C_ACC + '">' + kf(vals[n - 1]) + '</text></svg>';
}
function svgBarresGD(g, d, labels, w, h) {
  w = w || 620; h = h || 220; const mx = Math.max(1, ...g, ...d) * 1.1, n = g.length, bw = (w - 60) / n, Y = v => h - 28 - Math.max(0, v) / mx * (h - 50);
  let s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Gains et dépenses">';
  for (let k = 0; k < 4; k++) { const v = mx * k / 3, y = Y(v); s += '<line x1="44" x2="' + (w - 16) + '" y1="' + y + '" y2="' + y + '" stroke="#E3E6E1"/><text x="38" y="' + (y + 4) + '" font-size="10" text-anchor="end" fill="#5B635F">' + kf(v) + '</text>'; }
  const pts = []; for (let i = 0; i < n; i++) { const x = 44 + i * bw; s += '<rect x="' + (x + bw * .15) + '" y="' + Y(g[i]) + '" width="' + (bw * .33) + '" height="' + (h - 28 - Y(g[i])) + '" fill="' + C_ACC + '" rx="2"><title>Gains ' + esc(money(g[i])) + '</title></rect><rect x="' + (x + bw * .5) + '" y="' + Y(d[i]) + '" width="' + (bw * .33) + '" height="' + (h - 28 - Y(d[i])) + '" fill="' + C_G + '" rx="2"><title>Dépenses ' + esc(money(d[i])) + '</title></rect><text x="' + (x + bw / 2) + '" y="' + (h - 10) + '" font-size="10" text-anchor="middle" fill="#5B635F">' + esc(labels[i]) + '</text>'; pts.push((x + bw / 2).toFixed(1) + ',' + Y(g[i] - d[i]).toFixed(1)); }
  return s + '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + C_OR + '" stroke-width="2.2"/><g font-size="11" fill="#1B1F1D"><rect x="50" y="4" width="10" height="10" fill="' + C_ACC + '"/><text x="64" y="13">Gains</text><rect x="110" y="4" width="10" height="10" fill="' + C_G + '"/><text x="124" y="13">Dépenses</text><line x1="190" x2="206" y1="9" y2="9" stroke="' + C_OR + '" stroke-width="2.5"/><text x="210" y="13">Bénéfice</text></g></svg>';
}
function svgDonut(parts, centre, sous) {
  const tot = parts.reduce((s, p) => s + p[1], 0), r = 58, c = 85; let a = -Math.PI / 2, s = '<svg viewBox="0 0 170 170" width="160" role="img" aria-label="' + esc(sous) + '">';
  if (!tot) s += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" stroke="#E5DFD2" stroke-width="22" fill="none"/>';
  parts.filter(p => p[1] > 0).forEach(([, v, col]) => { const b = a + 2 * Math.PI * v / tot; if (v === tot) { s += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" stroke="' + col + '" stroke-width="22" fill="none"/>'; } else s += '<path d="M' + (c + r * Math.cos(a)).toFixed(1) + ',' + (c + r * Math.sin(a)).toFixed(1) + ' A' + r + ',' + r + ' 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + (c + r * Math.cos(b)).toFixed(1) + ',' + (c + r * Math.sin(b)).toFixed(1) + '" stroke="' + col + '" stroke-width="22" fill="none"/>'; a = b; });
  return s + '<text x="' + c + '" y="' + (c + 3) + '" text-anchor="middle" font-size="22" font-weight="700" fill="#16211C">' + esc(centre) + '</text><text x="' + c + '" y="' + (c + 21) + '" text-anchor="middle" font-size="11" fill="#5B635F">' + esc(sous) + '</text></svg>';
}
const legende = parts => { const tot = parts.reduce((s, p) => s + p[1], 0); return '<div class="legend">' + parts.map(([l, v, c]) => '<div class="lg"><i style="background:' + c + '"></i><span>' + esc(l) + '</span><b>' + v + '</b><span class="small muted" style="flex:none">' + (tot ? Math.round(v * 100 / tot) : 0) + ' %</span></div>').join('') + '</div>'; };
function svgHBarres(items, col, unite) {
  items = items.filter(x => x[1] > 0); if (!items.length) return '<div class="muted small">Rien sur la période.</div>';
  const mx = Math.max(...items.map(x => x[1])), w = 440, h = items.length * 32 + 4; let s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="Classement">';
  items.forEach(([l, v], i) => { const y = 4 + i * 32, L = (w - 250) * v / mx; s += '<text x="0" y="' + (y + 15) + '" font-size="12" fill="#1B1F1D">' + esc(l.length > 22 ? l.slice(0, 21) + '…' : l) + '</text><rect x="140" y="' + (y + 3) + '" width="' + Math.max(2, L) + '" height="16" rx="4" fill="' + col + '"/><text x="' + (146 + L) + '" y="' + (y + 16) + '" font-size="12" font-weight="700" fill="#1B1F1D">' + esc(unite === '' ? String(v) : money(v)) + '</text>'; });
  return s + '</svg>';
}
// Courbe de trésorerie selon la période choisie (par jour, ou par mois sur l'année)
function serieTresorerie(P) {
  const vals = [], labels = [];
  if (P.p === 'annee' || (P.p === 'dates' && joursEntre(P.du, P.au) > 62)) { let m = P.du.slice(0, 7); const fin = P.au.slice(0, 7); while (m <= fin && vals.length < 40) { const der = m === fin ? P.au : addDays(ajoutMois(m + '-01', 1, 1), -1); vals.push(soldeAu(der)); labels.push(MOIS_C[+m.slice(5, 7) - 1]); m = ajoutMois(m + '-01', 1, 1).slice(0, 7); } return { vals, labels, titre: 'par mois' }; }
  let du = P.du; if (P.p === 'jour' || joursEntre(P.du, P.au) < 6) du = addDays(P.au, -6);
  for (let d = du; d <= P.au; d = addDays(d, 1)) { vals.push(soldeAu(d)); labels.push(d.slice(8, 10) + '/' + d.slice(5, 7)); } return { vals, labels, titre: 'par jour' };
}

// ---------- Tableau de bord ----------
function dashView() {
  const u = me(), P = periode(), dir = u.modele === 'directeur' || can('tresorerie', 'voir');
  const et = etapesDemarrage(), faits = et.filter(e => e[1]).length;
  const assist = u.modele === 'directeur' && !DB.settings.assistantFait ? '<div class="todo noprint row between"><span><b>🚀 Nouveau dans SOLIDOR :</b> prêts, paie, gains et dépenses, clôture du jour. Réglez vos règles en quelques étapes.</span><span class="row">' + btn('nav', 'Ouvrir l’assistant', 'small', ' data-page="assistant"') + '<button class="linkbtn small" data-act="assistant-masquer">Plus tard</button></span></div>' : '';
  const demarrage = u.modele === 'directeur' && DB.settings.assistantFait && faits < et.length && !DB.settings.demarrageMasque ? '<div class="todo noprint"><div class="row between"><b>Pour bien démarrer : ' + faits + ' étape(s) sur ' + et.length + ' faite(s)</b><button class="linkbtn small" data-act="demarrage-masquer">Masquer</button></div><div>' + et.map(([l, ok, pg, tb]) => '<button class="ch' + (ok ? ' ok' : '') + '" data-act="nav" data-page="' + pg + '"' + (tb ? ' data-tab="' + tb + '"' : '') + '>' + (ok ? '✓ ' : '') + l + '</button>').join('') + '</div></div>' : '';
  const per = '<div class="pills noprint">' + [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année'], ['dates', '📅 Période choisie']].map(([k, l]) => '<button class="' + (P.p === k ? 'on' : '') + '" data-act="periode" data-p="' + k + '">' + l + '</button>').join('') +
    (P.p === 'dates' ? '<form class="row" data-form="periode-dates" style="gap:6px"><input type="date" name="du" value="' + P.du + '" style="height:34px;width:auto"><input type="date" name="au" value="' + P.au + '" style="height:34px;width:auto"><button class="btn small" type="submit">OK</button></form>' : '') +
    '<span style="flex:1"></span>' + expBtns('tableau', 'tableau') + btn('print', '📄 Rapport PDF avec graphiques', 'ghost small') + '</div>';
  const recherche = '<form class="dsearch noprint row nowrap" data-form="dash-search" style="gap:8px"><input name="q" value="' + esc(S.dq || '') + '" placeholder="🔍 Rechercher un adhérent : nom, matricule, téléphone… (puis Entrée)"><button type="button" class="btn ghost" data-act="scan" style="height:46px">📷 Scanner</button></form>' + (S.dq ? dashResultats() : '');
  const Ad = DB.adherents, H = Ad.filter(a => sexe(a) === 'H').length, F = Ad.length - H, il30 = daysAgo(30);
  const actifPret = a => (DB.prets || []).some(p => p.adherentId === a.id && p.statut !== 'solde');
  const actifs = Ad.filter(a => a.dateAdhesion >= il30 || DB.cotisations.some(c => c.adherentId === a.id && c.date >= il30) || actifPret(a)).length;
  const nouv = Ad.filter(a => a.dateAdhesion >= P.du && a.dateAdhesion <= P.au), nH = nouv.filter(a => sexe(a) === 'H').length;
  const prOn = moduleOn('prets') && can('prets', 'voir'), PE = prOn ? (DB.prets || []).filter(p => p.statut !== 'solde').map(p => [p, etatPret(p)]) : [];
  const capDehors = PE.reduce((s, [, e]) => s + e.capRestant, 0), intAtt = PE.reduce((s, [, e]) => s + e.intRestant, 0);
  const G = gainsPeriode(P.du, P.au), Cl = argentClients();
  const k = [dir ? [money(soldeTotal()), 'solde global (toutes caisses)', 'g'] : null, dir ? [money(Cl.total), 'argent des clients (épargne, tontine, garanties) : ce que la structure leur doit'] : null, prOn ? [money(capDehors), 'prêts en cours · ' + PE.length + ' prêt(s) · ' + money(intAtt) + ' d’intérêts attendus'] : null, dir ? [money(G.benef), 'bénéfice ' + P.nom + ' (' + money(G.sg) + ' gains − ' + money(G.sd) + ' dépenses)', G.benef < 0 ? 'r' : 'g'] : null, [String(Ad.length), 'clients inscrits · + ' + nouv.length + ' ' + P.nom + ' · ' + actifs + ' actifs · ' + (Ad.length - actifs) + ' inactifs']];
  // Situation de la structure (directeur et trésorerie seulement)
  let sit = '';
  if (dir) { const X = situation(), mois = Object.keys(X.parMois).sort().slice(0, 6), mxm = Math.max(1, ...mois.map(m => X.parMois[m]));
    const mini = '<svg viewBox="0 0 240 80" width="100%">' + mois.map((m, i) => { const bw = 240 / Math.max(4, mois.length), bh = 46 * X.parMois[m] / mxm, x = i * bw + bw * .18; return '<rect x="' + x + '" y="' + (62 - bh) + '" width="' + (bw * .64) + '" height="' + bh + '" rx="3" fill="' + C_2 + '"><title>' + esc(money(X.parMois[m])) + '</title></rect><text x="' + (x + bw * .32) + '" y="77" font-size="10" text-anchor="middle" fill="#5B635F">' + MOIS_C[+m.slice(5, 7) - 1] + '</text><text x="' + (x + bw * .32) + '" y="' + (58 - bh) + '" font-size="9" text-anchor="middle">' + kf(X.parMois[m]) + '</text>'; }).join('') + '</svg>';
    sit = '<div class="card stack sit"><div class="row between"><h2 style="margin:0">Situation de la structure · au ' + fdate(today()) + '</h2><span class="small muted">calculée automatiquement à partir des opérations</span></div><div class="grid4">' +
      '<div class="card soft stack" style="gap:6px"><span class="small muted">💼 Disponible pour la structure aujourd’hui</span><div class="big ' + (X.dispo < 0 ? 'neg' : 'okc') + '">' + money(X.dispo) + '</div><div class="sum small"><span>Caisses et banque</span><b>' + money(X.caisses) + '</b><span>− Argent des clients</span><b class="neg">− ' + money(X.clients.total) + '</b>' + (X.paieDue ? '<span>− Paie due</span><b class="neg">− ' + money(X.paieDue) + '</b>' : '') + '</div>' + (X.dispo < 0 ? '<div class="err small">L’argent des clients a été prêté : la structure ne pourrait pas tous les rembourser le même jour.</div>' : '') + '</div>' +
      '<div class="card soft stack" style="gap:6px"><span class="small muted">✅ Gains acquis (bénéfice)</span><div class="big">' + money(X.benefMois) + '</div><div class="small muted">ce mois-ci</div><div class="sum small"><span>Depuis janvier</span><b>' + money(X.benefAn) + '</b></div></div>' +
      '<div class="card soft stack" style="gap:6px"><span class="small muted">⏳ Gains à venir</span><div class="big">' + money(X.avenir) + '</div><div class="sum small"><span>Intérêts des prêts</span><b>' + money(X.intAvenir) + '</b><span>Commissions des cycles en cours</span><b>' + money(X.comAvenir) + '</b>' + (X.intRetard ? '<span>dont en retard</span><b class="neg">' + money(X.intRetard) + '</b>' : '') + '</div>' + (mois.length ? mini : '') + '</div>' +
      '<div class="card soft stack" style="gap:6px"><span class="small muted">🏛️ Valeur totale de la structure</span><div class="big">' + money(X.valeur) + '</div><div class="sum small"><span>Caisses + prêts dehors</span><b>' + money(X.caisses + X.dehors) + '</b><span>− Ce qu’elle doit</span><b class="neg">− ' + money(X.clients.total + X.paieDue) + '</b></div></div></div></div>'; }
  // Graphiques
  const T = serieTresorerie(P), mois12 = []; for (let i = 11; i >= 0; i--) mois12.push(ajoutMois(today().slice(0, 8) + '01', -i, 1).slice(0, 7));
  const GD = mois12.map(m => gainsPeriode(m + '-01', m + '-31'));
  const graph1 = dir ? '<div class="grid2 charts"><div class="card"><h2>Évolution de la trésorerie · ' + esc(P.nom) + ' (' + T.titre + ')</h2>' + svgLigne(T.vals, T.labels) + '</div><div class="card"><h2>Gains et dépenses · 12 derniers mois</h2>' + svgBarresGD(GD.map(x => x.sg), GD.map(x => x.sd), mois12.map(m => MOIS_C[+m.slice(5, 7) - 1])) + '</div></div>' : '';
  const sx = [['Femmes', F, C_ACC], ['Hommes', H, C_2]], ty = [['Tontine seule', Ad.filter(a => a.typeCompte === 'tontine').length, C_OR], ['Compte complet', Ad.filter(a => a.typeCompte !== 'tontine').length, C_ACC]];
  const sante = [['À jour', PE.filter(([, e]) => !e.retard).length, C_ACC], ['1 à 30 jours de retard', PE.filter(([, e]) => e.retard && e.jours <= 30).length, C_OR], ['Plus de 30 jours', PE.filter(([, e]) => e.jours > 30).length, C_R]];
  const echMois = (DB.prets || []).reduce((s, p) => s + p.echeances.filter(e => e.date >= P.du && e.date <= P.au && e.date <= today()).reduce((x, e) => x + e.capital + e.interet, 0), 0), payeMois = (DB.prets || []).reduce((s, p) => s + p.echeances.filter(e => e.date >= P.du && e.date <= P.au && e.date <= today()).reduce((x, e) => x + e.pC + e.pI, 0), 0);
  const par30 = capDehors ? Math.round(PE.filter(([, e]) => e.jours > 30).reduce((s, [, e]) => s + e.capRestant, 0) / capDehors * 1000) / 10 : 0;
  const graph2 = '<div class="grid3 charts"><div class="card"><h2>Clients par sexe</h2><div class="row nowrap" style="align-items:center;gap:14px">' + svgDonut(sx, String(Ad.length), 'clients') + legende(sx) + '</div>' + (nouv.length ? '<div class="small muted" style="margin-top:8px">' + nouv.length + ' nouveau(x) ' + esc(P.nom) + ' : ' + (nouv.length - nH) + ' femme(s), ' + nH + ' homme(s)</div>' : '') + '</div>' +
    '<div class="card"><h2>Clients par type</h2><div class="row nowrap" style="align-items:center;gap:14px">' + svgDonut(ty, String(Ad.length), 'clients') + legende(ty) + '</div></div>' +
    (prOn ? '<div class="card"><h2>Santé des prêts</h2><div class="row nowrap" style="align-items:center;gap:14px">' + svgDonut(sante, String(PE.length), 'prêts') + legende(sante) + '</div><div class="small muted" style="margin-top:8px">Taux de remboursement ' + esc(P.nom) + ' : ' + (echMois ? Math.round(payeMois / echMois * 100) : 100) + ' % · portefeuille à risque à 30 jours : ' + String(par30).replace('.', ',') + ' %</div></div>' : '') + '</div>';
  const colP = agentsTerrain().map(c => [c.prenom + ' ' + c.nom, DB.cotisations.filter(x => x.collecteurId === c.id && x.date >= P.du && x.date <= P.au).reduce((s, x) => s + x.montant, 0)]).sort((a, b) => b[1] - a[1]);
  const gT = Object.keys(G.g).map(kk => [libPoste(kk), G.g[kk]]).sort((a, b) => b[1] - a[1]);
  const graph3 = '<div class="grid3 charts">' + (moduleOn('collecte') ? '<div class="card"><h2>Collecte par collecteur · ' + esc(P.nom) + '</h2>' + svgHBarres(colP, C_ACC) + '</div>' : '') + (dir ? '<div class="card"><h2>Répartition par caisse</h2>' + svgHBarres(DB.comptes.filter(c => c.actif).map(c => [c.nom, soldeCompte(c.id)]), C_B) + '</div><div class="card"><h2>Gains par type · ' + esc(P.nom) + '</h2>' + svgHBarres(gT, C_OR) + '</div>' : '') + '</div>';
  // À faire
  const af = aFaire();
  if (prOn) { const rt = PE.filter(([, e]) => e.retard).length, auj = PE.filter(([, e]) => e.prochaine && e.prochaine.date === today()).length; if (rt) af.unshift(['⏰', rt + ' prêt(s) en retard', 'Voir', 'prets', 'retard', '']); if (auj) af.unshift(['🤝', auj + ' échéance(s) de prêt aujourd’hui', 'Voir', 'prets', 'liste', '']);
    if (estDirecteur()) pretsAGarantir().forEach(p => af.push(['🔒', 'Prêt ' + p.numero + ' (' + adhName(p.adherentId) + ') : ' + etatPret(p).jours + ' jours de retard, la garantie peut le solder', 'Ouvrir', 'prets', '', '', '', '', p.id])); }
  if (moduleOn('paie') && can('paie', 'modifier')) { const m = today().slice(0, 7), fin = addDays(ajoutMois(m + '-01', 1, 1), -1); if (joursEntre(today(), fin) <= 2 && !DB.paies.some(p => p.mois === m && p.payeLe)) af.push(['💵', 'Paie de ' + moisLib(m) + ' à valider et payer', 'Voir', 'paie', '', '']); }
  const fins = DB.adherents.filter(a => { const b = cycleDe(a, today()); return joursEntre(today(), b.au) >= 0 && joursEntre(today(), b.au) <= 6 && cotisCycle(a, b).length; }).length;
  const badges = [];
  const afHtml = '<div class="card afaire"><h2>À faire aujourd’hui' + (af.length ? ' (' + af.length + ')' : '') + '</h2>' + (af.length ? af.map(([ic, t, b, pg, tb, id, dem, al, pr]) => '<div class="li"><span>' + ic + ' ' + esc(t) + '</span>' + (dem ? '<button class="btn small" data-act="dem-voir" data-id="' + dem + '">' + b + '</button>' : al ? '<button class="btn ghost small" data-act="alerte-vue" data-id="' + al + '">' + b + '</button>' : pr ? '<button class="btn ghost small" data-act="dash-pret" data-id="' + pr + '">' + b + '</button>' : '<button class="btn ghost small" data-act="nav" data-page="' + pg + '"' + (tb ? ' data-tab="' + tb + '"' : '') + (id ? ' data-ton="' + id + '"' : '') + '>' + b + '</button>') + '</div>').join('') : '<div class="li muted">✔ Rien à faire pour le moment.</div>') + (badges.length ? '<div class="row" style="margin-top:8px">' + badges.join('') + '</div>' : '') + '</div>';
  const dern = DB.ops.filter(o => !o.cloture).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1)).slice(0, 6);
  const dernHtml = dir ? '<div class="card"><h2>Dernières opérations</h2>' + (dern.map(o => '<div class="li"><span>' + fdate(o.date).slice(0, 5) + ' · ' + esc(o.libelle) + '</span><strong class="' + (o.sens === 'sortie' ? 'neg' : '') + '">' + (o.sens === 'sortie' ? '− ' : '') + money(o.montant) + '</strong></div>').join('') || '<div class="li muted">Aucune opération.</div>') + '</div>' : '';
  const stats = S.dashStats ? '<div class="stack statsbloc">' + per + sit + graph1 + graph2 + graph3 + dernHtml + '</div>' : '';
  return head('Bonjour, ' + esc(u.prenom), '', 'Tableau de bord') + assist + demarrage + recherche + afHtml + kpis(k.filter(Boolean).slice(0, 4)) +
    '<div class="row between noprint"><button class="btn ghost" data-act="dash-stats">📊 Statistiques ' + (S.dashStats ? '▴' : '▾') + '</button>' + (dir ? btn('dash-print', '📄 Rapport PDF avec graphiques', 'ghost') : '') + '</div>' + stats;
}

// ---------- Trésorerie › Gains et dépenses ----------
function gainsView() {
  const P = S.gper || today().slice(0, 7), du = P.length === 4 ? P + '-01-01' : P + '-01', au = P.length === 4 ? P + '-12-31' : P + '-31', G = gainsPeriode(du, au);
  const L = (o, neg) => Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => '<tr><td>' + esc(libPoste(k)) + '</td><td class="r">' + money(o[k]) + '</td></tr>').join('') || '<tr><td colspan="2" class="muted">Aucun.</td></tr>';
  const banque = DB.ops.filter(o => o.categorie === 'frais_bancaires' && o.origine && o.origine.m === 'transfert').sort((a, b) => b.date.localeCompare(a.date))[0];
  let dep = ''; if (banque) { const tr = DB.ops.filter(o => o.origine && o.origine.id === banque.origine.id); const so = tr.find(o => o.sens === 'sortie' && o.categorie === 'transfert'); if (so) dep = '<h3>Dernier dépôt avec frais (' + fdate(so.date) + ')</h3><div class="sum"><span>Sorti de ' + esc((compte(so.compteId) || {}).nom) + '</span><b>' + money(so.montant) + '</b><span>Frais (dépense)</span><b class="neg">− ' + money(banque.montant) + '</b><span>Crédité sur ' + esc((compte(banque.compteId) || {}).nom) + '</span><b>' + money(so.montant - banque.montant) + '</b></div>'; }
  return '<form class="row noprint" data-form="gper" style="align-items:flex-end">' + field('Mois', 'gpm', '<input id="gpm" type="month" value="' + (P.length === 7 ? P : '') + '" data-change="gper">') + field('ou année', 'gpa', '<input id="gpa" inputmode="numeric" value="' + (P.length === 4 ? P : '') + '" placeholder="' + today().slice(0, 4) + '" data-change="gper-an" style="width:110px">') + '<span style="flex:1"></span>' + expBtns('gains', 'tresorerie') + btn('print', 'Imprimer', 'ghost') + '</form>' +
    kpis([[money(G.sg), 'gains ' + (P.length === 4 ? 'de ' + P : 'de ' + moisLib(P)), 'g'], [money(G.sd), 'dépenses', 'r'], [money(G.benef), 'bénéfice de la structure', G.benef < 0 ? 'r' : 'g']]) +
    '<div class="grid2"><div class="card stack"><h2 style="margin:0">Gains (enregistrés automatiquement)</h2><div class="tablebox"><table class="tb"><tbody>' + L(G.g) + '</tbody><tfoot><tr><th>Total</th><th class="r">' + money(G.sg) + '</th></tr></tfoot></table></div><div class="small muted">La garantie, l’épargne, les cotisations et les parts sociales ne sont pas des gains : elles appartiennent aux clients. Le capital des prêts remboursés non plus : il revient à la structure.</div></div>' +
    '<div class="card stack"><h2 style="margin:0">Dépenses</h2><div class="tablebox"><table class="tb"><tbody>' + L(G.dep) + '</tbody><tfoot><tr><th>Total</th><th class="r">' + money(G.sd) + '</th></tr></tfoot></table></div>' + dep + '<div class="small muted">Une dépense se saisit dans « Autre opération » avec son type (loyer, transport…). Les frais d’un dépôt se saisissent dans « Transfert ».</div></div></div>';
}
EXPORTS.gains = () => { const P = S.gper || today().slice(0, 7), du = P.length === 4 ? P + '-01-01' : P + '-01', au = P.length === 4 ? P + '-12-31' : P + '-31', G = gainsPeriode(du, au);
  return { m: 'tresorerie', name: 'gains_depenses_' + P, titre: 'Gains et dépenses · ' + (P.length === 4 ? P : moisLib(P)), money: [2], cols: ['Nature', 'Poste', 'Montant'], rows: Object.keys(G.g).map(k => ['Gain', libPoste(k), G.g[k]]).concat(Object.keys(G.dep).map(k => ['Dépense', libPoste(k), G.dep[k]]), [['', 'BÉNÉFICE', G.benef]]) }; };

// ---------- Fiche client › Prêts ----------
function pretsClientVue(a) {
  const L = (DB.prets || []).filter(p => p.adherentId === a.id).sort((x, y) => y.date.localeCompare(x.date));
  const rows = L.map(p => { const E = etatPret(p), st = statutPret(p, E); return '<tr><td><b>' + esc(p.numero) + '</b><div class="small muted">' + fdate(p.date) + (p.type === 'tontine' ? ' · sur tontine ×' + p.mult : '') + '</div></td><td>' + money(p.montant) + '</td><td>' + money(E.capRestant) + '</td><td>' + (p.garantie && p.garantie.montant ? money(p.garantie.montant) + ' · ' + (p.garantie.statut === 'bloquee' ? 'bloquée' : p.garantie.statut) : '—') + '</td><td>' + tag(st[0], st[1]) + '</td><td class="noprint">' + btn('dash-pret', 'Ouvrir', 'ghost small', ' data-id="' + p.id + '"') + '</td></tr>'; }).join('');
  return '<div class="row noprint" style="justify-content:flex-end">' + (can('prets', 'ajouter') ? btn('pret-pour', '➕ Nouveau prêt pour ' + esc(a.prenom), '', ' data-id="' + a.id + '"') : '') + '</div><div class="tablebox"><table><thead><tr><th>Prêt</th><th>Montant</th><th>Doit encore</th><th>Garantie</th><th>État</th><th class="noprint"></th></tr></thead><tbody>' + (rows || '<tr><td colspan="6" class="muted">Aucun prêt.</td></tr>') + '</tbody></table></div>';
}
Object.assign(Click, {
  'dash-pret': el => { S.hist = (S.hist || []).concat([S.page]).slice(-20); go({ page: 'prets', pretId: el.dataset.id, ficheAdh: null, modal: null }); },
  'pret-pour': el => { const a = adh(el.dataset.id); S.np = { adherentId: a.id, collecteurId: a.collecteurId || '', type: epOuvert(a) ? 'compte' : 'tontine' }; S.tab.prets = 'nouveau'; S.hist = (S.hist || []).concat([S.page]); go({ page: 'prets', pretId: null, ficheAdh: null }); },
  'assistant-masquer': () => { DB.settings.assistantFait = true; done(''); }
});
Object.assign(Change, { gper: el => { S.gper = el.value || null; render(); }, 'gper-an': el => { S.gper = /^\d{4}$/.test(el.value) ? el.value : null; render(); } });
Object.assign(Submit, { gper: () => render() });
