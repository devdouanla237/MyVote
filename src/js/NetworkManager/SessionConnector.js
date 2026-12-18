// ============================================================
// 1. CONFIGURATION
// ============================================================

// Un Session ID doit contenir exactement 8 caractères.
export const SESSION_ID_PATTERN = /^[A-Z0-9]{8}$/;

// Délai maximal pour démarrer ou rejoindre une session.
export const HOST_TIMEOUT_MS = 10000;
export const JOIN_TIMEOUT_MS = 10000;


// ============================================================
// 2. CODES DES ERREURS
// ============================================================

export const SESSION_ERRORS = Object.freeze({
    INVALID_SESSION_ID: "INVALID_SESSION_ID",
    SESSION_NOT_FOUND: "SESSION_NOT_FOUND",
    SESSION_ID_TAKEN: "SESSION_ID_TAKEN",
    HOST_ALREADY_STARTED: "HOST_ALREADY_STARTED",
    TIMEOUT: "TIMEOUT",
    NETWORK_ERROR: "NETWORK_ERROR"
});


// Messages affichés à l'utilisateur.
const MESSAGES = {
    INVALID_SESSION_ID: "Le Session ID est invalide.",
    SESSION_NOT_FOUND: "Session introuvable. Vérifiez le Session ID.",
    SESSION_ID_TAKEN: "Ce Session ID est déjà utilisé.",
    HOST_ALREADY_STARTED: "L'hôte est déjà démarré.",
    TIMEOUT: "Le délai de 10 secondes est dépassé.",
    NETWORK_ERROR: "Problème de connexion réseau."
};


// ============================================================
// 3. CLASSE DES ERREURS PERSONNALISÉES
// ============================================================

export class SessionError extends Error {

    constructor(code, detail = null) {

        super(MESSAGES[code] || "Erreur inconnue.");

        this.name = "SessionError";
        this.code = code;
        this.detail = detail;
    }
}


// ============================================================
// 4. CLASSE SESSION CONNECTOR
// ============================================================

export class SessionConnector {

    // Gestionnaire réseau.
    #network;

    // Indique si l'utilisateur est organisateur.
    #isHost = false;

    // Indique si le démarrage est en cours.
    #starting = false;


    // --------------------------------------------------------
    // CONSTRUCTEUR
    // --------------------------------------------------------

    constructor(network) {

        if (!network) {
            throw new Error("NetworkManager requis.");
        }

        this.#network = network;
    }


    // --------------------------------------------------------
    // ACCESSEUR : SAVOIR SI L'UTILISATEUR EST HÔTE
    // --------------------------------------------------------

    get isHost() {
        return this.#isHost;
    }


    // ========================================================
    // 5. DÉMARRER UNE SESSION EN TANT QU'ORGANISATEUR
    // ========================================================

    async host(sessionId) {

        console.log("[SessionConnector] Démarrage de la session :", sessionId);


        // Vérifier si une session est déjà en cours de démarrage.
        if (this.#isHost || this.#starting) {
            throw new SessionError(SESSION_ERRORS.HOST_ALREADY_STARTED);
        }


        // Vérifier le format du Session ID.
        if (
            typeof sessionId !== "string" ||
            !SESSION_ID_PATTERN.test(sessionId)
        ) {
            throw new SessionError(SESSION_ERRORS.INVALID_SESSION_ID);
        }


        this.#starting = true;

        try {

            // Démarrer le réseau avec un délai maximal de 10 secondes.
            await this.#startNetwork(sessionId, HOST_TIMEOUT_MS);

            // Le réseau est prêt : l'utilisateur devient hôte.
            this.#isHost = true;

            console.log("[SessionConnector] Session créée :", sessionId);

            return sessionId;

        } catch (error) {

            console.error("[SessionConnector] Échec du démarrage :", error);

            // En cas d'échec, fermer le réseau.
           // this.#network.destroy();

            this.#isHost = false;

            // Identifier le type d'erreur.
            if (error instanceof SessionError) {
                throw error;
            }

            if (error?.type === "unavailable-id") {
                throw new SessionError(
                    SESSION_ERRORS.SESSION_ID_TAKEN,
                    error.message
                );
            }

            throw new SessionError(
                SESSION_ERRORS.NETWORK_ERROR,
                error?.message
            );

        } finally {

            // Le démarrage est terminé.
            this.#starting = false;
        }
    }


