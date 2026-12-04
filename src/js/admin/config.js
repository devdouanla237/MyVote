/* ==========================================================
   config.js : constantes et petits utilitaires partagés
   ========================================================== */

export const CONFIG = {
  HOME_PAGE: 'index.html',
  NEXT_PAGE: null,             // ex. 'registre.html' quand la page 3 existera
  STORAGE_KEY: 'p2pve.ballotDraft',
  LANG_KEY: 'p2pve.lang',
  MIN_CHOICES: 2,
  SAVE_DELAY: 900,             // simulation du chargement (ms)
  PEER_COUNT: 0,               // aucun pair avant le lancement de la session
  MAX_PHOTO_BYTES: 200 * 1024  // limite d'une photo (localStorage ~5 Mo)
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  remove(k) { try { localStorage.removeItem(k); } catch { /* ignoré */ } }
};
