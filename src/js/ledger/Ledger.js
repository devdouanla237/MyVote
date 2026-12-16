/**
 * Ledger.js : le registre distribué (chaîne de blocs) d'un nœud.
 *
 * Interface attendue par sync.js (LedgerSync) :
 *   getBlocks()          -> tableau de blocs, ordre croissant des index
 *   getLength()          -> nombre de blocs
 *   appendBlock(block)   -> ajoute un bloc ; lève une erreur s'il est invalide (asynchrone)
 *
 * Règles :
 *   - un bloc n'est ajouté que si BlockValidator l'accepte ;
 *   - les ajouts sont traités un par un, dans l'ordre d'appel (pas de course entre deux blocs) ;
 *   - un bloc identique à celui déjà présent à son index est ignoré sans erreur
 *     (appendBlock renvoie false) : un même bloc peut arriver par plusieurs voisins ;
 *   - après close(finalLength), le registre n'accepte plus que les blocs manquants
 *     jusqu'à finalLength (un nœud en retard doit pouvoir terminer sa synchronisation).
 *
 * Erreurs : LedgerError, avec .code (motif REJECT), .tokenHash et .blockIndex.
 *
 * Utilisation :
 *   const ledger = new Ledger();
 *   await ledger.appendBlock(block);           // true si ajouté, false si déjà présent
 *   ledger.hasToken(tokenHash);                // le jeton a-t-il déjà voté ?
 *   const unsubscribe = ledger.onBlockAdded(block => { ... });
 *   const check = await ledger.verifyChain();  // { valid:true, length } ou { valid:false, brokenAt, reason }
 */

import { Block } from "./Block.js";
import { BlockValidator } from "./BlockValidator.js";


export class LedgerError extends Error {

    constructor(result) {

        super(`Bloc refusé (${result.reason}) : ${result.detail}`);

        this.name = "LedgerError";
        this.code = result.reason;
        this.tokenHash = result.tokenHash;
        this.blockIndex = result.blockIndex;
    }
}


export class Ledger {

    /**
     * @param {object} [options]
     * @param {BlockValidator} [options.validator]  validateur (un validateur par défaut sinon)
     */
    constructor(options = {}) {

        this.validator = options.validator ?? new BlockValidator();

        this._blocks = [];
        this._tokens = new Set();
        this._lastHash = Block.GENESIS;

        this._closed = false;
        this._finalLength = null;

        this._listeners = [];

        // Les ajouts s'enchaînent : un seul à la fois
        this._queue = Promise.resolve();
    }


    // ------------------------------------------------------------------
    // Lecture
    // ------------------------------------------------------------------

    /** @returns {Block[]} copie du tableau (modifier la copie ne change pas le registre) */
    getBlocks() {
        return [...this._blocks];
    }

    getLength() {
        return this._blocks.length;
    }

    /**
     * Hash à placer dans le `prevHash` du prochain bloc :
     * "GENESIS" si le registre est vide, sinon le hash du dernier bloc.
     * @returns {Promise<string>}
     */
    async getLastHash() {
        return this._lastHash;
    }

    /** Ce jeton (tokenHash) a-t-il déjà un bloc dans le registre ? */
    hasToken(tokenHash) {
        return this._tokens.has(tokenHash);
    }

    /** @returns {Block|null} le bloc portant ce reçu, ou null */
    findByReceipt(receipt) {
        return this._blocks.find(block => block.receiptHash === receipt) ?? null;
    }

    /** Un bloc identique est-il déjà présent à son index ? (accepte une instance ou un objet) */
    contains(block) {

        if (block === null || typeof block !== "object") {
            return false;
        }

        const mine = this._blocks[block.index];

        return mine !== undefined && mine.equals(block);
    }


    // ------------------------------------------------------------------
    // Ajout
    // ------------------------------------------------------------------

    /**
     * Ajoute un bloc (instance de Block ou objet reçu du réseau).
     * @returns {Promise<boolean>} true si le bloc a été ajouté, false s'il était déjà présent
     * @throws {LedgerError} si le bloc est refusé
     */
    appendBlock(block) {

        const task = this._queue.then(() => this._append(block));

        // La file continue même si cet ajout échoue
        this._queue = task.catch(() => {});

        return task;
    }


