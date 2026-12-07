// À utiliser depuis la page « Clés et lancement de session » (bouton « Démarrer la session »).
import { hostSession, network } from "./host.js";
import { startMesh } from "./mesh.js";
import { SessionStore } from "./sessionStore.js";

export class SessionError extends Error {
    constructor(code, message) {
        super(message);
        this.name = "SessionError";
        this.code = code;
    }
}

export class SessionOpener {

    #store;

    constructor(store = new SessionStore()) {
        this.#store = store;
    }

    // Lit ?session=XXXXXXXX dans l'adresse de la page
    static sessionIdFromUrl() {
        return new URLSearchParams(window.location.search).get("session");
    }

    /**
     * Ouvre la session : PeerJS démarre avec le sessionId comme peerId
     * (jamais avec l'identifiant de l'organisateur).
     * Après TIMEOUT, SESSION_ID_TAKEN ou NETWORK_ERROR, host.js a détruit
     * le réseau : le bouton « Réessayer » doit recharger la page.
     */
    async open(sessionId = SessionOpener.sessionIdFromUrl()) {
        const session = this.#store.get(sessionId);

        if (!session) {
            throw new SessionError("SESSION_NOT_FOUND", "Session introuvable sur ce navigateur.");
        }
        if (session.status === "close") {
            throw new SessionError("ELECTION_CLOSED", "Le scrutin est clos.");
        }

        await hostSession(session.sessionId);
        const mesh = startMesh(network, { isHost: true });
        this.#store.setStatus(session.sessionId, "ouverte");

        return { session: this.#store.get(session.sessionId), mesh };
    }
}