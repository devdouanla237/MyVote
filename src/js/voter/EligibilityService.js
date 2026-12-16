/**
 * EligibilityService.js : le jeton saisi donne-t-il le droit de voter ?
 *
 * Le jeton ne quitte jamais le navigateur : on le hache avec le sel du scrutin
 * (même règle que l'organisateur : trim seulement, casse respectée) et on compare
 * le tokenHash à la liste de l'élection et au registre.
 */

import { TokenHasher } from "../organizer/TokenHasher.js";
/** Clé sessionStorage : saisie de la page « Rejoindre », lue par la page de vote. */
export const PENDING_KEY = "p2pve.voter.pending";

export const normalizeToken = token => String(token ?? "").trim();
export class EligibilityService {
 
    /**
     * @param {{election: object, ledger: object, hasLocalReceipt?: function(string):(boolean|Promise<boolean>)}} deps
     */
    constructor({ election, ledger, hasLocalReceipt = () => false }) {
        this.election = election;
        this.ledger = ledger;
        this.hasLocalReceipt = hasLocalReceipt;
        this.hasher = new TokenHasher(election.salt);
    }
 
    /**
     * @returns {Promise<{ok:true, tokenHash:string, weight:number}
     *                 | {ok:false, code:string, tokenHash?:string}>}
     *   codes : INVALID_TOKEN, DUPLICATE_TOKEN, ELECTION_CLOSED
     */
    async check(token) {
 
        console.log("[Eligibility] check() : jeton vide ?", TokenHasher.normalize(token) === "");
 
        if (TokenHasher.normalize(token) === "") {
            console.warn("[Eligibility] refusé : INVALID_TOKEN (jeton vide)");
            return { ok: false, code: "INVALID_TOKEN" };
        }
 
        const tokenHash = await this.hasher.hash(token);
 
        console.log("[Eligibility] tokenHash =", tokenHash.slice(0, 12) + "…", "| sel =", this.election.salt.slice(0, 8) + "…");
        const hasReceipt = await this.hasLocalReceipt(tokenHash);

        console.log("[Eligibility] autorisé :", this.election.isAuthorized(tokenHash),
            "| dans le registre :", this.ledger.hasToken(tokenHash),
            "| reçu local :", hasReceipt,
            "| scrutin ouvert :", this.election.isOpen(), "| registre clos :", this.ledger.isClosed());
 
        if (!this.election.isAuthorized(tokenHash)) {
            console.warn("[Eligibility] refusé : INVALID_TOKEN (tokenHash absent de la liste des électeurs)");
            return { ok: false, code: "INVALID_TOKEN", tokenHash };
        }
 
        if (this.ledger.hasToken(tokenHash) || hasReceipt) {
            console.warn("[Eligibility] refusé : DUPLICATE_TOKEN");
            return { ok: false, code: "DUPLICATE_TOKEN", tokenHash };
        }
 
        if (!this.election.isOpen() || this.ledger.isClosed()) {
            console.warn("[Eligibility] refusé : ELECTION_CLOSED");
            return { ok: false, code: "ELECTION_CLOSED", tokenHash };
        }
 
        const weight = this.election.getWeight(tokenHash);
 
        console.log("[Eligibility] OK, poids =", weight);
 
        return { ok: true, tokenHash, weight };
    }
}
 
export default EligibilityService;        