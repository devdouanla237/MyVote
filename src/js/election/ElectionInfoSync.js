/**
 * ElectionInfoSync.js : transmettre le scrutin (choix, clé publique, sel, électeurs) aux nœuds.
 *
 * S'appuie sur router.js (T1.5) : deux nouveaux types de messages, ELECTION_REQUEST et
 * ELECTION_INFO. Voir PATCH_router_ELECTION.md pour les ajouter à router.js et au contrat.
 *
 * Principe (même idée que sync.js pour le registre) :
 *   1. Un nœud qui n'a pas le scrutin envoie ELECTION_REQUEST à un voisin (l'hôte en priorité).
 *   2. Le voisin répond par un ou plusieurs ELECTION_INFO :
 *        - le premier (fromIndex 0) contient `info` (scrutin sans la liste des électeurs) ;
 *        - chaque message porte au plus 200 électeurs ; `isLast` vaut true sur le dernier.
 *   3. Le nœud reconstruit le scrutin avec Election.fromParts(), le vérifie, puis peut à son
 *      tour répondre aux autres nœuds (le maillage survit si l'hôte se ferme).
 *
 * Sécurité : un voisin malveillant pourrait envoyer un faux scrutin avec sa propre clé
 * publique. Deux protections : demander à l'hôte (request(hostId)), et comparer l'empreinte
 * (options.expectedFingerprint) avec celle que l'organisateur affiche.
 *
 * Ordre conseillé côté électeur : demander le scrutin AVANT de synchroniser le registre,
 * si le BlockValidator utilise election.isAuthorized.
 *
 * Utilisation :
 *   // Hôte
 *   const info = new ElectionInfoSync({ election }).start();
 *   // Électeur
 *   const info = new ElectionInfoSync({ hostId: sessionId }).start();
 *   const election = await info.request(undefined, { expectedSessionId: sessionId });
 *   // Une erreur a un .code : TIMEOUT, NO_CONNECTION, BUSY, STOPPED, OUT_OF_SEQUENCE,
 *   //                          BAD_ELECTION, SESSION_MISMATCH, FINGERPRINT_MISMATCH
 */

import { router as sharedRouter, MESSAGE_TYPES } from "../NetworkManager/router.js";
import { Election, ELECTION_LIMITS } from "./Election.js";

// Électeurs par message (identique à MAX_ELECTION_BATCH de router.js)
export const ELECTION_BATCH_SIZE = 200;

// Silence maximal d'un voisin pendant la réception
const DEFAULT_TIMEOUT_MS = 10000;


function syncError(code, message) {

    const error = new Error(message);

    error.code = code;

    return error;
}


export class ElectionInfoSync {

    /**
     * @param {object} [options]
     * @param {Election} [options.election]   scrutin déjà connu (hôte), pour répondre aux demandes
     * @param {string}   [options.hostId]     voisin interrogé par défaut
     * @param {object}   [options.router]     routeur (le routeur partagé par défaut)
     * @param {number}   [options.timeoutMs]  silence maximal d'un voisin (10 s)
     */
    constructor(options = {}) {

        this.router = options.router ?? sharedRouter;

        this.election = options.election ?? null;

        this.hostId = options.hostId ?? null;

        this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

        this.started = false;

        this.unsubscribes = [];

        // Une seule demande à la fois
        this.pending = null;
    }


    getElection() {

        return this.election;
    }

    setElection(election) {

        if (!(election instanceof Election)) {
            throw new Error("Une instance d'Election est requise.");
        }

        this.election = election;
    }


    // ------------------------------------------------------------------
    // Cycle de vie
    // ------------------------------------------------------------------

    start() {

        if (this.started) {
            return this;
        }

        if (!MESSAGE_TYPES.ELECTION_REQUEST || !MESSAGE_TYPES.ELECTION_INFO) {
            throw new Error(
                "router.js ne connaît pas ELECTION_REQUEST / ELECTION_INFO : appliquez PATCH_router_ELECTION.md."
            );
        }

        this.started = true;

        this.unsubscribes = [
            this.router.registerHandler(
                MESSAGE_TYPES.ELECTION_REQUEST,
                (message, meta) => this._handleRequest(meta.from)
            ),
            this.router.registerHandler(
                MESSAGE_TYPES.ELECTION_INFO,
                (message, meta) => this._handleInfo(message, meta.from)
            )
        ];

        return this;
    }


    stop() {

        if (!this.started) {
            return;
        }

        this.started = false;

        this.unsubscribes.forEach(unsubscribe => unsubscribe());

        this.unsubscribes = [];

        this._fail(syncError("STOPPED", "Synchronisation du scrutin arrêtée."));
    }


    // ------------------------------------------------------------------
    // Côté voisin : répondre à ELECTION_REQUEST
    // ------------------------------------------------------------------

    _handleRequest(from) {

        // Sans scrutin, on ne répond pas : le demandeur essaiera un autre voisin
        if (this.election) {
            this.publish(from);
        }
    }


