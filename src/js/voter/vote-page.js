/**
 * vote-page.js : point d'entrée de vote.html.
 *
 * Lit la saisie de la page « Rejoindre », obtient election + ledger (+ diffusion),
 * puis démarre VotePage. Toute la partie réseau est isolée dans connect() ci-dessous.
 *
 * ⚠ HYPOTHÈSE À ADAPTER : connect() suppose le SessionNode décrit dans README_REFACTORING.md
 *   (join(sessionId) qui fait connexion + maillage + ElectionInfoSync + LedgerSync, puis
 *   .election, .ledger, .router) et un message BALLOT_BLOCK dans router.js.
 *   Une navigation de page ferme les connexions PeerJS : cette page doit donc se
 *   reconnecter elle-même (ou fusionner salle d'attente et vote dans la même page).
 */

import { PENDING_KEY, EligibilityService } from "./EligibilityService.js";
import { VoteService } from "./VoteService.js";
import { VotePage } from "./VotePage.js";
import { LedgerRepository } from "../ledger/LedgerRepository.js";

function readPending() {
    try {
        const data = JSON.parse(sessionStorage.getItem(PENDING_KEY));
        return data?.sessionId && data?.token ? data : null;
    } catch {
        return null;
    }
}

async function connect(sessionId) {

    // À adapter à votre code réseau réel
    const { SessionNode } = await import("../NetworkManager/SessionNode.js");
    const { MESSAGE_TYPES } = await import("../NetworkManager/router.js");

    const node = new SessionNode();

    await node.join(sessionId);

    return {
        election: node.election,
        ledger: node.ledger,
        publish: block => node.router.broadcast(
            node.router.create(MESSAGE_TYPES.BALLOT_BLOCK, { block: block.toJSON() })
        )
    };
}

async function main() {

    const status = document.getElementById("statusMsg");

    const pending = readPending();

    if (!pending) {
        status.textContent = "Session introuvable : repassez par la page « Rejoindre ».";
        status.classList.add("is-error");
        return;
    }

    try {

        const { election, ledger, publish } = await connect(pending.sessionId);

        const repo = new LedgerRepository();

        const eligibility = new EligibilityService({
            election,
            ledger,
            hasLocalReceipt: async hash => (await repo.loadReceipt(election.sessionId, hash))?.owned === true
        });

        const voteService = new VoteService({ election, ledger, eligibility, repo, publish });

        await new VotePage({ election, ledger, eligibility, voteService, token: pending.token }).init();

    } catch (error) {

        console.error(error);
        status.textContent = "Connexion à la session impossible. Réessayez.";
        status.classList.add("is-error");
    }
}

main();