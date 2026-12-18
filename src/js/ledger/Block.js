/**
 * Block.js : un bloc du registre distribué.
 *
 * Format imposé par CONTRACTS_messages.md (section 3, T0.5) :
 *   index           entier à partir de 0, +1 à chaque bloc
 *   tokenHash       SHA-256 hexadécimal minuscule, 64 caractères
 *   encryptedBallot bulletin chiffré (RSA-OAEP), en base64 standard
 *   prevHash        64 caractères hexadécimaux, ou "GENESIS" pour le bloc 0
 *   timestamp       millisecondes depuis 1970
 *   receiptHash     reçu de l'électeur, alphanumérique, 16 à 24 caractères
 *
 * Le hash d'un bloc n'est pas stocké dans le bloc : c'est le `prevHash` du bloc
 * suivant qui le contient. Il se calcule avec computeHash().
 *
 * Un bloc est immuable : une fois créé, ses champs ne changent plus.
 *
 * Utilisation :
 *   const block = new Block({ index: 0, tokenHash, encryptedBallot,
 *                             prevHash: Block.GENESIS, timestamp: Date.now(), receiptHash });
 *   const hash  = await block.computeHash();      // à placer dans le prevHash du suivant
 *   const copy  = Block.fromJSON(message.payload.block);   // bloc reçu du réseau
 *   conn.send({ ..., payload: { block: block.toJSON() } });
 */

const HEX_64 = /^[0-9a-f]{64}$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const RECEIPT = /^[A-Za-z0-9]{16,24}$/;

const FIELDS = ["index", "tokenHash", "encryptedBallot", "prevHash", "timestamp", "receiptHash"];

export class Block {

    /** Valeur du `prevHash` du premier bloc. */
    static GENESIS = "GENESIS";

    /**
     * Vérifie le format d'un objet bloc, sans le créer.
     * @param {object} data
     * @returns {string|null} null si le format est correct, sinon la description du premier problème
     */
    static checkFormat(data) {

        if (data === null || typeof data !== "object") {
            return "le bloc doit être un objet";
        }

        for (const field of FIELDS) {
            if (!(field in data)) {
                return `champ manquant : ${field}`;
            }
        }

        if (!Number.isInteger(data.index) || data.index < 0) {
            return "index : entier positif ou nul attendu";
        }

        if (typeof data.tokenHash !== "string" || !HEX_64.test(data.tokenHash)) {
            return "tokenHash : 64 caractères hexadécimaux minuscules attendus";
        }

        if (typeof data.encryptedBallot !== "string"
            || data.encryptedBallot.length === 0
            || !BASE64.test(data.encryptedBallot)) {
            return "encryptedBallot : texte base64 non vide attendu";
        }

        if (typeof data.prevHash !== "string"
            || !(data.prevHash === Block.GENESIS || HEX_64.test(data.prevHash))) {
            return "prevHash : \"GENESIS\" ou 64 caractères hexadécimaux minuscules attendus";
        }

        if ((data.index === 0) !== (data.prevHash === Block.GENESIS)) {
            return "prevHash : \"GENESIS\" est réservé au bloc 0, et le bloc 0 doit l'utiliser";
        }

        if (!Number.isInteger(data.timestamp) || data.timestamp < 0) {
            return "timestamp : entier positif ou nul attendu";
        }

        if (typeof data.receiptHash !== "string" || !RECEIPT.test(data.receiptHash)) {
            return "receiptHash : 16 à 24 caractères alphanumériques attendus";
        }

        return null;
    }


    /**
     * @param {object} data  les six champs du bloc
     * @throws {Error} avec error.code = "BAD_FORMAT" si le format est incorrect
     */
    constructor(data) {

        const problem = Block.checkFormat(data);

        if (problem) {
            const error = new Error(`Bloc invalide : ${problem}`);
            error.code = "BAD_FORMAT";
            throw error;
        }

        this.index = data.index;
        this.tokenHash = data.tokenHash;
        this.encryptedBallot = data.encryptedBallot;
        this.prevHash = data.prevHash;
        this.timestamp = data.timestamp;
        this.receiptHash = data.receiptHash;

        Object.freeze(this);
    }


    /**
     * Hash SHA-256 du bloc (64 caractères hexadécimaux minuscules).
     * Il couvre les six champs, dans un ordre fixe : toute modification d'un champ
     * change le hash, donc casse le `prevHash` du bloc suivant.
     * @returns {Promise<string>}
     */
    async computeHash() {

        const canonical = JSON.stringify([
            this.index,
            this.tokenHash,
            this.encryptedBallot,
            this.prevHash,
            this.timestamp,
            this.receiptHash
        ]);

        const bytes = new TextEncoder().encode(canonical);

        const digest = await crypto.subtle.digest("SHA-256", bytes);

        return Array.from(new Uint8Array(digest))
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join("");
    }


    /**
     * Objet simple, prêt pour conn.send() ou JSON.stringify().
     * @returns {{index:number, tokenHash:string, encryptedBallot:string,
     *            prevHash:string, timestamp:number, receiptHash:string}}
     */
    toJSON() {

        return {
            index: this.index,
            tokenHash: this.tokenHash,
            encryptedBallot: this.encryptedBallot,
            prevHash: this.prevHash,
            timestamp: this.timestamp,
            receiptHash: this.receiptHash
        };
    }


    /**
     * Recrée un bloc à partir d'un objet reçu (réseau, IndexedDB, fichier).
     * Les champs en trop sont ignorés.
     * @param {object} data
     * @returns {Block}
     * @throws {Error} avec error.code = "BAD_FORMAT" si le format est incorrect
     */
    static fromJSON(data) {

        return new Block(data);
    }


    /**
     * Compare deux blocs champ par champ.
     * @param {Block|object} other
     * @returns {boolean}
     */
    equals(other) {

        return other !== null
            && typeof other === "object"
            && FIELDS.every(field => this[field] === other[field]);
    }
}

export default Block;