    async _append(data) {

        if (this.contains(data)) {
            return false;
        }

        const result = await this.validator.validate(data, this);

        if (!result.ok) {
            throw new LedgerError(result);
        }

        const block = data instanceof Block ? data : Block.fromJSON(data);

        // Calculé avant d'écrire : si le calcul échoue, le registre reste inchangé
        const hash = await block.computeHash();

        this._blocks.push(block);
        this._tokens.add(block.tokenHash);
        this._lastHash = hash;

        this._emitAdded(block);

        return true;
    }


    /**
     * Ajoute plusieurs blocs dans l'ordre (par exemple lus depuis IndexedDB).
     * S'arrête à la première erreur.
     * @returns {Promise<number>} nombre de blocs réellement ajoutés
     */
    async load(blocks) {

        let added = 0;

        for (const block of blocks) {

            if (await this.appendBlock(block)) {
                added += 1;
            }
        }

        return added;
    }


    // ------------------------------------------------------------------
    // Clôture
    // ------------------------------------------------------------------

    /**
     * Clôt le scrutin (message CLOSE_ELECTION).
     * @param {number} [finalLength]  nombre de blocs vus par l'organisateur à la clôture.
     *        Un nœud qui en a moins peut encore recevoir les blocs manquants.
     */
    close(finalLength) {

        if (finalLength !== undefined && (!Number.isInteger(finalLength) || finalLength < 0)) {
            throw new Error("finalLength doit être un entier positif ou nul.");
        }

        this._closed = true;

        if (finalLength !== undefined && this._finalLength === null) {
            this._finalLength = finalLength;
        }
    }

    isClosed() {
        return this._closed;
    }

    /** @returns {number|null} */
    getFinalLength() {
        return this._finalLength;
    }

    /**
     * Le registre est-il clos et complet, donc prêt pour le dépouillement ?
     * Sans finalLength connu, un registre clos est considéré complet.
     */
    isComplete() {

        return this._closed
            && (this._finalLength === null || this._blocks.length >= this._finalLength);
    }


    // ------------------------------------------------------------------
    // Vérification de toute la chaîne
    // ------------------------------------------------------------------

    /**
     * Recalcule toute la chaîne depuis le premier bloc.
     * @returns {Promise<{valid:true, length:number} | {valid:false, brokenAt:number, reason:string}>}
     */
    async verifyChain() {

        let expectedPrev = Block.GENESIS;

        const seen = new Set();

        for (let i = 0; i < this._blocks.length; i += 1) {

            const block = this._blocks[i];

            if (block.index !== i) {
                return { valid: false, brokenAt: i, reason: "BAD_INDEX" };
            }

            if (block.prevHash !== expectedPrev) {
                return { valid: false, brokenAt: i, reason: "BAD_PREV_HASH" };
            }

            if (seen.has(block.tokenHash)) {
                return { valid: false, brokenAt: i, reason: "DUPLICATE_TOKEN" };
            }

            seen.add(block.tokenHash);

            expectedPrev = await block.computeHash();
        }

        if (expectedPrev !== this._lastHash) {
            return { valid: false, brokenAt: this._blocks.length, reason: "BAD_LAST_HASH" };
        }

        return { valid: true, length: this._blocks.length };
    }


    // ------------------------------------------------------------------
    // Notification
    // ------------------------------------------------------------------

    /**
     * Appelle `callback(block)` après chaque ajout.
     * @returns {function} fonction pour se désabonner
     */
    onBlockAdded(callback) {

        if (typeof callback !== "function") {
            throw new Error("Le callback doit être une fonction.");
        }

        this._listeners.push(callback);

        return () => {
            this._listeners = this._listeners.filter(listener => listener !== callback);
        };
    }


    _emitAdded(block) {

        this._listeners.forEach(callback => {

            try {

                callback(block);

            } catch (error) {

                console.error("Erreur dans un callback du registre :", error);
            }
        });
    }
}

export default Ledger;