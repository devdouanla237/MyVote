/**
 * sessionData.js : enregistre les données d'une session dans le navigateur de l'organisateur.
 *
 *   le scrutin (public)      : p2pve.election.<sessionId>
 *   la clé privée (SECRÈTE)  : p2pve.privateKey.<sessionId>
 *
 * La clé privée sert à dépouiller le scrutin après la clôture : ne l'affichez jamais
 * et ne l'envoyez pas avant la clôture. Ici elle est dans localStorage pour rester simple ;
 * un KeyVault en IndexedDB pourra la remplacer plus tard sans changer le reste.
 */

const CLE_SCRUTIN = "p2pve.election.";
const CLE_PRIVEE = "p2pve.privateKey.";


function ecrire(cle, valeur) {

    try {

        localStorage.setItem(cle, JSON.stringify(valeur));

    } catch (e) {

        const erreur = new Error("Espace de stockage plein.");
        erreur.code = "STORAGE_FULL";
        throw erreur;
    }
}


function lire(cle) {

    try {

        return JSON.parse(localStorage.getItem(cle));

    } catch (e) {

        return null;
    }
}


export function saveElection(sessionId, donnees) {
    ecrire(CLE_SCRUTIN + sessionId, donnees);
}

export function loadElection(sessionId) {
    return lire(CLE_SCRUTIN + sessionId);
}

export function removeElection(sessionId) {
    localStorage.removeItem(CLE_SCRUTIN + sessionId);
}


export function saveKey(sessionId, cle) {
    ecrire(CLE_PRIVEE + sessionId, cle);
}

export function loadKey(sessionId) {
    return lire(CLE_PRIVEE + sessionId);
}

export function removeKey(sessionId) {
    localStorage.removeItem(CLE_PRIVEE + sessionId);
}