import { Peer } from "peerjs";

class NetworkManager {

    // Événements autorisés
    static EVENTS = [
        "open",
        "connection",
        "data",
        "close",
        "error",
        "disconnected",
        "reconnecting",
        "reconnected",
        "reconnectFailed"
    ];

    constructor(options = {}, reconnectOptions = {}) {

        this.options = options;

        // Configuration de la reconnexion
        this.reconnectOptions = {
            maxAttempts: 5,
            retryDelay: 3000,
            ...reconnectOptions
        };

        this.peer = null;
        this.peerId = null;

        this.listeners = {};

        NetworkManager.EVENTS.forEach(event => {
            this.listeners[event] = [];
        });

        // Connexions actuellement établies
        this.connections = {};

        // Participants connus
        this.knownPeers = new Set();

        // Compteurs de reconnexion
        this.peerAttempts = {};

        // Timers de reconnexion des participants
        this.peerTimers = {};

        // Timer de reconnexion au serveur PeerJS
        this.serverTimer = null;

        this.serverAttempts = 0;

        this.destroyed = false;

        this.cancelInit = null;
    }


    // ==========================================
    // GESTION DES ÉVÉNEMENTS
    // ==========================================

    on(event, callback) {

        if (!NetworkManager.EVENTS.includes(event)) {
            throw new Error(`Événement inconnu : ${event}`);
        }

        if (typeof callback !== "function") {
            throw new Error("Le callback doit être une fonction.");
        }

        if (this.destroyed) {
            throw new Error("NetworkManager a été détruit.");
        }

        this.listeners[event].push(callback);
    }


    off(event, callback) {

        if (!this.listeners[event]) return;

        this.listeners[event] = this.listeners[event].filter(
            listener => listener !== callback
        );
    }


    emit(event, data) {

        if (!this.listeners[event]) return;

        this.listeners[event].forEach(callback => {

            try {
                callback(data);
            } catch (error) {
                console.error("Erreur dans un écouteur :", error);
            }

        });
    }


    // ==========================================
    // INITIALISATION DE PEERJS
    // ==========================================

    init(customId = null) {

        if (this.destroyed) {
            throw new Error("NetworkManager a été détruit.");
        }

        if (this.peer) {
            throw new Error("Le réseau est déjà initialisé.");
        }

        return new Promise((resolve, reject) => {

            let completed = false;

            const finish = (callback, result) => {

                if (completed) return;

                completed = true;
                this.cancelInit = null;

                callback(result);
            };

            try {

                this.peer = customId
                    ? new Peer(customId, this.options)
                    : new Peer(this.options);


                // Identifiant obtenu ou connexion rétablie
                this.peer.on("open", id => {

                    if (this.destroyed) return;

                    const wasReconnecting = this.peerId !== null;

                    this.peerId = id;

                    this.serverAttempts = 0;

                    this.clearServerTimer();

                    console.log("PeerJS connecté :", id);

                    this.emit("open", id);

                    // Si c'est une reconnexion
                    if (wasReconnecting) {

                        console.log("Connexion au serveur rétablie.");

                        this.emit("reconnected", id);

                        // Retrouver les participants connus
                        this.reconnectKnownPeers();

                    }

                    finish(resolve, id);
                });


                // Un participant souhaite se connecter
                this.peer.on("connection", conn => {

                    if (!this.destroyed) {

                        console.log(
                            "Nouvelle connexion entrante :",
                            conn.peer
                        );

                        this.knownPeers.add(conn.peer);

                        this.registerConnection(conn);
                    }

                });


                // Perte de connexion au serveur PeerJS
                this.peer.on("disconnected", () => {

                    if (this.destroyed) return;

                    console.warn(
                        "Connexion au serveur PeerJS perdue."
                    );

                    this.emit("disconnected");

                    this.scheduleServerReconnect();

                });


                // Gestion des erreurs
                this.peer.on("error", error => {

                    console.error("Erreur PeerJS :", error);

                    this.emit("error", error);

                    finish(reject, error);
                });


                // Annulation de l'initialisation
                this.cancelInit = () => {

                    finish(
                        reject,
                        new Error("Initialisation annulée.")
                    );

                };

            } catch (error) {

                finish(reject, error);

            }

        });
    }


