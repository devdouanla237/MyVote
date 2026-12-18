import NetworkManager from "./NetworkManager.js";
import { SessionConnector } from "./SessionConnector.js";
import { MessageRouter, MESSAGE_TYPES } from "./router.js";
import { PeerMesh } from "./PeerMesh.js";
import { PeerReconnector } from "./PeerReconnector.js";
import { LedgerSync } from "./LedgerSync.js";
import { BlockGossip } from "./BlockGossip.js";
import { ElectionInfoSync } from "../election/ElectionInfoSync.js";
import { Ledger } from "../ledger/Ledger.js";

// Sauvegarde locale du registre (survit à un rafraîchissement)
import { LedgerRepository } from "../ledger/LedgerRepository.js";
import { attachPersistence } from "../ledger/ledgerPersistence.js";

export class SessionNode {

    #role;
    #network;
    #router;
    #connector;
    #ledger;
    #election;
    #repo;
    #persist;
    #detachPersistence = null;
    #mesh = null;
    #reconnector = null;
    #sync = null;
    #gossip = null;
    #electionSync = null;

    /**
     * @param {object} options
     * @param {"organizer"|"voter"} options.role
     * @param {NetworkManager} [options.network]
     * @param {MessageRouter}  [options.router]
     * @param {Ledger}         [options.ledger]
     * @param {Election}       [options.election]  connu de l'hôte dès le départ
     * @param {boolean}        [options.autoSync]  synchro automatique à "mesh-ready"
     * @param {LedgerRepository} [options.repo]    sauvegarde locale (une par défaut)
     * @param {boolean}        [options.persist]   false pour désactiver la sauvegarde locale
     */
    constructor({
        role, network, router, ledger, election = null, autoSync = true,
        repo, persist = true
    } = {}) {

        if (!["organizer", "voter"].includes(role)) {
            throw new Error('role : "organizer" ou "voter" attendu.');
        }

        this.#role = role;
        this.#network = network ?? new NetworkManager();
        this.#router = router ?? new MessageRouter();
        this.#connector = new SessionConnector(this.#network);
        this.#ledger = ledger ?? new Ledger();
        this.#election = election;
        this.#persist = persist;
        this.#repo = repo ?? new LedgerRepository();
        this.autoSync = autoSync;

        // Nombre de blocs rechargés depuis le stockage local (renseigné par host / join)
        this.restoredBlocks = 0;
    }

    get role() { return this.#role; }
    get network() { return this.#network; }
    get router() { return this.#router; }
    get ledger() { return this.#ledger; }
    get repo() { return this.#repo; }
    get mesh() { return this.#mesh; }
    get sync() { return this.#sync; }
    get reconnector() { return this.#reconnector; }
    get election() { return this.#electionSync?.getElection() ?? this.#election; }

    // ---------------------------------------------------------- hôte
    async host(sessionId) {
        await this.#connector.host(sessionId);
        await this.#restoreLedger(sessionId);
        this.#assemble({ isHost: true });
        return sessionId;
    }

    // -------------------------------------------------------- invité
    // Les modules sont démarrés avant "mesh-ready" : la synchro du registre
    // se déclenche donc toute seule quand le maillage est prêt.
    async join(sessionId) {
        const hostId = await this.#connector.join(sessionId);
        await this.#restoreLedger(sessionId);
        this.#assemble({ isHost: false, hostId });
        return hostId;
    }

    // Recharge les blocs sauvegardés puis sauvegarde chaque nouveau bloc.
    // Doit être fait AVANT de créer LedgerSync (donc avant #assemble) :
    // la synchro demandera alors seulement les blocs manquants.
    async #restoreLedger(sessionId) {

        if (!this.#persist) {
            return;
        }

        try {

            const { restored, detach } = await attachPersistence(
                this.#ledger,
                sessionId,
                this.#repo
            );

            this.restoredBlocks = restored;
            this.#detachPersistence = detach;

        } catch (error) {

            // La sauvegarde est un plus : sa panne ne doit pas empêcher de voter
            console.warn("[SessionNode] persistance indisponible :", error.message);
        }
    }

    #assemble({ isHost, hostId }) {

        this.#mesh = new PeerMesh(this.#network, {
            isHost,
            hostId,
            role: this.#role,
            router: this.#router
        }).start();

        this.#reconnector = new PeerReconnector(this.#mesh).start();

        this.#sync = new LedgerSync({
            ledger: this.#ledger,
            mesh: this.autoSync ? this.#mesh : null,
            router: this.#router
        }).start();

        // BALLOT_BLOCK : les votes des autres nœuds entrent dans notre registre
        this.#gossip = new BlockGossip({ router: this.#router, ledger: this.#ledger }).start();

        // ELECTION_REQUEST / ELECTION_INFO : à ajouter à router.js (étape 3).
        // D'ici là, on ignore ce module au lieu de planter.
        if (MESSAGE_TYPES.ELECTION_REQUEST && MESSAGE_TYPES.ELECTION_INFO) {
            this.#electionSync = new ElectionInfoSync({
                election: this.#election,
                hostId: isHost ? null : hostId,
                router: this.#router
            }).start();
        }
    }

    // Charge le scrutin depuis l'hôte (électeur), avant de synchroniser le registre
    requestElection(sessionId) {
        if (!this.#electionSync) {
            return Promise.reject(new Error("ElectionInfoSync indisponible (voir étape 3)."));
        }
        return this.#electionSync.request(undefined, { expectedSessionId: sessionId });
    }

    getPeers() {
        return this.#mesh?.getPeers() ?? [];
    }

    leave() {
        this.#detachPersistence?.();
        this.#detachPersistence = null;
        this.#electionSync?.stop();
        this.#gossip?.stop();
        this.#sync?.stop();
        this.#reconnector?.stop();
        this.#mesh?.stop();
        this.#router.detach();
        //a revoir //this.#network.destroy();
        this.#electionSync = this.#gossip = this.#sync = this.#reconnector = this.#mesh = null;
    }
}

export default SessionNode;