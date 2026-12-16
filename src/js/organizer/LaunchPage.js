/**
 * lancement.js
 *
 * Page « Lancement de la session » (étape 3 de l'organisateur).
 *
 * RESPONSABILITÉS :
 *   1. Lire le brouillon du scrutin.
 *   2. Charger le registre des électeurs.
 *   3. Générer ou récupérer les clés cryptographiques.
 *   4. Construire ou récupérer le scrutin.
 *   5. Démarrer le réseau PeerJS.
 *   6. Restaurer le registre sauvegardé, puis synchroniser.
 *
 * SÉCURITÉ :
 *   - Les jetons en clair ne sont pas transmis sur le réseau.
 *   - Les électeurs sont identifiés par leurs empreintes SHA-256.
 *   - La clé privée reste sur l'appareil de l'organisateur.
 */
import { BlockGossip } from "../NetworkManager/BlockGossip.js";
import { router } from "../NetworkManager/router.js";

import { generateKeyPair } from "../crypto/keys.js";

import { Election } from "../election/Election.js";
import { ElectionInfoSync } from "../election/ElectionInfoSync.js";

import { network, hostSession } from "../NetworkManager/host.js";
import { startMesh } from "../NetworkManager/PeerMesh.js";
import { startSync } from "../NetworkManager/LedgerSync.js";

import { RegistryVault } from "./RegistryVault.js";
import TokenHasher from "./TokenHasher.js";

import { SessionStore } from "./SessionStore.js";

import { Ledger } from "../ledger/Ledger.js";
import { BlockValidator } from "../ledger/BlockValidator.js";

// Sauvegarde locale du registre (survit à un rafraîchissement)
import { LedgerRepository } from "../ledger/LedgerRepository.js";
import { attachPersistence } from "../ledger/ledgerPersistence.js";


/* =========================================================
   CONFIGURATION
========================================================= */

const DRAFT_KEY = "p2pve.ballotDraft";

const keysKey = id => `p2pve.keys.${id}`;
const electionKey = id => `p2pve.election.${id}`;


/* =========================================================
   OUTILS DE STOCKAGE
========================================================= */

const root = document.documentElement;

const $ = id => document.getElementById(id);

/**
 * Lire une donnée dans localStorage.
 *
 * Retourne null si la donnée n'existe pas
 * ou si elle ne peut pas être décodée.
 */
const read = key => {

    try {

        return JSON.parse(localStorage.getItem(key) || "null");

    } catch (error) {

        console.error("[Lancement] Erreur de lecture :", key, error);

        return null;
    }
};


/**
 * Enregistrer une donnée dans localStorage.
 *
 * Retourne :
 *   true  -> enregistrement réussi
 *   false -> échec de l'enregistrement
 */
const write = (key, value) => {

    try {

        localStorage.setItem(key, JSON.stringify(value));

        return true;

    } catch (error) {

        console.error("[Lancement] Erreur d'enregistrement :", key, error);

        return false;
    }
};


/* =========================================================
   TEXTES DYNAMIQUES : FRANÇAIS / ANGLAIS
========================================================= */

