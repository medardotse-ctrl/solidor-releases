// ===== Envoi des messages : WhatsApp (logiciel PC lié) et e-mail (serveur + Brevo) =====
const CANAUX = [['whatsapp', 'WhatsApp'], ['email', 'E-mail'], ['les2', 'WhatsApp et e-mail'], ['aucun', 'Aucun envoi']];
const MSG = {
  waEtat: null,
  waDispo() { return typeof window !== 'undefined' && !!window.solidorWA; },
  waPret() { return this.waDispo() && !!(this.waEtat && this.waEtat.pret); },
  emailPossible() { return LIC.etat() === 'actif' && LIC.serveurConfigure(); },
  async email(dest, sujet, message, pdf) {
    if (!this.emailPossible()) return { ok: false, raison: 'e-mail indisponible (licence serveur nécessaire)' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(dest || ''))) return { ok: false, raison: 'adresse e-mail manquante' };
    const r = await fonctionServeur('envoyer-message', { code_licence: LIC.get().code, destinataire: dest, reponse_a: DB.settings.email || '', sujet, message, pieces_jointes: pdf ? [{ nom: pdf.nom, contenu: pdf.base64 }] : [] });
    return r && r.ok ? { ok: true } : { ok: false, raison: (r && r.message) || 'échec' };
  },
  async wa(tel, message, pdf) {
    if (!this.waPret()) return { ok: false, raison: 'WhatsApp non lié' };
    if (!tel) return { ok: false, raison: 'téléphone manquant' };
    try { return await window.solidorWA.envoyer(tel, message, pdf || null); } catch (e) { return { ok: false, raison: String(e && e.message || e) }; }
  },
  // Envoie au membre selon son canal ; renvoie un résumé lisible
  async versMembre(a, sujet, texte, pdf, canalForce) {
    const canal = canalForce || a.canal || 'whatsapp'; const res = [];
    if (canal === 'aucun') return { ok: false, texte: 'aucun canal choisi pour ce membre' };
    if (canal === 'whatsapp' || canal === 'les2') { const r = await this.wa(a.telephone, texte, pdf); res.push(r.ok ? 'WhatsApp ✓' : 'WhatsApp : ' + r.raison); }
    if (canal === 'email' || canal === 'les2') { const r = await this.email(a.email, sujet, texte, pdf); res.push(r.ok ? 'e-mail ✓' : 'e-mail : ' + r.raison); }
    return { ok: res.some(x => /✓/.test(x)), texte: res.join(' · ') };
  }
};

// Petit message en bas de l'écran, sans bloquer le travail
function toast(texte, ok) {
  let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
  el.className = 'toast ' + (ok ? 'tok' : 'tko'); el.textContent = texte; el.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.style.display = 'none'; }, 6000);
}

// Reçu envoyé automatiquement au membre après l'opération (si activé dans Paramétrage › Messages)
function envoiAutoRecu(r) {
  if (!DB.settings.envoiAuto || !r || !r.adhId) return;
  const a = adh(r.adhId); if (!a || (a.canal || 'whatsapp') === 'aucun') return;
  const canal = a.canal || 'whatsapp';
  const possible = ((canal === 'whatsapp' || canal === 'les2') && MSG.waPret() && a.telephone) || ((canal === 'email' || canal === 'les2') && MSG.emailPossible() && a.email);
  if (!possible) return;
  setTimeout(async () => {
    let pdf = null; try { pdf = { nom: 'recu_' + r.numero + '.pdf', base64: recuPdf(r, true) }; } catch (e) {}
    const res = await MSG.versMembre(a, r.titre + ' · ' + DB.settings.nom, recuTexte(r), pdf);
    try { DB.journal.unshift({ id: uid('j'), at: nowISO(), user: 'Envoi automatique', action: 'Reçu ' + r.numero + ' à ' + a.prenom + ' ' + a.nom + ' : ' + res.texte }); save(); } catch (e) {}
    toast('Reçu ' + r.numero + ' · ' + a.prenom + ' ' + a.nom + ' : ' + res.texte, res.ok);
  }, 300);
}
