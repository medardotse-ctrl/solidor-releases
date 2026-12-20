// ===== Licence et synchronisation avec le serveur (Supabase) =====
// - Chaque appareil (PC du bureau, téléphone d'un collecteur) garde ses données et fonctionne hors connexion.
// - Dès qu'internet est là, les modifications partent au serveur et celles des autres appareils arrivent.
// - Le serveur peut suspendre une structure : l'application se verrouille au contrôle suivant.
const SYNC_TABLES = ['users', 'comptes', 'adherents', 'cotisations', 'paiements', 'tontines', 'remises', 'ops', 'journal', 'carte', 'cartes', 'epargnes', 'annulations', 'imports', 'carnets', 'demandes', 'prets', 'remboursements', 'paies', 'avances'];
const LIC_KEY = 'solidor_licence', ST_KEY = 'solidor_sync', DEV_KEY = 'solidor_appareil', DEMO_KEY = 'solidor_demo';
const SYNC_INTERVALLE = 30000, SYNC_DELAI = 2000, LOT = 300, GRACE_JOURS = 30;

const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
function cyrb(t) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }

const LIC = {
  get() { return ls.get(LIC_KEY, null); },
  set(v) { ls.set(LIC_KEY, v); },
  demo() { return ls.get(DEMO_KEY, false) === true; },
  serveurConfigure() { return typeof SOL_CONFIG !== 'undefined' && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SOL_CONFIG.url || '') && !/A_REMPLACER/.test(SOL_CONFIG.cle || '') || (typeof SOL_CONFIG !== 'undefined' && SOL_CONFIG.test); },
  // 'demo' | 'aucune' | 'actif' | 'bloque' | 'inconnu' | 'expire'
  etat() {
    if (this.demo()) return 'demo';
    const l = this.get(); if (!l || !l.code) return 'aucune';
    if (l.statut === 'bloque' || l.statut === 'inconnu') return l.statut;
    if (l.dernierContact && Date.now() - l.dernierContact > GRACE_JOURS * 864e5) return 'expire';
    return 'actif';
  },
  appareil() { let a = ls.get(DEV_KEY, null); if (!a) { a = 'ap-' + uid(''); ls.set(DEV_KEY, a); } return a; }
};

async function serveur(fonction, corps) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(SOL_CONFIG.url + '/rest/v1/rpc/' + fonction, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SOL_CONFIG.cle, Authorization: 'Bearer ' + SOL_CONFIG.cle }, body: JSON.stringify(corps), signal: ctl.signal });
    if (!r.ok) throw new Error('Serveur : ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
async function fonctionServeur(nom, corps) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(SOL_CONFIG.url + '/functions/v1/' + nom, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SOL_CONFIG.cle, Authorization: 'Bearer ' + SOL_CONFIG.cle }, body: JSON.stringify(corps), signal: ctl.signal });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!d) d = { ok: false, message: 'Serveur : ' + r.status };
    return d;
  } catch (e) { return { ok: false, message: 'Pas de connexion au serveur. Vérifiez internet.' }; }
  finally { clearTimeout(t); }
}