    // ========================================================
    // 6. MÉTHODE POUR INITIALISER LE RÉSEAU AVEC TIMEOUT
    // ========================================================

    async #startNetwork(sessionId, duration) {

        let timer;

        const timeout = new Promise((resolve, reject) => {

            timer = setTimeout(() => {

                reject(
                    new SessionError(SESSION_ERRORS.TIMEOUT)
                );

            }, duration);

        });

        try {

            // Attendre l'initialisation du réseau ou le timeout.
            await Promise.race([
                this.#network.init(sessionId),
                timeout
            ]);

        } finally {

            // Supprimer le minuteur.
            clearTimeout(timer);
        }
    }


    // ========================================================
    // 7. REJOINDRE UNE SESSION EN TANT QUE PARTICIPANT
    // ========================================================

    join(sessionId) {

        console.log("[SessionConnector] Tentative de connexion :", sessionId);


        // Nettoyer et normaliser le Session ID.
        const id = String(sessionId ?? "").trim().toUpperCase();


        // Vérifier le format.
        if (!SESSION_ID_PATTERN.test(id)) {

            return Promise.reject(
                new SessionError(SESSION_ERRORS.INVALID_SESSION_ID)
            );
        }


        const network = this.#network;


        return new Promise((resolve, reject) => {

            let timer;
            let finished = false;


            // ------------------------------------------------
            // Nettoyer les événements et le minuteur.
            // ------------------------------------------------

            const cleanup = () => {

                clearTimeout(timer);

                network.off("connection", onConnection);
                network.off("error", onError);

            };


            // ------------------------------------------------
            // Terminer la connexion une seule fois.
            // ------------------------------------------------

            const finish = (success, value) => {

                if (finished) return;

                finished = true;

                cleanup();

                if (success) {
                    resolve(value);
                } else {
                    reject(value);
                }
            };


            // ------------------------------------------------
            // Réception d'une connexion.
            // ------------------------------------------------

            function onConnection(peerId) {

                console.log("[SessionConnector] Pair connecté :", peerId);

                // Vérifier que le pair connecté est bien l'organisateur.
                if (peerId === id) {
                    finish(true, id);
                }
            }


            // ------------------------------------------------
            // Gestion des erreurs réseau.
            // ------------------------------------------------

            function onError(error) {

                console.error("[SessionConnector] Erreur :", error);

                if (error?.type === "peer-unavailable") {

                    finish(
                        false,
                        new SessionError(SESSION_ERRORS.SESSION_NOT_FOUND)
                    );

                    return;
                }

                finish(
                    false,
                    new SessionError(
                        SESSION_ERRORS.NETWORK_ERROR,
                        error?.message
                    )
                );
            }


            // ------------------------------------------------
            // Démarrer le délai d'attente.
            // ------------------------------------------------

            timer = setTimeout(() => {

                finish(
                    false,
                    new SessionError(SESSION_ERRORS.TIMEOUT)
                );

            }, JOIN_TIMEOUT_MS);


            // ------------------------------------------------
            // Écouter les événements AVANT la connexion.
            // ------------------------------------------------

            network.on("connection", onConnection);
            network.on("error", onError);


            // ------------------------------------------------
            // Initialiser le réseau si nécessaire.
            // ------------------------------------------------

            const peerId = network.getPeerId();

            let ready;

            if (peerId !== null) {

                // Le réseau est déjà initialisé.
                ready = Promise.resolve();

            } else {

                // Initialiser le réseau.
                ready = network.init();
            }


            // ------------------------------------------------
            // Lorsque le réseau est prêt, contacter l'hôte.
            // ------------------------------------------------

            ready
                .then(() => {

                    if (finished) return;

                    console.log("[SessionConnector] Connexion à l'hôte :", id);

                    network.connectTo(id);
                })
                .catch(error => {

                    finish(
                        false,
                        new SessionError(
                            SESSION_ERRORS.NETWORK_ERROR,
                            error?.message
                        )
                    );

                });

        });
    }
}


// Export par défaut.
export default SessionConnector;