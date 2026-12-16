/**
 * Election.js : les données d'un scrutin, identiques chez tous les nœuds.
 *
 * Contenu : identifiant de session, titre, description, type, choix, date de fin,
 * clé publique (JWK), sel de session et liste des électeurs autorisés
 * ({ tokenHash, weight }). La clé privée n'est JAMAIS dans cet objet.
 *
 * Types de scrutin (mêmes valeurs que draft.js) :
 *   "single"    un seul choix, une voix
 *   "multiple"  jusqu'à maxChoices choix, une voix chacun
 *   "weighted"  un seul choix ; la voix compte autant que le poids de l'électeur
 * Les anciens noms de selection.js ("uninominal", "pondere") sont convertis par normalizeType().
 *
 * Format d'une sélection (ce que l'électeur chiffre) : tableau d'identifiants de choix,
 * par exemple [2] ou [0, 3]. checkSelection() le contrôle.
 *
 * L'objet est immuable. Utilisation :
 *   const election = Election.fromDraft(draft, { sessionId, publicKey, salt, voters });
 *   election.isOpen();                       election.isAuthorized(tokenHash);
 *   election.checkSelection([1]);            election.getWeight(tokenHash);
 *   const fingerprint = await election.computeFingerprint();
 */
import { generateSalt, hashToken, buildVoters, sha256Hex } from "../organizer/tokenHash.js";

import TokenHasher from "../organizer/TokenHasher.js";
export const ELECTION_TYPES = Object.freeze({
    SINGLE: "single",
    MULTIPLE: "multiple",
    WEIGHTED: "weighted"
});

export const ELECTION_LIMITS = Object.freeze({
    MIN_CHOICES: 2,
    MAX_CHOICES: 50,
    MAX_VOTERS: 2000,
    MAX_WEIGHT: 1_000_000,
    MAX_TITLE: 200,
    MAX_DESCRIPTION: 2000,
    MAX_LABEL: 100,
    MAX_PHOTO_CHARS: 300_000
});

const TYPE_LIST = Object.values(ELECTION_TYPES);

const LEGACY_TYPES = Object.freeze({ uninominal: "single", pondere: "weighted" });

const SESSION_ID = /^[A-Z0-9]{8}$/;
const HEX_64 = /^[0-9a-f]{64}$/;
const HEX_32 = /^[0-9a-f]{32}$/;
const PRIVATE_KEY_FIELDS = ["d", "p", "q", "dp", "dq", "qi"];

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

const textLength = value => (typeof value === "string" ? value.trim().length : -1);

const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function badElection(message) {

    const error = new Error(`Scrutin invalide : ${message}`);

    error.code = "BAD_ELECTION";

    return error;
}


/** Convertit un nom de type (y compris les anciens) ; null si inconnu. */
export function normalizeType(type) {

    if (typeof type !== "string") {
        return null;
    }

    const name = Object.hasOwn(LEGACY_TYPES, type) ? LEGACY_TYPES[type] : type;

    return TYPE_LIST.includes(name) ? name : null;
}


export class Election {


    /**
     * Vérifie un objet scrutin sans le créer.
     * @returns {string|null} null si correct, sinon le premier problème
     */

 // 3. Création du gestionnaire de hachage.
       

    static checkFormat(data) {

        if (!isObject(data)) {
            return "le scrutin doit être un objet";
        }

        if (typeof data.sessionId !== "string" || !SESSION_ID.test(data.sessionId)) {
            return "sessionId : 8 caractères A-Z ou 0-9 attendus";
        }

        if (!inRange(textLength(data.title), 1, ELECTION_LIMITS.MAX_TITLE)) {
            return `title : 1 à ${ELECTION_LIMITS.MAX_TITLE} caractères attendus`;
        }

        if (!inRange(textLength(data.description), 0, ELECTION_LIMITS.MAX_DESCRIPTION)) {
            return `description : texte de ${ELECTION_LIMITS.MAX_DESCRIPTION} caractères au plus attendu`;
        }

        if (!TYPE_LIST.includes(data.type)) {
            return `type : l'une des valeurs ${TYPE_LIST.join(", ")} attendue`;
        }

        const choicesProblem = Election.checkChoices(data.choices);

        if (choicesProblem) {
            return choicesProblem;
        }

        if (data.type === ELECTION_TYPES.MULTIPLE
            && !inRange(data.maxChoices, 1, Math.max(data.choices.length - 1, 1))) {
            return "maxChoices : entier de 1 au nombre de choix moins un attendu";
        }

        if (!Number.isInteger(data.endsAt) || data.endsAt <= 0) {
            return "endsAt : date de fin en millisecondes attendue";
        }

        const keyProblem = Election.checkPublicKey(data.publicKey);

        if (keyProblem) {
            return keyProblem;
        }

        if (typeof data.salt !== "string" || !HEX_32.test(data.salt)) {
            return "salt : 32 caractères hexadécimaux minuscules attendus";
        }

        return Election.checkVoters(data.voters);
    }