const SYNC = {
  st: null, enCours: false, minuteur: null, boucle: null, etat: 'inactif', dernier: null, erreur: '', attenteRendu: false,
  charger() { this.st = ls.get(ST_KEY, null) || { seq: 0, h: {}, attente: {} }; if (!this.st.attente) this.st.attente = {}; },
  garder() { ls.set(ST_KEY, this.st); },
  actif() { return LIC.etat() === 'actif' && LIC.serveurConfigure(); },
  // Liste tous les enregistrements (clé « table|id ») avec leur contenu
  lignes() {
    const out = [];
    SYNC_TABLES.forEach(t => (DB[t] || []).forEach(r => { if (r && r.id) out.push([t, r.id, r]); }));
    out.push(['settings', 'settings', DB.settings]); out.push(['seq', 'seq', DB.seq]);
    Object.keys(PHOTOS).forEach(k => out.push(['photos', k, { v: PHOTOS[k] }]));
    return out;
  },
  // Repère ce qui a changé depuis le dernier envoi (avec l'heure du changement)
  reperer() {
    if (!this.st) this.charger();
    const vus = {}, now = Date.now(), A = this.st.attente, H = this.st.h;
    this.lignes().forEach(([t, id, d]) => {
      const k = t + '|' + id, h = cyrb(JSON.stringify(d)); vus[k] = 1;
      if (H[k] !== h) { if (!A[k] || A[k].h !== h) A[k] = { h, m: now }; } else delete A[k];
    });
    Object.keys(H).forEach(k => { if (!vus[k]) { if (!A[k] || A[k].h !== 'DEL') A[k] = { h: 'DEL', m: now }; } });
    Object.keys(A).forEach(k => { if (A[k].h === 'DEL' && vus[k]) delete A[k]; });
    this.garder();
    return Object.keys(A).length;
  },
  enAttente() { return this.st ? Object.keys(this.st.attente).length : 0; },
  planifier() { if (!this.actif()) return; clearTimeout(this.minuteur); this.minuteur = setTimeout(() => { this.reperer(); this.lancer(); }, SYNC_DELAI); },
  demarrer() {
    this.charger();
    clearInterval(this.boucle);
    if (LIC.etat() === 'aucune' || LIC.etat() === 'demo' || !LIC.serveurConfigure()) return;
    this.boucle = setInterval(() => this.lancer(), SYNC_INTERVALLE);
    window.addEventListener('online', () => this.lancer());
    setTimeout(() => { this.reperer(); this.lancer(); }, 800);
  },
  // Applique une ligne venue du serveur
  appliquer(l) {
    const k = l.t + '|' + l.id;
    // Déjà identique ici (par exemple notre propre envoi qui revient) : rien à faire
    if (!l.s && l.d && this.st.h[k] && this.st.h[k] === cyrb(JSON.stringify(l.t === 'photos' ? { v: l.d.v } : l.d))) { delete this.st.attente[k]; return false; }
    if (l.s && !this.st.h[k] && !(SYNC_TABLES.includes(l.t) && (DB[l.t] || []).some(r => r.id === l.id)) && !(l.t === 'photos' && PHOTOS[l.id])) return false;
    if (l.t === 'settings') { if (!l.s) DB.settings = Object.assign({}, DB.settings, l.d); }
    else if (l.t === 'seq') { if (!l.s) { DB.seq = DB.seq || {}; Object.keys(l.d || {}).forEach(x => { DB.seq[x] = Math.max(DB.seq[x] || 0, l.d[x] || 0); }); } }
    else if (l.t === 'photos') { if (l.s) { delete PHOTOS[l.id]; IDB.write(s => s.delete(l.id)); } else if (l.d && l.d.v) { PHOTOS[l.id] = l.d.v; IDB.write(s => s.put(l.d.v, l.id)); } }
    else if (SYNC_TABLES.includes(l.t)) {
      DB[l.t] = DB[l.t] || [];
      const i = DB[l.t].findIndex(r => r.id === l.id);
      if (l.s) { if (i >= 0) DB[l.t].splice(i, 1); }
      else if (i >= 0) DB[l.t][i] = l.d; else DB[l.t].push(l.d);
    } else return;
    if (l.s) delete this.st.h[k]; else this.st.h[k] = cyrb(JSON.stringify(l.t === 'photos' ? { v: l.d.v } : (l.t === 'settings' ? DB.settings : l.t === 'seq' ? DB.seq : l.d)));
    delete this.st.attente[k];
    return true;
  },
  statutServeur(r) {
    if (r && (r.statut === 'bloque' || r.statut === 'inconnu')) { const l = LIC.get() || {}; l.statut = r.statut; l.motif = r.motif || ''; LIC.set(l); clearInterval(this.boucle); this.rafraichir(true); return false; }
    return true;
  },
  async lancer(force) {
    if (!this.actif() || this.enCours) return;
    if (!navigator.onLine && !force) { this.etat = 'horsligne'; this.majIndic(); return; }
    this.enCours = true; this.etat = 'encours'; this.majIndic();
    const code = LIC.get().code; let recu = 0;
    try {
      // 1) Envoi des modifications locales
      this.reperer();
      const A = this.st.attente; const cles = Object.keys(A);
      const index = {}; if (cles.length) this.lignes().forEach(x => { index[x[0] + '|' + x[1]] = x; });
      for (let i = 0; i < cles.length; i += LOT) {
        const lot = cles.slice(i, i + LOT).map(k => {
          const p = k.indexOf('|'), t = k.slice(0, p), id = k.slice(p + 1), a = A[k];
          const rec = a.h === 'DEL' ? null : index[k];
          return { k, h: a.h, ligne: { t, id, d: rec ? rec[2] : {}, s: a.h === 'DEL' || !rec, m: a.m } };
        });
        const r = await serveur('sol_push', { p_code: code, p_lignes: lot.map(x => x.ligne), p_version: VERSION_ENVOI(), p_appareil: LIC.appareil() });
        if (!this.statutServeur(r) || !r.ok) throw new Error((r && r.message) || 'Envoi refusé');
        const refus = {}; (r.refuses || []).forEach(x => { refus[x.t + '|' + x.id] = x; });
        lot.forEach(x => { if (refus[x.k]) return; if (x.h === 'DEL') delete this.st.h[x.k]; else this.st.h[x.k] = x.h; if (A[x.k] && A[x.k].h === x.h) delete A[x.k]; });
        Object.values(refus).forEach(x => { if (this.appliquer(x)) recu++; });
        this.garder();
      }
      // 2) Réception des modifications des autres appareils
      let fin = false, garde = 0;
      while (!fin && garde++ < 200) {
        const r = await serveur('sol_pull', { p_code: code, p_depuis: this.st.seq || 0, p_limite: 500 });
        if (!this.statutServeur(r) || !r.ok) throw new Error((r && r.message) || 'Réception refusée');
        const mine = r.lignes || [];
        mine.forEach(l => { const k = l.t + '|' + l.id; const a = this.st.attente[k]; if (a && a.m > (l.m || 0)) return; if (this.appliquer(l)) recu++; });
        this.st.seq = r.dernier || this.st.seq; fin = r.fin !== false; this.garder();
      }
      const lic = LIC.get(); lic.dernierContact = Date.now(); lic.statut = 'actif'; LIC.set(lic);
      // Toutes les 10 minutes : contrôle de licence et mise à jour proposée par le fournisseur
      if (!this.dernierPing || Date.now() - this.dernierPing > 6e5) { this.dernierPing = Date.now(); try { const p = await serveur('sol_ping', { p_code: code, p_version: VERSION_ENVOI() }); if (this.statutServeur(p)) verifierMaj(p && p.maj); } catch (e) { /* prochaine fois */ } }
      this.etat = 'ok'; this.dernier = Date.now(); this.erreur = '';
      if (recu) { migrate(); save(true); this.rafraichir(); }
      // La base a été remise à zéro sur le serveur (plus aucun compte du personnel) : l'appareil repart de zéro
      if (!DB.users.some(u => u.login)) { const nomL = (LIC.get() || {}).nom; quitterLicence(); DB = baseVide(nomL); clearPhotos(); save(true); S.acc = { etape: 'code' }; S.page = null; render(); return; }
    } catch (e) {
      this.etat = navigator.onLine ? 'erreur' : 'horsligne'; this.erreur = String(e && e.message || e);
    } finally { this.enCours = false; this.majIndic(); }
  },
  // Réaffiche l'écran sans gêner une saisie en cours
  rafraichir(forcer) {
    const a = document.activeElement;
    if (!forcer && a && a.closest && a.closest('#app') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { if (!this.attenteRendu) { this.attenteRendu = true; a.addEventListener('blur', () => { this.attenteRendu = false; setTimeout(() => { keepInputs = true; render(); }, 50); }, { once: true }); } return; }
    keepInputs = true; render();
  },
  texte() {
    const n = this.enAttente();
    if (this.etat === 'encours') return ['Synchronisation…', '#E7C66A'];
    if (this.etat === 'horsligne') return ['Hors connexion' + (n ? ' · ' + n + ' en attente' : ''), '#E7A06A'];
    if (this.etat === 'erreur') return ['Serveur injoignable' + (n ? ' · ' + n + ' en attente' : ''), '#E7A06A'];
    if (this.dernier) return ['Synchronisé à ' + new Date(this.dernier).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), '#8FD3A8'];
    return ['Connexion au serveur…', '#A9B4AD'];
  },
  majIndic() { const el = document.getElementById('syncind'); if (el) { const [t, c] = this.texte(); el.textContent = '● ' + t; el.style.color = c; } }
};