    /**
     * Envoyer le scrutin à un voisin (en lots de 200 électeurs).
     * @returns {boolean} false si aucun scrutin ou si la connexion n'est pas ouverte
     */
    publish(peerId) {

        if (!this.election) {
            return false;
        }

        const { voters } = this.election;

        const header = this.election.toPublicInfo();

        for (let offset = 0; offset === 0 || offset < voters.length; offset += ELECTION_BATCH_SIZE) {

            const batch = voters.slice(offset, offset + ELECTION_BATCH_SIZE);

            const message = this.router.create(MESSAGE_TYPES.ELECTION_INFO, {
                fromIndex: offset,
                voters: batch.map(voter => ({ ...voter })),
                isLast: offset + ELECTION_BATCH_SIZE >= voters.length,
                ...(offset === 0 ? { info: header } : {})
            });

            if (!this.router.sendTo(peerId, message)) {
                return false;
            }
        }

        return true;
    }


    // ------------------------------------------------------------------
    // Côté demandeur
    // ------------------------------------------------------------------

    /**
     * Demander le scrutin à un voisin.
     * @param {string} [peerId]                       voisin (par défaut hostId)
     * @param {object} [options]
     * @param {string} [options.expectedSessionId]    refuse un scrutin d'une autre session
     * @param {string} [options.expectedFingerprint]  empreinte attendue (au moins 16 caractères hexadécimaux)
     * @returns {Promise<Election>}
     */
    request(peerId = this.hostId, options = {}) {

        if (!this.started) {
            return Promise.reject(syncError("STOPPED", "ElectionInfoSync n'est pas démarré."));
        }

        if (!peerId) {
            return Promise.reject(syncError("NO_CONNECTION", "Aucun voisin à interroger."));
        }

        if (this.pending) {
            return Promise.reject(syncError("BUSY", "Une demande de scrutin est déjà en cours."));
        }

        return new Promise((resolve, reject) => {

            this.pending = {
                peerId,
                resolve,
                reject,
                timer: null,
                info: null,
                voters: [],
                finishing: false,
                expectedSessionId: options.expectedSessionId ?? null,
                expectedFingerprint: options.expectedFingerprint ?? null
            };

            this._armTimer();

            let sent = false;

            try {

                sent = this.router.sendTo(peerId, this.router.create(MESSAGE_TYPES.ELECTION_REQUEST, {}));

            } catch (error) {

                this._fail(error);

                return;
            }

            if (!sent) {
                this._fail(syncError("NO_CONNECTION", `Aucune connexion ouverte avec ${peerId}`));
            }
        });
    }


    async _handleInfo(message, from) {

        const pending = this.pending;

        // On ne traite que les lots du voisin interrogé
        if (!pending || pending.peerId !== from || pending.finishing) {
            return;
        }

        const { info, fromIndex, voters, isLast } = message.payload;

        if (fromIndex === 0) {

            pending.info = info;
            pending.voters = [];

        } else if (!pending.info || fromIndex !== pending.voters.length) {

            this._fail(syncError("OUT_OF_SEQUENCE", "Lot ELECTION_INFO hors séquence."));

            return;
        }

        if (pending.voters.length + voters.length > ELECTION_LIMITS.MAX_VOTERS) {

            this._fail(syncError("BAD_ELECTION", "Trop d'électeurs reçus."));

            return;
        }

        pending.voters.push(...voters);

        if (!isLast) {

            this._armTimer();

            return;
        }

        pending.finishing = true;

        try {

            const election = Election.fromParts(pending.info, pending.voters);

            if (pending.expectedSessionId && election.sessionId !== pending.expectedSessionId) {
                throw syncError("SESSION_MISMATCH", "Ce scrutin appartient à une autre session.");
            }

            if (pending.expectedFingerprint) {

                const fingerprint = await election.computeFingerprint();

                if (!Election.fingerprintMatches(fingerprint, pending.expectedFingerprint)) {
                    throw syncError("FINGERPRINT_MISMATCH", "L'empreinte du scrutin ne correspond pas.");
                }
            }

            // Arrêté ou remplacé pendant le calcul
            if (this.pending !== pending) {
                return;
            }

            this.election = election;

            clearTimeout(pending.timer);

            this.pending = null;

            pending.resolve(election);

        } catch (error) {

            if (this.pending === pending) {
                this._fail(error);
            }
        }
    }


    // Relancer le minuteur de silence (appelé à chaque lot reçu)
    _armTimer() {

        if (!this.pending) {
            return;
        }

        clearTimeout(this.pending.timer);

        const pending = this.pending;

        pending.timer = setTimeout(() => {

            if (this.pending === pending) {
                this._fail(syncError("TIMEOUT", `Délai dépassé (${this.timeoutMs} ms)`));
            }

        }, this.timeoutMs);
    }


    _fail(error) {

        if (!this.pending) {
            return;
        }

        const { reject, timer } = this.pending;

        clearTimeout(timer);

        this.pending = null;

        reject(error);
    }
}

export default ElectionInfoSync;