const TEXTS = {

    fr: {

        types: {
            single: "Unique",
            multiple: "Multiple",
            weighted: "Pondéré"
        },

        choices: "{n} choix",

        voters: "{n} électeur(s)",

        votersW: "{n} électeur(s) · {w} voix",

        noDraft: [
            "Aucun scrutin défini.",
            "Créez d'abord le scrutin.",
            "Créer le scrutin"
        ],

        noRegistry: [
            "Registre indisponible.",
            "Aucun électeur n'a pu être relu (liste vide ou onglet fermé).",
            "Retour au registre"
        ],

        keysDone: "Paire RSA-OAEP 2048 bits générée.",

        keysReused: "Clés existantes reprises.",

        electionDone: "{n} jeton(s) transformé(s) en tokenHash (SHA-256 avec sel).",

        electionReused: "Scrutin existant repris.",

        networkWait: "Connexion au serveur de signalisation…",

        networkDone: "Hôte prêt : les électeurs peuvent rejoindre.",

        networkWarn: "Hôte prêt, mais la diffusion du scrutin est indisponible (voir router.js).",

        errors: {

            SESSION_ID_TAKEN: "Ce Session ID est déjà utilisé. Rechargez la page.",

            TIMEOUT: "Le serveur ne répond pas (10 secondes). Rechargez la page puis réessayez.",

            NETWORK_ERROR: "Problème de connexion. Vérifiez Internet, rechargez la page puis réessayez.",

            HOST_ALREADY_STARTED: "La session est déjà démarrée dans cet onglet.",

            SAVE: "Impossible d'enregistrer les données sur cet appareil (stockage plein ou bloqué).",

            DEFAULT: "Une erreur est survenue : "
        },

        start: "Démarrer la session",

        starting: "Démarrage…",

        retry: "Recharger et réessayer",

        net: {

            on: "Session ouverte · {n} électeur(s)",

            off: "Session non démarrée"
        },

        copied: "Session ID copié.",

        copyFail: "Copie impossible : sélectionnez le code à la main.",

        backup: "Clé privée enregistrée dans un fichier. Conservez-le en lieu sûr."
    },


    en: {

        types: {
            single: "Single",
            multiple: "Multiple",
            weighted: "Weighted"
        },

        choices: "{n} choices",

        voters: "{n} voter(s)",

        votersW: "{n} voter(s) · {w} votes",

        noDraft: [
            "No ballot defined.",
            "Create the ballot first.",
            "Create the ballot"
        ],

        noRegistry: [
            "Register unavailable.",
            "No voter could be read back (empty list or tab closed).",
            "Back to the register"
        ],

        keysDone: "RSA-OAEP 2048-bit key pair generated.",

        keysReused: "Existing keys reused.",

        electionDone: "{n} token(s) converted to tokenHash (SHA-256 with salt).",

        electionReused: "Existing ballot reused.",

        networkWait: "Connecting to the signaling server…",

        networkDone: "Host ready: voters can join.",

        networkWarn: "Host ready, but ballot broadcasting is unavailable (see router.js).",

        errors: {

            SESSION_ID_TAKEN: "This Session ID is already in use. Reload the page.",

            TIMEOUT: "The server is not responding (10 seconds). Reload the page and try again.",

            NETWORK_ERROR: "Connection problem. Check your Internet, reload the page and try again.",

            HOST_ALREADY_STARTED: "The session is already started in this tab.",

            SAVE: "Could not save data on this device (storage full or blocked).",

            DEFAULT: "An error occurred: "
        },

        start: "Start the session",

        starting: "Starting…",

        retry: "Reload and retry",

        net: {

            on: "Session open · {n} voter(s)",

            off: "Session not started"
        },

        copied: "Session ID copied.",

        copyFail: "Copy failed: select the code manually.",

        backup: "Private key saved to a file. Keep it somewhere safe."
    }
};


/**
 * Retourne la langue actuelle.
 */
const lang = () => root.lang === "en" ? "en" : "fr";


/**
 * Retourne les textes de la langue actuelle.
 */
const T = () => TEXTS[lang()];


/**
 * Remplacer les variables d'un texte.
 *
 * Exemple :
 * fill("Bonjour {name}", { name: "Anael" })
 */
const fill = (text, vars = {}) => {

    return text.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");
};


/* =========================================================
   CLASSE PRINCIPALE : LAUNCH PAGE
========================================================= */

class LaunchPage {

    // Gestionnaire du registre des électeurs.
    #registryVault = new RegistryVault();

    // Gestionnaire des sessions.
    #store = new SessionStore();

    // Sauvegarde locale (IndexedDB) du registre des blocs.
    #repo = new LedgerRepository();

    // Brouillon du scrutin.
    #draft = null;

    // Électeurs chargés depuis le registre.
    #entries = [];

    // Clés et scrutin déjà enregistrés.
    #stored = null;

    // Session actuelle.
    #session = null;

    // Scrutin actuel.
    #election = null;

    // Paire de clés cryptographiques.
    #keys = null;

    // Réseau P2P.
    #mesh = null;

    // Indique si le réseau a été démarré.
    #launched = false;

    // Dernier état des différentes étapes.
    #lastTaskState = {};

    // Registre des blocs.
    #ledger = null;

    // Synchronisation du registre.
    #sync = null;


    /* =====================================================
       INITIALISATION
    ===================================================== */