// Base vide pour une nouvelle structure (garde les réglages et les options, sans données de démonstration)
function baseVide(nom) {
  const d = seed();
  SYNC_TABLES.forEach(t => d[t] = []); // aucune donnée de démonstration (prêts, carnets…) dans une vraie structure
  d.users = []; d.seq = { adh: 0 };
  d.settings.prets = JSON.parse(JSON.stringify(PR0)); d.settings.paie = { part: null }; d.settings.carnet = Object.assign({}, CARNET0); d.settings.assistantFait = false;
  d.comptes = [{ id: uid('k'), nom: 'Caisse principale', actif: true, terrain: false, banque: false }, { id: uid('k'), nom: 'Banque', actif: true, terrain: false, banque: true }, { id: uid('k'), nom: 'Chez les collecteurs (à verser)', actif: true, terrain: true, banque: false }];
  d.settings.sections = []; d.settings.v092 = true; d.settings.modules = { cotisations: true, tontines: false, collecte: true, tresorerie: true, prets: true }; d.settings.epargne = Object.assign({}, EP0);
  Object.assign(d.settings, { nom: nom || 'Ma structure', sigle: (nom || 'MS').split(/\s+/).map(x => x[0] || '').join('').toUpperCase().slice(0, 4) || 'SOL', contacts: '', email: '', categories: ['Commerçants', 'Artisans', 'Groupe femmes'] });
  return d;
}

