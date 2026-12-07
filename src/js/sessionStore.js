// Stockage local de l'organisateur : son identifiant et la liste de ses sessions.
export class SessionStore {

    static ORGANIZER_KEY = "p2pve.organizerId";
    static SESSIONS_KEY = "p2pve.sessions";
    static ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    static STATUSES = Object.freeze(["brouillon", "ouverte", "close"]);

    #storage;

    constructor(storage = globalThis.localStorage) {
        this.#storage = storage;
    }

    // Créé au premier accès, puis toujours le même sur ce navigateur
    getOrganizerId() {
        let id = this.#storage.getItem(SessionStore.ORGANIZER_KEY);
        if (!id) {
            id = "ORG-" + this.#randomCode(12);
            this.#storage.setItem(SessionStore.ORGANIZER_KEY, id);
        }
        return id;
    }

    list() {
        const owner = this.getOrganizerId();
        return this.#readAll()
            .filter(session => session.organizerId === owner)
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    get(sessionId) {
        return this.list().find(session => session.sessionId === sessionId) ?? null;
    }

    create({ title, endsAt = null }) {
        const all = this.#readAll();
        let sessionId;
        do {
            sessionId = this.#randomCode(8);
        } while (all.some(session => session.sessionId === sessionId));

        const session = {
            sessionId,
            organizerId: this.getOrganizerId(),
            title: String(title ?? "").trim(),
            endsAt,
            createdAt: Date.now(),
            status: "brouillon"
        };
        this.#writeAll([...all, session]);
        return session;
    }

    setStatus(sessionId, status) {
        if (!SessionStore.STATUSES.includes(status)) {
            throw new Error(`Statut inconnu : ${status}`);
        }
        this.#writeAll(this.#readAll().map(session =>
            session.sessionId === sessionId ? { ...session, status } : session
        ));
    }

    remove(sessionId) {
        this.#writeAll(this.#readAll().filter(session => session.sessionId !== sessionId));
    }

    #readAll() {
        try {
            const list = JSON.parse(this.#storage.getItem(SessionStore.SESSIONS_KEY));
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    }

    #writeAll(list) {
        this.#storage.setItem(SessionStore.SESSIONS_KEY, JSON.stringify(list));
    }

    // Tirage aléatoire sans biais : 252 = 7 x 36, les octets au-delà sont rejetés
    #randomCode(length) {
        let code = "";
        while (code.length < length) {
            const [byte] = crypto.getRandomValues(new Uint8Array(1));
            if (byte < 252) code += SessionStore.ALPHABET[byte % 36];
        }
        return code;
    }
}