    async init() {

        console.log("[Lancement] Initialisation de la page.");

        // 1. Lire le brouillon du scrutin.
        this.#draft = this.#readDraft();

        // 2. Récupérer la session présente dans l'URL.
        const params = new URLSearchParams(location.search);

        const sessionId = params.get("session");

        this.#session = this.#store.get(sessionId);

        // 3. Vérifier si les clés et le scrutin existent déjà.
        if (this.#session) {

            const keys = read(keysKey(this.#session.sessionId));

            const election = read(electionKey(this.#session.sessionId));

            if (keys && election) {

                this.#stored = {
                    keys,
                    election
                };

                console.log("[Lancement] Clés et scrutin existants détectés.");
            }
        }

        // 4. Vérifier la présence du brouillon.
        if (!this.#draft && !this.#stored) {

            console.warn("[Lancement] Aucun brouillon disponible.");

            return this.#blockWith("noDraft", "create-scrutin.html");
        }

        // 5. Charger le registre si le scrutin n'est pas déjà préparé.
        if (!this.#stored) {

            console.log("[Lancement] Lecture du registre des électeurs...");

            try {

                const registry = await this.#registryVault.load();

                console.log("[Lancement] État du registre :", registry.status);

                // Vérifier que le registre est disponible.
                if (registry.status !== "ok") {

                    console.warn("[Lancement] Registre indisponible.");

                    return this.#blockWith("noRegistry", "registre.html");
                }

                // Récupérer les électeurs.
                this.#entries = registry.entries;

                console.log(
                    "[Lancement] Nombre d'électeurs chargés :",
                    this.#entries.length
                );

                // Vérifier que le registre n'est pas vide.
                if (this.#entries.length === 0) {

                    console.warn("[Lancement] Le registre est vide.");

                    return this.#blockWith("noRegistry", "registre.html");
                }

            } catch (error) {

                console.error(
                    "[Lancement] Erreur de lecture du registre :",
                    error
                );

                return this.#blockWith("noRegistry", "registre.html");
            }
        }

        // 6. Initialiser les événements de la page.
        this.#bindEvents();

        // 7. Afficher le récapitulatif.
        this.#renderRecap();

        $("launchBtn").disabled = false;

        // 8. Observer les changements de langue.
        new MutationObserver(() => {

            this.#refreshTexts();

        }).observe(root, {

            attributes: true,

            attributeFilter: ["lang"]
        });

        // 9. Nettoyer le réseau à la fermeture de la page.
        window.addEventListener("beforeunload", () => {

            if (this.#launched) {

                console.log("[Lancement] Fermeture du réseau.");

                network.destroy();
            }
        });

        this.#refreshTexts();

        console.log("[Lancement] Initialisation terminée.");
    }


    /* =====================================================
       LECTURE DU BROUILLON
    ===================================================== */

    #readDraft() {

        const draft = read(DRAFT_KEY);

        if (!draft || !draft.title || !Array.isArray(draft.choices)) {

            console.warn("[Lancement] Brouillon invalide ou absent.");

            return null;
        }

        return draft;
    }


    /* =====================================================
       AFFICHAGE DES ERREURS DE PRÉPARATION
    ===================================================== */

    #blockWith(key, link) {

        const [title, text, label] = T()[key];

        $("missingTitle").textContent = title;

        $("missingText").textContent = text;

        $("missingLink").textContent = label;

        $("missingLink").href = link;

        $("missing").hidden = false;

        $("launchBtn").disabled = true;

        $("recapCard").hidden = true;
    }


    /* =====================================================
       AFFICHAGE DU RÉCAPITULATIF
    ===================================================== */

    #renderRecap() {

        const source = this.#stored?.election ?? this.#draft;

        const endMs = this.#stored?.election
            ? source.endsAt
            : Date.parse(source.endAt);

        const voters = this.#stored?.election
            ? source.voters.length
            : this.#entries.length;

        const total = this.#stored?.election

            ? source.voters.reduce((sum, voter) => sum + voter.weight, 0)

            : this.#entries.reduce((sum, entry) => sum + entry.weight, 0);

        const weighted = source.type === "weighted";

        $("rcTitle").textContent = source.title;

        $("rcType").textContent = T().types[source.type] ?? source.type;

        $("rcEnd").textContent = new Date(endMs).toLocaleString(lang(), {

            dateStyle: "medium",

            timeStyle: "short"
        });

        $("rcChoices").textContent = fill(T().choices, {

            n: source.choices.length
        });

        $("rcVoters").textContent = fill(

            weighted ? T().votersW : T().voters,

            {
                n: voters,
                w: total
            }
        );
    }