// Activation d'un appareil avec un code de licence
async function activerLicence(code) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return { ok: false, message: 'Saisissez le code de licence.' };
  if (!LIC.serveurConfigure()) return { ok: false, message: 'Adresse du serveur non configurée dans cette version (fichier config.js).' };
  let r; try { r = await serveur('sol_ping', { p_code: code, p_version: VERSION_ENVOI() }); } catch (e) { return { ok: false, message: 'Pas de connexion au serveur. Vérifiez internet puis réessayez.' }; }
  if (!r || r.statut === 'inconnu') return { ok: false, message: 'Code de licence inconnu. Vérifiez-le auprès de votre fournisseur.' };
  if (r.statut === 'bloque') return { ok: false, message: 'Cette licence est suspendue' + (r.motif ? ' : ' + r.motif : '.') + ' Contactez votre fournisseur.' };
  return { ok: true, code, nom: r.nom, nb: r.nb || 0 };
}
// Récupère toutes les données de la structure sur cet appareil (remplace les données locales)
async function recupererTout(code, nom) {
  ls.del(DEMO_KEY);
  // Base sans aucun enregistrement : tout (comptes, utilisateurs, réglages) vient du serveur
  DB = baseVide(nom); SYNC_TABLES.forEach(t => { DB[t] = []; }); clearPhotos();
  LIC.set({ code, nom, statut: 'actif', dernierContact: Date.now() });
  SYNC.st = { seq: 0, h: {}, attente: {} }; SYNC.garder();
  let fin = false, garde = 0;
  while (!fin && garde++ < 400) {
    const r = await serveur('sol_pull', { p_code: code, p_depuis: SYNC.st.seq, p_limite: 1000 });
    if (!r || !r.ok) throw new Error((r && r.message) || r.statut || 'refus');
    (r.lignes || []).forEach(l => SYNC.appliquer(l)); SYNC.st.seq = r.dernier; fin = r.fin !== false;
  }
  SYNC.garder(); migrate(); save(true);
  SESSION.del('mf_user');
}
// Premier appareil : crée la base de la structure et l'envoie au serveur
async function demarrerStructure(code, nomServeur, f, garderDonnees) {
  ls.del(DEMO_KEY);
  if (!garderDonnees) { DB = baseVide(f.structure || nomServeur); clearPhotos(); }
  else if (f.structure) DB.settings.nom = f.structure;
  if (f.email) DB.settings.email = f.email;
  if (!DB.settings.equipe) DB.settings.equipe = JSON.parse(JSON.stringify(CATS_DEFAUT));
  const admin = personne({ categorieId: 'cat-dir', modele: 'directeur', matricule: 'DIR-' + String(((DB.seq || {}).DIR || 0) + 1).padStart(3, '0'), login: f.login.trim(), nom: f.nom.trim().toUpperCase(), prenom: f.prenom.trim(), email: (f.email || '').trim() });
  DB.seq = DB.seq || {}; DB.seq.DIR = ((DB.seq.DIR || 0) + 1);
  setPass(admin, f.pass);
  DB.users = (garderDonnees ? DB.users.filter(u => u.login !== admin.login) : []).concat([admin]);
  DB.journal.unshift({ id: uid('j'), at: nowISO(), user: admin.prenom + ' ' + admin.nom, action: 'Structure activée sur le serveur (licence ' + code + ')' });
  LIC.set({ code, nom: nomServeur, statut: 'actif', dernierContact: Date.now() });
  SYNC.st = { seq: 0, h: {}, attente: {} }; SYNC.garder();
  save(true); SESSION.del('mf_user');
  SYNC.reperer(); await SYNC.lancer(true);
  if (SYNC.etat !== 'ok') throw new Error(SYNC.erreur || 'envoi impossible');
}
function quitterLicence() { clearInterval(SYNC.boucle); ls.del(LIC_KEY); ls.del(ST_KEY); SESSION.del('mf_user'); }
