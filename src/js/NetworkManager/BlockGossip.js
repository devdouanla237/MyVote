/**
 * BlockGossip.js : reçoit les votes (BALLOT_BLOCK) des autres nœuds.
 *
 * Sans lui, un bloc diffusé par un électeur n'entrait dans le registre de personne d'autre :
 * l'hôte ne le voyait jamais, et le même jeton pouvait voter depuis un autre navigateur.
 *
 * Pour chaque BALLOT_BLOCK reçu :
 *   1. ledger.appendBlock() contrôle le bloc (format, jeton déjà utilisé, index, chaînage) ;
 *   2. accepté et nouveau -> rediffusé une fois aux autres voisins ;
 *      déjà présent       -> ignoré (c'est ce qui arrête la rediffusion) ;
 *   3. refusé -> REJECT (reason, tokenHash, blockIndex) renvoyé à l'expéditeur.
 */

import { MESSAGE_TYPES } from "./router.js";

export class BlockGossip {

    /** @param {{router: object, ledger: object}} options */
    constructor({ router, ledger }) {

        this.router = router;
        this.ledger = ledger;
        this.stopHandler = null;
    }

    start() {

        if (!this.stopHandler) {
            this.stopHandler = this.router.registerHandler(
                MESSAGE_TYPES.BALLOT_BLOCK,
                (message, meta) => this._onBlock(message.payload.block, meta.from)
            );
        }

        return this;
    }

    stop() {

        this.stopHandler?.();
        this.stopHandler = null;
    }

    async _onBlock(block, from) {

        try {

            const added = await this.ledger.appendBlock(block);

            if (added) {
                this.router.broadcast(
                    this.router.create(MESSAGE_TYPES.BALLOT_BLOCK, { block }),
                    { exclude: [from] }
                );
            }

        } catch (error) {

            console.warn("[BlockGossip] bloc refusé :", error.code ?? error.message);

            this._reject(error, from);
        }
    }

    _reject(error, from) {

        // Pas de motif de contrat, ou bloc trop abîmé pour remplir REJECT : on se contente du log
        if (!error.code || typeof error.tokenHash !== "string" || !Number.isInteger(error.blockIndex)) {
            return;
        }

        try {

            this.router.sendTo(from, this.router.create(MESSAGE_TYPES.REJECT, {
                reason: error.code,
                tokenHash: error.tokenHash,
                blockIndex: error.blockIndex
            }));

        } catch (sendError) {

            console.warn("[BlockGossip] REJECT impossible :", sendError.message);
        }
    }
}

export default BlockGossip;