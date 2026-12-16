/**
 * BlockValidator.js : décide si un bloc peut être ajouté au registre.
 *
 * Les motifs de refus sont ceux de CONTRACTS_messages.md (message REJECT, section 4.8) :
 *   BAD_FORMAT, BAD_PREV_HASH, BAD_INDEX, DUPLICATE_TOKEN, ELECTION_CLOSED
 * Un motif supplémentaire, UNKNOWN_TOKEN, n'existe que si on fournit `isAuthorized`
 * (voir plus bas) : il n'est pas dans le contrat, à ajouter à REJECT si vous l'utilisez.
 *
 * Ordre des contrôles (le premier qui échoue donne le motif) :
 *   1. format du bloc            -> BAD_FORMAT
 *   2. scrutin clos              -> ELECTION_CLOSED
 *   3. jeton autorisé (optionnel)-> UNKNOWN_TOKEN
 *   4. jeton déjà utilisé        -> DUPLICATE_TOKEN
 *   5. index attendu             -> BAD_INDEX
 *   6. chaînage (prevHash)       -> BAD_PREV_HASH
 *
 * Le validateur ne modifie jamais le registre : il le lit seulement.
 * Le registre doit offrir : isClosed(), isComplete(), hasToken(h), getLength(), getLastHash().
 *
 * Utilisation :
 *   const validator = new BlockValidator();
 *   const result = await validator.validate(block, ledger);
 *   if (!result.ok) send REJECT { reason: result.reason, tokenHash: result.tokenHash, blockIndex: result.blockIndex }
 */

import { Block } from "./Block.js";

export const REJECT_REASONS = Object.freeze({
    BAD_FORMAT: "BAD_FORMAT",
    BAD_PREV_HASH: "BAD_PREV_HASH",
    BAD_INDEX: "BAD_INDEX",
    DUPLICATE_TOKEN: "DUPLICATE_TOKEN",
    ELECTION_CLOSED: "ELECTION_CLOSED",
    UNKNOWN_TOKEN: "UNKNOWN_TOKEN"
});


export class BlockValidator {

    /**
     * @param {object} [options]
     * @param {function(string):boolean} [options.isAuthorized]
     *        Si fourni, refuse (UNKNOWN_TOKEN) tout bloc dont le tokenHash n'est pas dans
     *        la liste des jetons autorisés. À brancher quand l'objet Election sera prêt.
     */
    constructor(options = {}) {

        this.isAuthorized = typeof options.isAuthorized === "function"
            ? options.isAuthorized
            : null;
    }


    /**
     * @param {Block|object} block   bloc à contrôler (instance ou objet reçu du réseau)
     * @param {object} ledger        registre actuel
     * @returns {Promise<{ok:true} | {ok:false, reason:string, detail:string,
     *                                tokenHash:(string|undefined), blockIndex:(number|undefined)}>}
     */
    async validate(block, ledger) {

        const problem = Block.checkFormat(block);

        if (problem) {
            return this._refuse(REJECT_REASONS.BAD_FORMAT, block, problem);
        }

        if (ledger.isClosed() && ledger.isComplete()) {
            return this._refuse(REJECT_REASONS.ELECTION_CLOSED, block, "le scrutin est clos");
        }

        if (this.isAuthorized && !this.isAuthorized(block.tokenHash)) {
            return this._refuse(REJECT_REASONS.UNKNOWN_TOKEN, block, "jeton non autorisé");
        }

        if (ledger.hasToken(block.tokenHash)) {
            return this._refuse(REJECT_REASONS.DUPLICATE_TOKEN, block, "ce jeton a déjà voté");
        }

        if (block.index !== ledger.getLength()) {
            return this._refuse(
                REJECT_REASONS.BAD_INDEX,
                block,
                `index ${block.index}, attendu ${ledger.getLength()}`
            );
        }

        const expected = await ledger.getLastHash();

        if (block.prevHash !== expected) {
            return this._refuse(REJECT_REASONS.BAD_PREV_HASH, block, "prevHash ne correspond pas au dernier bloc");
        }

        return { ok: true };
    }


    _refuse(reason, block, detail) {

        const valid = block !== null && typeof block === "object";

        return {
            ok: false,
            reason,
            detail,
            tokenHash: valid && typeof block.tokenHash === "string" ? block.tokenHash : undefined,
            blockIndex: valid && Number.isInteger(block.index) ? block.index : undefined
        };
    }
}

export default BlockValidator;