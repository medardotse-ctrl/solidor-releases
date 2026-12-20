// ===== Démarrage et événements =====
let keepInputs = false;
function collect() {
  const v = {}; document.querySelectorAll('#app input[id], #app textarea[id], #app select[id]').forEach(el => { if (el.type !== 'password' && el.type !== 'file') v[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
  document.querySelectorAll('#app input[type=checkbox][name]').forEach(el => { v['cb:' + el.name] = el.checked; });
  document.querySelectorAll('#app input[name]:not([id])').forEach(el => { if (el.type !== 'checkbox') v['n:' + el.name] = el.value; });
  return v;
}
function restore(v) {
  Object.keys(v).forEach(k => {
    if (k.startsWith('cb:')) { const el = document.querySelector('#app input[type=checkbox][name="' + k.slice(3) + '"]'); if (el) el.checked = v[k]; return; }
    if (k.startsWith('n:')) { const el = document.querySelector('#app input[name="' + k.slice(2) + '"]'); if (el) el.value = v[k]; return; }
    const el = document.getElementById(k); if (!el) return;
    if (el.type === 'checkbox') el.checked = v[k]; else el.value = v[k];
  });
}
let RENDU_EN_COURS = false;
function render() {
  // Un champ qui perd le focus pendant le dessin peut redemander un dessin : on le fait juste après
  if (RENDU_EN_COURS) { setTimeout(render, 0); return; }
  RENDU_EN_COURS = true;
  try {
    document.documentElement.style.setProperty('--accent', DB.settings.couleur || '#1F6F50');
    document.title = 'SOLIDOR · ' + DB.settings.nom;
    const snap = keepInputs ? collect() : null; keepInputs = false;
    document.getElementById('app').innerHTML = renderApp();
    if (snap) restore(snap);
  } finally { RENDU_EN_COURS = false; }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = Click[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]'); if (!el) return;
  const fn = Change[el.dataset.change]; if (fn) fn(el);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-input]'); if (el && Input[el.dataset.input]) Input[el.dataset.input](el, e);
});
document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  const f = {}; new FormData(form).forEach((v, k) => { f[k] = v; });
  const fn = Submit[form.dataset.form]; if (fn) fn(f, form);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.modal) go({ modal: null }); });
window.addEventListener('storage', e => {
  if (e.key === KEY) { load(); keepInputs = true; render(); }
  if (e.key === KEY + '_photos') IDB.loadAll().then(() => { keepInputs = true; render(); });
});
load(); try { inscrireExistants(); sectionsTick(); } catch (e) { console.error(e); } try { pretsTick(); save(); } catch (e) { console.error(e); } render();
// Fins de cycle : vérifiées au démarrage, puis toutes les 30 minutes (même sans internet)
setInterval(() => { try { pretsTick(); save(); } catch (e) {} }, 30 * 60 * 1000);
IDB.open().then(IDB.loadAll).then(async () => { if (/proprio=/.test(location.hash) && await entreeProprio()) return; keepInputs = true; render(); SYNC.demarrer(); });
// WhatsApp Web (logiciel PC seulement) : l'état s'affiche dans Paramétrage › Messages
if (window.solidorWA) {
  window.solidorWA.etat().then(e => { MSG.waEtat = e; }).catch(() => {});
  window.solidorWA.surChangement(e => { const avant = MSG.waEtat || {}; MSG.waEtat = e; if (S.page === 'parametres' && S.tab.parametres === 'messages') SYNC.rafraichir(); else if (avant.pret !== e.pret && me()) SYNC.rafraichir(); });
}
// Glisser-déposer des fichiers sur la zone d'import
document.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('survol'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (z) z.classList.remove('survol'); });
document.addEventListener('drop', e => { const z = e.target.closest && e.target.closest('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('survol'); if (e.dataTransfer && e.dataTransfer.files.length) Change['imp-file']({ files: e.dataTransfer.files }); });
