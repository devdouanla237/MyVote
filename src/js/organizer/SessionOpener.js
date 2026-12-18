import { SessionStore } from "./SessionStore.js";
import { SessionNode } from "../NetworkManager/SessionNode.js";

export class SessionOpenError extends Error {
    constructor(code, message) { super(message); this.name = "SessionOpenError"; this.code = code; }
}

export class SessionOpener {
    #store;
    constructor(store = new SessionStore()) { this.#store = store; }

    static sessionIdFromUrl() { return new URLSearchParams(window.location.search).get("session"); }

    /**
     * Le PeerId est le sessionId (jamais l'identifiant de l'organisateur).
     * Après TIMEOUT, SESSION_ID_TAKEN ou NETWORK_ERROR, le réseau est détruit :
     * « Réessayer » doit recharger la page.
     * @param {Election} [election]  fourni par la page de lancement (sinon l'hôte ne répond pas à ELECTION_REQUEST)
     */
    async open(sessionId = SessionOpener.sessionIdFromUrl(), { election = null } = {}) {
        const session = this.#store.get(sessionId);
        if (!session) throw new SessionOpenError("SESSION_NOT_FOUND", "Session introuvable sur ce navigateur.");
        if (session.status === "close") throw new SessionOpenError("ELECTION_CLOSED", "Le scrutin est clos.");

        const node = new SessionNode({ role: "organizer", election });
        await node.host(session.sessionId);
        this.#store.setStatus(session.sessionId, "ouverte");
        return { session: this.#store.get(session.sessionId), node };
    }
}