    // ==========================================
    // RECONNEXION AU SERVEUR PEERJS
    // ==========================================

    scheduleServerReconnect() {

        if (this.destroyed || !this.peer) return;

        if (this.serverTimer) return;

        if (this.serverAttempts >= this.reconnectOptions.maxAttempts) {

            console.error(
                "Nombre maximal de tentatives serveur atteint."
            );

            this.emit("reconnectFailed", {
                type: "server",
                attempts: this.serverAttempts
            });

            return;
        }

        this.serverTimer = setTimeout(() => {

            this.serverTimer = null;

            if (this.destroyed || !this.peer) return;

            if (!this.peer.disconnected) return;

            this.serverAttempts++;

            console.warn(
                `Reconnexion au serveur : tentative ${this.serverAttempts}`
            );

            this.emit("reconnecting", {
                type: "server",
                attempt: this.serverAttempts
            });

            try {

                this.peer.reconnect();

            } catch (error) {

                console.error(
                    "Impossible de relancer PeerJS :",
                    error
                );

                this.scheduleServerReconnect();

            }

        }, this.reconnectOptions.retryDelay);
    }


    clearServerTimer() {

        if (this.serverTimer) {

            clearTimeout(this.serverTimer);

            this.serverTimer = null;
        }
    }


    // ==========================================
    // ENREGISTRER UNE CONNEXION
    // ==========================================

    registerConnection(conn) {

        if (this.destroyed) return;

        const peerId = conn.peer;

        // Éviter les connexions en double
        const existing = this.connections[peerId];

        if (existing === conn) return;

        if (existing && existing.open) {

            conn.close();

            return;
        }

        if (existing) {
            existing.close();
        }

        this.connections[peerId] = conn;


        // Connexion ouverte
        conn.on("open", () => {

            if (this.destroyed) return;

            console.log(
                "Connexion ouverte avec :",
                peerId
            );

            const attempts = this.peerAttempts[peerId] || 0;

            // Réinitialiser les tentatives
            this.peerAttempts[peerId] = 0;

            this.clearPeerTimer(peerId);

            this.emit("connection", peerId);

            if (attempts > 0) {

                console.log(
                    "Reconnexion réussie avec :",
                    peerId
                );

                this.emit("reconnected", {
                    type: "peer",
                    peerId: peerId
                });

            }

        });


        // Réception d'un message
        conn.on("data", data => {

            if (this.destroyed) return;

            this.emit("data", {
                from: peerId,
                data: data
            });

        });


        // Fermeture de la connexion
        conn.on("close", () => {

            console.warn(
                "Connexion fermée avec :",
                peerId
            );

            if (this.connections[peerId] === conn) {

                delete this.connections[peerId];

            }

            if (!this.destroyed) {

                this.emit("close", peerId);

                // Essayer de retrouver le participant
                this.schedulePeerReconnect(peerId);

            }

        });


        // Erreur de connexion
        conn.on("error", error => {

            console.error(
                `Erreur de connexion avec ${peerId} :`,
                error
            );

            if (!this.destroyed) {
                this.emit("error", error);
            }

        });

    }


    // ==========================================
    // RECONNEXION À UN PARTICIPANT
    // ==========================================

    schedulePeerReconnect(peerId) {

        if (this.destroyed) return;

        // Ne pas reconnecter un participant oublié
        if (!this.knownPeers.has(peerId)) return;

        // Vérifier si une connexion existe déjà
        const conn = this.connections[peerId];

        if (conn && conn.open) return;

        // Éviter plusieurs timers pour le même participant
        if (this.peerTimers[peerId]) return;

        const attempts = this.peerAttempts[peerId] || 0;

        if (attempts >= this.reconnectOptions.maxAttempts) {

            console.error(
                `Reconnexion impossible avec ${peerId}.`
            );

            this.emit("reconnectFailed", {
                type: "peer",
                peerId: peerId,
                attempts: attempts
            });

            return;
        }

        this.peerTimers[peerId] = setTimeout(() => {

            delete this.peerTimers[peerId];

            if (this.destroyed) return;

            // Vérifier que le participant est toujours connu
            if (!this.knownPeers.has(peerId)) return;

            // Vérifier si une connexion existe déjà
            const current = this.connections[peerId];

            if (current) return;

            this.peerAttempts[peerId] =
                (this.peerAttempts[peerId] || 0) + 1;

            console.warn(
                `Reconnexion avec ${peerId} : tentative ${this.peerAttempts[peerId]}`
            );

            this.emit("reconnecting", {
                type: "peer",
                peerId: peerId,
                attempt: this.peerAttempts[peerId]
            });

            try {

                this.connectTo(peerId);

            } catch (error) {

                console.error(
                    "Erreur pendant la reconnexion :",
                    error
                );

                this.schedulePeerReconnect(peerId);

            }

        }, this.reconnectOptions.retryDelay);
    }