    /* =====================================================
       ACTUALISATION DES TEXTES
    ===================================================== */

    #refreshTexts() {

        if (this.#draft || this.#stored) {

            this.#renderRecap();
        }

        $("launchLabel").textContent =

            $("launchBtn").classList.contains("is-loading")

                ? T().starting

                : T().start;

        Object.entries(this.#lastTaskState).forEach(([task, state]) => {

            this.#setTask(

                task,

                state.status,

                state.key,

                state.vars
            );
        });

        this.#renderNet();
    }


    /* =====================================================
       AFFICHAGE DE L'ÉTAT DES ÉTAPES
    ===================================================== */

    #setTask(task, status, key = null, vars = {}) {

        this.#lastTaskState[task] = {

            status,

            key,

            vars
        };

        const li = document.querySelector(

            `.task[data-task="${task}"]`
        );

        if (!li) return;

        li.dataset.status = status;

        li.querySelector(".task__detail").textContent =

            key ? fill(T()[key], vars) : "";
    }


    /* =====================================================
       AFFICHAGE DE L'ÉTAT DU RÉSEAU
    ===================================================== */

    #renderNet() {

        const n = this.#mesh

            ? this.#mesh.getPeers().length

            : 0;

        $("net").dataset.state = this.#launched

            ? "online"

            : "offline";

        $("netLabel").textContent = this.#launched

            ? fill(T().net.on, { n })

            : T().net.off;

        $("peerCount").textContent = String(n);
    }


    /* =====================================================
       NOTIFICATIONS
    ===================================================== */

    #toast(message, kind = "info") {

        const el = Object.assign(

            document.createElement("div"),

            {
                className: `toast toast--${kind}`,

                textContent: message
            }
        );

        $("toasts").append(el);

        setTimeout(() => el.remove(), 4500);
    }


    /* =====================================================
       GESTION DES ÉVÉNEMENTS
    ===================================================== */

    #bindEvents() {

        // Bouton de démarrage.
        $("launchBtn").addEventListener("click", () => {

            this.#launch();
        });

        // Bouton de copie du Session ID.
        $("copyId").addEventListener("click", async () => {

            try {

                await navigator.clipboard.writeText(

                    $("sessionId").textContent
                );

                this.#toast(T().copied, "success");

            } catch (error) {

                console.error("[Lancement] Échec de la copie :", error);

                this.#toast(T().copyFail, "error");
            }
        });

        // Bouton de sauvegarde de la clé privée.
        $("backupKey").addEventListener("click", () => {

            this.#downloadKey();
        });
    }


    /* =====================================================
       GESTION DU BOUTON DE DÉMARRAGE
    ===================================================== */

    #setBusy(on) {

        const btn = $("launchBtn");

        btn.disabled = on;

        btn.classList.toggle("is-loading", on);

        btn.setAttribute("aria-busy", String(on));

        $("spinner").hidden = !on;

        $("launchLabel").textContent = on

            ? T().starting

            : T().start;
    }


    /* =====================================================
       DÉMARRAGE DE LA SESSION
    ===================================================== */

    async #launch() {

        console.log("[Lancement] Démarrage de la session.");

        $("errorBox").hidden = true;

        this.#setBusy(true);

        ["keys", "election", "network"].forEach(task => {

            this.#setTask(task, "pending");
        });

        let step = "keys";

        try {

            // Créer une session si aucune session n'existe.
            this.#session ??= this.#createSession();

            const id = this.#session.sessionId;

            // Ajouter le Session ID dans l'adresse.
            history.replaceState(null, "", `?session=${id}`);

            // ÉTAPE 1 : préparation des clés.
            step = "keys";

            await this.#prepareKeys(id);

            // ÉTAPE 2 : préparation du scrutin.
            step = "election";

            await this.#prepareElection(id);

            // ÉTAPE 3 : démarrage du réseau.
            step = "network";

            await this.#openNetwork(id);

            // Afficher l'interface de session ouverte.
            await this.#showLive(id);

        } catch (error) {

            console.error(

                `[Lancement] Échec pendant l'étape ${step} :`,

                error
            );

            this.#setTask(step, "error");

            this.#fail(error, step);
        }
    }


    /* =====================================================
       CRÉATION DE LA SESSION
    ===================================================== */

    #createSession() {

        console.log("[Lancement] Création d'une nouvelle session.");

        return this.#store.create({

            title: this.#draft.title,

            endsAt: Date.parse(this.#draft.endAt)
        });
    }


    /* =====================================================
       PRÉPARATION DES CLÉS CRYPTOGRAPHIQUES
    ===================================================== */

    async #prepareKeys(id) {

        this.#setTask("keys", "active");

        // Réutiliser les clés déjà enregistrées.
        if (this.#stored) {

            this.#keys = this.#stored.keys;

            console.log("[Lancement] Réutilisation des clés existantes.");

            this.#setTask("keys", "done", "keysReused");

            return;
        }

        // Générer une nouvelle paire de clés.
        console.log("[Lancement] Génération des clés RSA-OAEP.");

        this.#keys = await generateKeyPair();

        // Enregistrer les clés.
        if (!write(keysKey(id), this.#keys)) {

            throw this.#coded("SAVE");
        }

        console.log("[Lancement] Clés enregistrées.");

        this.#setTask("keys", "done", "keysDone");
    }


    /* =====================================================
       PRÉPARATION DU SCRUTIN
    ===================================================== */

    async #prepareElection(id) {

        this.#setTask("election", "active");

        // Réutiliser le scrutin déjà enregistré.
        if (this.#stored) {

            console.log("[Lancement] Réutilisation du scrutin existant.");

            this.#election = Election.fromJSON(

                this.#stored.election
            );

            this.#setTask("election", "done", "electionReused");

            return;
        }

        /*
         * Création du gestionnaire de hachage.
         *
         * TokenHasher génère automatiquement un nouveau sel
         * lorsqu'aucun sel n'est fourni au constructeur.
         */
        const hasher = new TokenHasher();

        // Récupérer le sel de la session.
        const salt = hasher.salt;

        console.log("[Lancement] Sel de session généré.");

        /*
         * Transformer les jetons en empreintes.
         *
         * Chaque électeur est transformé en :
         * {
         *     tokenHash: "...",
         *     weight: 1
         * }
         *
         * Les jetons en clair ne sont pas conservés
         * dans les données du scrutin.
         */
        const voters = await hasher.buildVoters(this.#entries);

        console.log(

            "[Lancement] Nombre d'électeurs transformés :",

            voters.length
        );

        // Construire le scrutin.
        this.#election = Election.fromDraft(this.#draft, {

            sessionId: id,

            publicKey: this.#keys.publicKey,

            salt,

            voters
        });

        console.log("[Lancement] Scrutin construit.");

        // Enregistrer le scrutin.
        if (!write(electionKey(id), this.#election.toJSON())) {

            throw this.#coded("SAVE");
        }

        console.log("[Lancement] Scrutin enregistré.");

        this.#setTask("election", "done", "electionDone", {

            n: voters.length
        });
    }


    /* =====================================================
       DÉMARRAGE DU RÉSEAU P2P
    ===================================================== */

    async #openNetwork(id) {

        this.#setTask("network", "active", "networkWait");

        console.log("[Lancement] Connexion au réseau PeerJS.");

        // Démarrer l'hôte.
        await hostSession(id);

        console.log("[Lancement] Hôte PeerJS démarré.");

        // Construire le réseau maillé.
        this.#mesh = startMesh(network, {

            isHost: true
        });

        this.#launched = true;

        // Actualiser le nombre d'électeurs connectés.
        this.#mesh.on("peer-joined", () => {

            console.log("[Lancement] Un pair a rejoint.");

            this.#renderNet();
        });

        this.#mesh.on("peer-left", () => {

            console.log("[Lancement] Un pair a quitté.");

            this.#renderNet();
        });


        /* -----------------------------------------------
           INITIALISATION DU LEDGER
        ------------------------------------------------ */

        this.#ledger = new Ledger({

            validator: new BlockValidator({

                isAuthorized: hash => this.#election.isAuthorized(hash)
            })
        });

        /*
         * PERSISTANCE : recharge les blocs sauvegardés (après un
         * rafraîchissement) puis sauvegarde chaque nouveau bloc.
         * Doit être fait AVANT startSync.
         */
        const { restored } = await attachPersistence(

            this.#ledger,

            id,

            this.#repo
        );

        console.log("[Lancement] Blocs restaurés depuis le stockage local :", restored);


        // Démarrer la synchronisation du registre.
        this.#sync = startSync({

            ledger: this.#ledger,

            mesh: this.#mesh
        });

        // Démarrer la diffusion des blocs.
        new BlockGossip({

            router,

            ledger: this.#ledger

        }).start();

        console.log(

            "[Lancement] LedgerSync démarré | blocs =",

            this.#ledger.getLength()
        );


        /* -----------------------------------------------
           DIFFUSION DES INFORMATIONS DU SCRUTIN
        ------------------------------------------------ */

        let broadcast = true;

        try {

            new ElectionInfoSync({

                election: this.#election

            }).start();

            console.log("[Lancement] Diffusion du scrutin démarrée.");

        } catch (error) {

            broadcast = false;

            console.warn(

                "[Lancement] ElectionInfoSync indisponible :",

                error.message
            );
        }

        // Modifier le statut de la session.
        this.#store.setStatus(id, "ouverte");

        // Actualiser l'état de l'étape réseau.
        this.#setTask(

            "network",

            broadcast ? "done" : "warning",

            broadcast ? "networkDone" : "networkWarn"
        );
    }


    /* =====================================================
       AFFICHAGE DE LA SESSION OUVERTE
    ===================================================== */

    async #showLive(id) {

        $("sessionId").textContent = id;

        // Calculer l'empreinte du scrutin.
        const fingerprint = await this.#election.computeFingerprint();

        $("fingerprint").textContent = Election.formatFingerprint(

            fingerprint
        );

        // Afficher la carte de session active.
        $("liveCard").hidden = false;

        $("launchCard").querySelector(".actions").hidden = true;

        this.#renderNet();

        $("liveCard").scrollIntoView({

            behavior: "smooth",

            block: "start"
        });

        console.log("[Lancement] Session ouverte avec succès.");
    }


    /* =====================================================
       CRÉATION D'ERREURS IDENTIFIABLES
    ===================================================== */

    #coded(code) {

        const error = new Error(code);

        error.code = code;

        return error;
    }


    /* =====================================================
       GESTION DES ERREURS
    ===================================================== */

    #fail(error, step) {

        const errors = T().errors;

        const message = errors[error.code]

            ?? errors.DEFAULT + (error.message ?? "");

        const box = $("errorBox");

        box.textContent = message;

        box.hidden = false;

        this.#setBusy(false);

        /*
         * Après un échec réseau, il est préférable
         * de recharger la page pour réinitialiser
         * correctement la connexion PeerJS.
         */
        if (step === "network" && error.code !== "HOST_ALREADY_STARTED") {

            const btn = $("launchBtn");

            $("launchLabel").textContent = T().retry;

            btn.replaceWith(btn.cloneNode(true));

            $("launchBtn").addEventListener("click", () => {

                location.reload();
            });
        }
    }


    /* =====================================================
       SAUVEGARDE DE LA CLÉ PRIVÉE
    ===================================================== */

    #downloadKey() {

        if (!this.#keys || !this.#session) {

            console.warn("[Lancement] Aucune clé privée disponible.");

            return;
        }

        const id = this.#session.sessionId;

        // Préparer le fichier contenant la clé privée.
        const blob = new Blob(

            [
                JSON.stringify({

                    sessionId: id,

                    privateKey: this.#keys.privateKey

                }, null, 2)
            ],

            {
                type: "application/json"
            }
        );

        // Créer une URL temporaire.
        const url = URL.createObjectURL(blob);

        // Créer un lien de téléchargement.
        const a = Object.assign(

            document.createElement("a"),

            {
                href: url,

                download: `cle-privee-${id}.json`
            }
        );

        a.click();

        // Libérer l'URL temporaire.
        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 1000);

        this.#toast(T().backup, "success");

        console.log("[Lancement] Sauvegarde de la clé privée effectuée.");
    }
}


/* =========================================================
   DÉMARRAGE DE LA PAGE
========================================================= */

const launchPage = new LaunchPage();

launchPage.init().catch(error => {

    console.error("[Lancement] Erreur d'initialisation :", error);
});