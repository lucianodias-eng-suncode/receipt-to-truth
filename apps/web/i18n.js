export const TEXT = {
  en: { title: 'Receipt to Truth', intro: 'Your receipts stay on this device and are confirmed by the API when a connection is available.', merchant: 'Store', total: 'Total', currency: 'Currency', add: 'Add receipt', retry: 'Retry queue', export: 'Export backup (JSON)', pending: 'pending', synced: 'confirmed', rejected: 'rejected', invalid: 'Check the store name, total and currency.', memory: 'This browser blocks storage: receipts will be lost when the page closes.' },
  fr: { title: 'Du reçu à la vérité', intro: 'Vos reçus restent sur cet appareil et sont confirmés par l’API quand une connexion est disponible.', merchant: 'Magasin', total: 'Total', currency: 'Devise', add: 'Ajouter le reçu', retry: 'Relancer la file', export: 'Exporter la sauvegarde (JSON)', pending: 'en attente', synced: 'confirmé', rejected: 'refusé', invalid: 'Vérifiez le magasin, le total et la devise.', memory: 'Ce navigateur bloque le stockage : les reçus seront perdus à la fermeture de la page.' },
};
export const pick = (languages = []) => (String(languages[0] ?? '').toLowerCase().startsWith('fr') ? 'fr' : 'en');
export const parseAmount = (text) => (/^\d{1,9}([.,]\d{1,2})?$/.test(String(text).trim()) ? Number(String(text).trim().replace(',', '.')) : null);
export const footerYear = (built, now = new Date()) => Math.max(Number(built) || 0, now.getFullYear());
