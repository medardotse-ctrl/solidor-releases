// ===== Mise à jour du logiciel PC (sans renvoyer de fichier) et accès du propriétaire =====
// Le serveur dit, structure par structure, si une nouvelle version est proposée (réglée depuis le tableau de bord).
// SOLIDOR affiche « Nouvelle version disponible », la personne confirme, la version se télécharge et s'installe seule.
const MAJ = { info: null, etat: '', pct: 0, err: '', plusTard: false };
const VERSION_ENVOI = () => (window.solidorMaj ? '' : 'web-') + VERSION;
function cmpVersion(a, b) { const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; }
function verifierMaj(m) {
  if (!window.solidorMaj) return; // version téléphone : elle se met à jour toute seule (Netlify)
  const avant = MAJ.info;
  MAJ.info = m && m.version && m.url && cmpVersion(m.version, VERSION) > 0 ? m : null;
  if (JSON.stringify(avant) !== JSON.stringify(MAJ.info) && me()) { keepInputs = true; render(); }
}
function bandeauMaj() {
  const m = MAJ.info; if (!m || !window.solidorMaj) return '';
  if (MAJ.plusTard && !m.obligatoire && !MAJ.etat) return '';
  const msg = m.message ? '<div class="small">' + esc(m.message) + '</div>' : '';
  let actions = '';
  if (MAJ.etat === 'telechargement') actions = '<div class="majbarre"><i style="width:' + MAJ.pct + '%"></i></div><div class="small">Téléchargement… ' + MAJ.pct + ' %. Vous pouvez continuer à travailler.</div>';
  else if (MAJ.etat === 'installation') actions = '<div class="small"><b>Installation en cours.</b> SOLIDOR va se fermer puis se rouvrir tout seul dans quelques secondes.</div>';
  else actions = (MAJ.err ? '<div class="small neg">' + esc(MAJ.err) + '</div>' : '') + '<div class="row">' + btn('maj-installer', '⬇ Installer maintenant') + (m.obligatoire ? '' : btn('maj-plustard', 'Plus tard', 'ghost')) + '</div>';
  return '<div class="card majcarte noprint' + (m.obligatoire ? ' obl' : '') + '"><div><b>🔄 Nouvelle version de SOLIDOR : ' + esc(m.version) + '</b> <span class="small muted">(vous avez la ' + VERSION + ')</span>' + (m.obligatoire ? '<div class="small">Cette mise à jour est demandée par votre fournisseur : installez-la pour continuer.</div>' : '') + msg + '</div>' + actions + '</div>';
}
Object.assign(Click, {
  'maj-plustard': () => { MAJ.plusTard = true; render(); },
  'maj-installer': async () => {
    const m = MAJ.info; if (!m || !window.solidorMaj || MAJ.etat) return;
    try { save(true); SYNC.reperer(); await SYNC.lancer(true); } catch (e) { /* on installe quand même : les données restent sur ce PC */ }
    MAJ.etat = 'telechargement'; MAJ.pct = 0; MAJ.err = ''; keepInputs = true; render();
    audit('Mise à jour de SOLIDOR vers la version ' + m.version + ' (téléchargement)'); save(true);
    const r = await window.solidorMaj.telecharger(m.url, m.version);
    if (!r || !r.ok) { MAJ.etat = ''; MAJ.err = 'Téléchargement impossible : ' + ((r && r.message) || 'vérifiez internet') + '. Réessayez.'; keepInputs = true; render(); return; }
    MAJ.etat = 'installation'; keepInputs = true; render();
    try { SYNC.reperer(); await SYNC.lancer(true); } catch (e) { /* ignore */ }
    setTimeout(() => window.solidorMaj.installer(), 1500);
  }
});
if (window.solidorMaj) window.solidorMaj.surProgression(p => { MAJ.pct = p; const b = document.querySelector('.majbarre i'); if (b) { b.style.width = p + '%'; const t = b.parentNode.nextElementSibling; if (t) t.textContent = 'Téléchargement… ' + p + ' %. Vous pouvez continuer à travailler.'; } });

// ---------- Accès du propriétaire (lien ouvert depuis le tableau de bord) ----------
const PROPRIO = { id: '__proprio', prenom: 'Propriétaire', nom: 'SOLIDOR', modele: 'directeur', poste: 'Propriétaire', actif: true, login: '', niveaux: {} };
const estProprio = () => SESSION.get('mf_user') === '__proprio' && SESSION.get('mf_proprio') === '1';
async function entreeProprio() {
  const m = String(location.hash || '').match(/proprio=([^:&]+):([A-Za-z0-9]+)/); if (!m) return false;
  history.replaceState(null, '', location.pathname + location.search);
  const code = decodeURIComponent(m[1]).toUpperCase(), jeton = m[2];
  document.getElementById('app').innerHTML = '<div class="center"><div class="card">Ouverture de SOLIDOR de la structure… récupération des données.</div></div>';
  try {
    const r = await serveur('sol_proprio', { p_code: code, p_jeton: jeton });
    if (!r || !r.ok) throw new Error('Lien expiré ou invalide : rouvrez la structure depuis le tableau de bord.');
    const l = LIC.get(); if (!l || l.code !== code) await recupererTout(code, r.nom);
    SESSION.set('mf_user', '__proprio'); SESSION.set('mf_proprio', '1');
    S.page = 'tableau'; render(); SYNC.demarrer();
    try { await serveur('sol_journal', { p_code: code, p_type: 'acces_proprietaire', p_message: 'Données ouvertes par le propriétaire' }); } catch (e) { /* ignore */ }
  } catch (e) { document.getElementById('app').innerHTML = '<div class="center"><div class="card">' + esc(e.message || e) + '</div></div>'; }
  return true;
}