    static checkChoices(choices) {

        if (!Array.isArray(choices)
            || choices.length < ELECTION_LIMITS.MIN_CHOICES
            || choices.length > ELECTION_LIMITS.MAX_CHOICES) {
            return `choices : de ${ELECTION_LIMITS.MIN_CHOICES} à ${ELECTION_LIMITS.MAX_CHOICES} choix attendus`;
        }

        const ids = new Set();
        const labels = new Set();

        for (const choice of choices) {

            if (!isObject(choice) || !Number.isInteger(choice.id) || choice.id < 0) {
                return "choices : chaque choix doit avoir un id entier positif ou nul";
            }

            if (!inRange(textLength(choice.label), 1, ELECTION_LIMITS.MAX_LABEL)) {
                return `choices : libellé de 1 à ${ELECTION_LIMITS.MAX_LABEL} caractères attendu`;
            }

            if (choice.photo !== undefined && choice.photo !== null
                && (typeof choice.photo !== "string"
                    || !choice.photo.startsWith("data:image/")
                    || choice.photo.length > ELECTION_LIMITS.MAX_PHOTO_CHARS)) {
                return "choices : photo invalide (image data: de taille limitée attendue)";
            }

            const label = choice.label.trim().toLowerCase();

            if (ids.has(choice.id) || labels.has(label)) {
                return "choices : id ou libellé en double";
            }

            ids.add(choice.id);
            labels.add(label);
        }

        return null;
    }


    static checkPublicKey(key) {

        if (!isObject(key) || key.kty !== "RSA"
            || typeof key.n !== "string" || key.n === ""
            || typeof key.e !== "string" || key.e === "") {
            return "publicKey : clé publique RSA au format JWK attendue";
        }

        if (PRIVATE_KEY_FIELDS.some(field => field in key)) {
            return "publicKey : la clé ne doit contenir aucune partie privée";
        }

        return null;
    }


    static checkVoters(voters) {

        if (!Array.isArray(voters) || voters.length < 1 || voters.length > ELECTION_LIMITS.MAX_VOTERS) {
            return `voters : de 1 à ${ELECTION_LIMITS.MAX_VOTERS} électeurs attendus`;
        }

        const seen = new Set();

        for (const voter of voters) {

            if (!isObject(voter) || typeof voter.tokenHash !== "string" || !HEX_64.test(voter.tokenHash)) {
                return "voters : tokenHash de 64 caractères hexadécimaux minuscules attendu";
            }

            if (!inRange(voter.weight, 1, ELECTION_LIMITS.MAX_WEIGHT)) {
                return "voters : weight entier de 1 à 1 000 000 attendu";
            }

            if (seen.has(voter.tokenHash)) {
                return "voters : tokenHash en double";
            }

            seen.add(voter.tokenHash);
        }

        return null;
    }


    /**
     * @param {object} data  sessionId, title, description, type, choices [{id,label,photo?}],
     *                       endsAt (ms), maxChoices (si multiple), publicKey, salt, voters [{tokenHash,weight}]
     * @throws {Error} avec .code = "BAD_ELECTION" si le format est incorrect
     */
    constructor(data) {

        const problem = Election.checkFormat(data);

        if (problem) {
            throw badElection(problem);
        }

        this.sessionId = data.sessionId;
        this.title = data.title.trim();
        this.description = data.description.trim();
        this.type = data.type;

        this.choices = Object.freeze(data.choices.map(choice => Object.freeze({
            id: choice.id,
            label: choice.label.trim(),
            ...(choice.photo ? { photo: choice.photo } : {})
        })));

        this.endsAt = data.endsAt;
        this.maxChoices = data.type === ELECTION_TYPES.MULTIPLE ? data.maxChoices : null;
        this.publicKey = Object.freeze({ ...data.publicKey });
        this.salt = data.salt;

        this.voters = Object.freeze(data.voters.map(voter => Object.freeze({
            tokenHash: voter.tokenHash,
            weight: voter.weight
        })));
       // this.Hash

        this.weights = new Map(this.voters.map(voter => [voter.tokenHash, voter.weight]));

        Object.freeze(this);
    }


    // ------------------------------------------------------------------
    // Création
    // ------------------------------------------------------------------

    /**
     * Crée le scrutin à partir du brouillon de draft.js.
     * @param {object} draft   { title, description, type, endAt (ISO), choices:[{label,photo?}], maxChoices? }
     * @param {object} extra   { sessionId, publicKey, salt, voters }
     */
    static fromDraft(draft, extra) {

        if (!isObject(draft) || !Array.isArray(draft.choices)) {
            throw badElection("brouillon illisible");
        }

        return new Election({
            sessionId: extra.sessionId,
            title: draft.title,
            description: draft.description ?? "",
            type: normalizeType(draft.type),
            choices: draft.choices.map((choice, index) => ({
                id: index,
                label: choice?.label,
                photo: choice?.photo
            })),
            endsAt: Date.parse(draft.endAt),
            maxChoices: draft.maxChoices,
            publicKey: extra.publicKey,
            salt: extra.salt,
            voters: extra.voters
        });
    }


