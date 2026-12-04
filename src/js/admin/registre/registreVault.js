/* ==========================================================
   registreVault.js : registre des électeurs chiffré au repos

   Utilise les modules du projet :
     keys.js   -> generateKeyPair()  (paire RSA-OAEP 2048, JWK)
     ballot.js -> encryptBallot() / decryptBallot()  (RSA-OAEP, nonce de 16 octets)

   Principe
   - Une paire RSA « de registre » est générée avec keys.js, une fois par session
     d'onglet. Elle reste dans sessionStorage (disparaît à la fermeture de l'onglet).
   - La liste « jeton;poids » est découpée en blocs de 170 octets au plus (limite de
     ballot.js : 190 - 16 de nonce = 174), chaque bloc est chiffré avec encryptBallot
     puis enregistré dans localStorage : les jetons n'y sont jamais en clair.
   - Un rafraîchissement de la page redéchiffre la liste avec decryptBallot.
     Onglet fermé = clé perdue = liste illisible : elle est alors écartée.

   La page 4 (lancement) relit la liste avec loadRegistry(), puis calcule
   tokenHash = SHA-256(jeton + sel de session) pour chaque électeur.
   ========================================================== */
import { generateKeyPair } from "../../crypto/keys.js";                 // adaptez le chemin si besoin
import { encryptBallot, decryptBallot } from "../../crypto/ballot.js";  // adaptez le chemin si besoin
import { isValidToken, LIMITS } from "../registre/registreParse.js";

const VAULT_KEY = 'p2pve.registry';
const SESSION_KEY = 'p2pve.registry.keys';
const CHUNK_BYTES = 170;     // < TAILLE_MAX_CHOIX (174) de ballot.js
const encoder = new TextEncoder();

/* ---------- Clés de session ---------- */
function readSessionKeys() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

async function getKeys(create) {
  let keys = readSessionKeys();
  if (!keys && create) {
    keys = await generateKeyPair();
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(keys)); } catch { /* clé gardée en mémoire seulement */ }
  }
  return keys;
}

/* ---------- Découpage en blocs ≤ 170 octets ---------- */
function toChunks(entries) {
  const chunks = [];
  let cur = [];
  for (const e of entries) {
    const line = `${e.token};${e.weight}`;
    const candidate = cur.concat(line).join('\n');
    if (cur.length && encoder.encode(candidate).length > CHUNK_BYTES) {
      chunks.push(cur.join('\n'));
      cur = [];
    }
    cur.push(line);
  }
  if (cur.length) chunks.push(cur.join('\n'));
  return chunks;
}

/* ---------- API ---------- */

/* Chiffre et enregistre la liste ; liste vide = suppression. Retourne true/false. */
export async function saveRegistry(entries) {
  try {
    if (!entries.length) { localStorage.removeItem(VAULT_KEY); return true; }
    const keys = await getKeys(true);
    const chunks = await Promise.all(toChunks(entries).map(c => encryptBallot(keys.publicKey, c)));
    localStorage.setItem(VAULT_KEY, JSON.stringify({ v: 1, count: entries.length, chunks, savedAt: Date.now() }));
    return true;
  } catch (e) {
    console.error('saveRegistry :', e);
    return false;
  }
}

/* Relit et déchiffre. status : empty | ok | locked (clé de session absente) | corrupt */
export async function loadRegistry() {
  let vault;
  try { vault = JSON.parse(localStorage.getItem(VAULT_KEY) || 'null'); } catch { vault = null; }
  if (!vault || !Array.isArray(vault.chunks)) return { status: 'empty', entries: [] };

  const keys = await getKeys(false);
  if (!keys) { clearRegistry(); return { status: 'locked', entries: [] }; }

  try {
    const entries = [];
    for (const chunk of vault.chunks) {
      const clear = await decryptBallot(keys.privateKey, chunk);
      for (const line of clear.split('\n')) {
        const cut = line.lastIndexOf(';');
        const token = line.slice(0, cut);
        const weight = Number(line.slice(cut + 1));
        if (cut < 0 || !isValidToken(token) || !Number.isInteger(weight) || weight < 1 || weight > LIMITS.MAX_WEIGHT) {
          throw new Error('ligne illisible');
        }
        entries.push({ token, weight });
      }
    }
    return { status: 'ok', entries };
  } catch (e) {
    console.error('loadRegistry :', e);       // DECRYPT_FAILED ou liste altérée
    clearRegistry();
    return { status: 'corrupt', entries: [] };
  }
}

export function clearRegistry() {
  try { localStorage.removeItem(VAULT_KEY); } catch { /* ignoré */ }
}