    // Supprimer le timer d'un participant
    clearPeerTimer(peerId) {

        if (this.peerTimers[peerId]) {

            clearTimeout(this.peerTimers[peerId]);

            delete this.peerTimers[peerId];
        }
    }


    // Reconnecter les participants connus
    reconnectKnownPeers() {

        if (this.destroyed) return;

        console.log(
            "Vérification des participants connus..."
        );

        this.knownPeers.forEach(peerId => {

            const conn = this.connections[peerId];

            if (!conn) {

                this.schedulePeerReconnect(peerId);

            }

        });

    }


    // ==========================================
    // CONNEXION À UN PARTICIPANT
    // ==========================================

    connectTo(peerId) {

        if (!this.peer || this.destroyed) {

            throw new Error(
                "Le réseau n'est pas initialisé."
            );

        }

        if (!peerId || peerId === this.peerId) {

            throw new Error(
                "Identifiant du participant invalide."
            );

        }

        // Enregistrer le participant
        this.knownPeers.add(peerId);

        // Annuler un ancien timer
        this.clearPeerTimer(peerId);

        // Vérifier si une connexion existe déjà
        const existing = this.connections[peerId];

        if (existing) {

            return existing;

        }

        console.log(
            "Connexion vers le participant :",
            peerId
        );

        const conn = this.peer.connect(peerId);

        this.registerConnection(conn);

        return conn;
    }


    // ==========================================
    // ENVOYER UN MESSAGE
    // ==========================================

    send(peerId, message) {

        const conn = this.connections[peerId];

        if (!conn || !conn.open) {

            throw new Error(
                `Aucune connexion ouverte avec ${peerId}`
            );

        }

        conn.send(message);

        console.log(
            "Message envoyé à :",
            peerId
        );
    }


    // ==========================================
    // OUBLIER UN PARTICIPANT
    // ==========================================

    disconnectFrom(peerId) {

        // Ne plus essayer de reconnecter ce participant
        this.knownPeers.delete(peerId);

        this.clearPeerTimer(peerId);

        delete this.peerAttempts[peerId];

        const conn = this.connections[peerId];

        if (conn) {

            delete this.connections[peerId];

            conn.close();

        }

        console.log(
            "Participant supprimé :",
            peerId
        );
    }


    // ==========================================
    // OBTENIR SON IDENTIFIANT
    // ==========================================

    getPeerId() {

        return this.peerId;
    }


    // ==========================================
    // DÉTRUIRE LE GESTIONNAIRE  a supprimer pour l'instant
    // ==========================================

   /* destroy() {

        if (this.destroyed) return;

        console.log("Destruction du NetworkManager...");

        this.destroyed = true;

        // Annuler l'initialisation
        if (this.cancelInit) {

            this.cancelInit();

        }

        // Annuler le timer serveur
        this.clearServerTimer();

        // Annuler tous les timers des participants
        Object.keys(this.peerTimers).forEach(peerId => {

            this.clearPeerTimer(peerId);

        });

        // Fermer toutes les connexions
        Object.values(this.connections).forEach(conn => {

            conn.close();

        });

        // Détruire PeerJS
        if (this.peer) {

            this.peer.destroy();

        }

        // Réinitialiser les attributs
        this.peer = null;
        this.peerId = null;

        this.connections = {};
        this.knownPeers.clear();

        this.peerAttempts = {};
        this.peerTimers = {};

        this.serverAttempts = 0;

        // Supprimer les écouteurs
        Object.keys(this.listeners).forEach(event => {

            this.listeners[event] = [];

        });

        console.log("NetworkManager détruit.");
    }*/

}

export default NetworkManager;