    /** Recrée un scrutin à partir d'un objet complet (toJSON). */
    static fromJSON(data) {

        return new Election(data);
    }


    /**
     * Recrée un scrutin reçu en plusieurs messages : l'en-tête (toPublicInfo) et la liste des électeurs.
     * @throws {Error} avec .code = "BAD_ELECTION" si voterCount ne correspond pas à la liste reçue
     */
    static fromParts(header, voters) {

        if (!isObject(header) || !Array.isArray(voters)) {
            throw badElection("en-tête ou liste d'électeurs illisible");
        }

        if (header.voterCount !== voters.length) {
            throw badElection(`${voters.length} électeurs reçus, ${header.voterCount} annoncés`);
        }

        return new Election({ ...header, voters });
    }


    // ------------------------------------------------------------------
    // Questions fréquentes
    // ------------------------------------------------------------------

    /** Le scrutin accepte-t-il encore des votes à cet instant ? */
    isOpen(now = Date.now()) {

        return now < this.endsAt;
    }

    /** Ce tokenHash figure-t-il dans la liste des électeurs autorisés ? */
    isAuthorized(tokenHash) {

        return this.weights.has(tokenHash);
    }

    /** Poids de la voix : 0 si le jeton n'est pas autorisé, 1 hors scrutin pondéré. */
    getWeight(tokenHash) {

        if (!this.weights.has(tokenHash)) {
            return 0;
        }

        return this.type === ELECTION_TYPES.WEIGHTED ? this.weights.get(tokenHash) : 1;
    }

    getChoice(id) {

        return this.choices.find(choice => choice.id === id) ?? null;
    }

    /**
     * Contrôle la sélection d'un électeur (tableau d'identifiants de choix).
     * @returns {string|null} null si valide, sinon le motif
     */
    checkSelection(selection) {

        if (!Array.isArray(selection) || selection.length === 0) {
            return "sélection : au moins un choix attendu";
        }

        if (selection.some(id => !Number.isInteger(id) || this.getChoice(id) === null)) {
            return "sélection : choix inconnu";
        }

        if (new Set(selection).size !== selection.length) {
            return "sélection : choix en double";
        }

        if (this.type === ELECTION_TYPES.MULTIPLE) {

            return selection.length <= this.maxChoices
                ? null
                : `sélection : ${this.maxChoices} choix au plus`;
        }

        return selection.length === 1 ? null : "sélection : un seul choix attendu";
    }


    // ------------------------------------------------------------------
    // Sérialisation
    // ------------------------------------------------------------------

    /** Tout sauf la liste des électeurs : ce que voit l'électeur, plus voterCount. */
    toPublicInfo() {

        return {
            sessionId: this.sessionId,
            title: this.title,
            description: this.description,
            type: this.type,
            choices: this.choices.map(choice => ({ ...choice })),
            endsAt: this.endsAt,
            ...(this.maxChoices !== null ? { maxChoices: this.maxChoices } : {}),
            publicKey: { ...this.publicKey },
            salt: this.salt,
            voterCount: this.voters.length
        };
    }

    /** Objet complet, relisible avec fromJSON(). */
    toJSON() {

        const { voterCount, ...info } = this.toPublicInfo();

        return {
            ...info,
            voters: this.voters.map(voter => ({ ...voter }))
        };
    }


    // ------------------------------------------------------------------
    // Empreinte du scrutin
    // ------------------------------------------------------------------

    /**
     * SHA-256 (hexadécimal) de tout ce qui définit le scrutin : choix, date, clé publique,
     * sel et électeurs. Deux nœuds qui ont le même scrutin obtiennent la même empreinte.
     * L'organisateur peut l'afficher ; les électeurs la comparent pour détecter un scrutin
     * (donc une clé publique) falsifié par un voisin.
     */
    computeFingerprint() {
 const hasher = new TokenHasher();
    const voters = this.voters
        .map(voter => [voter.tokenHash, voter.weight])
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

    const data = JSON.stringify([
        this.sessionId,
        this.title,
        this.description,
        this.type,
        this.choices.map(choice => [
            choice.id,
            choice.label,
            choice.photo ?? null
        ]),
        this.endsAt,
        this.maxChoices,
        this.publicKey.n,
        this.publicKey.e,
        this.salt,
        voters
    ]);
   // console.log("hjhgjhgj"+typeof hasher.sha256Hex )

    return hasher.sha256Hex(data);
}

    /** Affichage lisible d'une empreinte : 16 premiers caractères, par groupes de 4 (3F9A-1C07-B2D4-88E1). */
    static formatFingerprint(fingerprint) {

        return fingerprint.slice(0, 16).toUpperCase().match(/.{4}/g).join("-");
    }

    /** L'empreinte saisie par l'électeur (formatée ou non, au moins 16 caractères) correspond-elle ? */
    static fingerprintMatches(fingerprint, typed) {

        const clean = String(typed).toLowerCase().replace(/[^0-9a-f]/g, "");

        return clean.length >= 16 && fingerprint.startsWith(clean);
    }
}

export default Election;