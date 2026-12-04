/* ==========================================================
   ui.js : toasts et indicateur réseau
   ========================================================== */
import { CONFIG, $ } from "./config.js";
import { t } from "./translate.js";

export function toast(message, kind = 'info') {
  const el = document.createElement('div');
  el.className = 'toast toast--' + kind;
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 4500);
}

/* Indicateur réseau : online (vert) / degraded (orange) / offline (rouge) */
export function updateNetwork() {
  const net = $('#net');
  const conn = navigator.connection;
  let s = 'online';
  if (!navigator.onLine) s = 'offline';
  else if (conn && ['slow-2g', '2g'].includes(conn.effectiveType)) s = 'degraded';
  net.dataset.state = s;
  $('#netLabel').textContent =
    s === 'offline' ? t('net.offline')
    : s === 'degraded' ? t('net.degraded')
    : t(CONFIG.PEER_COUNT > 1 ? 'net.onlineMany' : 'net.online', { n: CONFIG.PEER_COUNT });
}

export function initNetwork() {
  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);
  if (navigator.connection) navigator.connection.addEventListener('change', updateNetwork);
  updateNetwork();
}
