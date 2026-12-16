/**
 * VotePage.js : bulletin + reçu, dans la MÊME page que la salle d'attente (salle-attente.html).
 * Les connexions PeerJS restent ouvertes : aucune navigation entre l'attente et le vote.
 *
 * Appelé par WaitingRoomPage (bouton « Accéder au bulletin ») : startVote({ node, sessionId }).
 * Les libellés viennent du réseau : toujours insérés avec textContent.
 */

import { EligibilityService, PENDING_KEY } from "./EligibilityService.js";
import { VoteService } from "./VoteService.js";
import { ReceiptScreen } from "./ReceiptScreen.js";
import { LedgerRepository } from "../ledger/LedgerRepository.js";
import { playAlertSound, lockElement } from "./DuplicateGuard.js";
const $ = id => document.getElementById(id);

const TEXT = {
    fr: {
        single: "Choisissez une option.",
        multiple: n => `Choisissez jusqu'à ${n} options.`,
        weight: w => `Votre voix compte pour ${w}.`,
        limit: n => `Maximum ${n} choix.`,
        sending: "Envoi du vote…",
        meta: (title, index, date) => `${title} · bloc n° ${index} · ${date}`,
        noToken: "Jeton introuvable : repassez par la page « Rejoindre ».",
        duplicate: "⚠ Vous avez déjà voté. Un jeton ne permet qu'un seul vote : le bulletin est verrouillé. Si ce n'est pas vous, contactez l'organisateur.",
        errors: {
            INVALID_TOKEN: "Ce jeton n'est pas autorisé pour ce scrutin.",
            DUPLICATE_TOKEN: "Ce jeton a déjà été utilisé pour voter.",
            ELECTION_CLOSED: "Le scrutin est clos.",
            BAD_SELECTION: "Sélection invalide.",
            BALLOT_TOO_LONG: "Bulletin trop long pour être chiffré.",
            BUSY: "Un vote est déjà en cours.",
            LEDGER_BUSY: "Le registre est occupé, réessayez.",
            DEFAULT: "Erreur inattendue. Réessayez."
        }
    },
    en: {
        single: "Choose one option.",
        multiple: n => `Choose up to ${n} options.`,
        weight: w => `Your vote counts as ${w}.`,
        limit: n => `At most ${n} choices.`,
        sending: "Sending your vote…",
        meta: (title, index, date) => `${title} · block #${index} · ${date}`,
        noToken: "Token not found: go back to the « Join » page.",
        duplicate: "⚠ You have already voted. A token allows only one vote: the ballot is locked. If this was not you, contact the organizer.",
        errors: {
            INVALID_TOKEN: "This token is not authorized for this election.",
            DUPLICATE_TOKEN: "This token has already been used to vote.",
            ELECTION_CLOSED: "The election is closed.",
            BAD_SELECTION: "Invalid selection.",
            BALLOT_TOO_LONG: "Ballot too long to encrypt.",
            BUSY: "A vote is already in progress.",
            LEDGER_BUSY: "The ledger is busy, try again.",
            DEFAULT: "Unexpected error. Try again."
        }
    }
};

function readToken() {
    try {
        return JSON.parse(sessionStorage.getItem(PENDING_KEY))?.token ?? null;
    } catch {
        return null;
    }
}

export class VotePage {

    /** @param {{node: SessionNode, sessionId: string}} deps */
    constructor({ node, sessionId }) {
        this.node = node;
        this.sessionId = sessionId;
        this.election = node.election;
        this.ledger = node.ledger;
        this.repo = node.repo ?? new LedgerRepository();
        this.token = readToken();
        this.receiptScreen = new ReceiptScreen();
        this.tokenHash = null;
        this.locked = false;     // double vote détecté : plus aucune interaction possible
        this.casting = false;    // notre propre vote est en cours d'envoi
        this.done = false;       // notre vote est enregistré
        this.cleanups = [];
    }

    get t() {
        return TEXT[document.documentElement.lang] ?? TEXT.fr;
    }

    async init() {

        console.log("[VotePage] init | session", this.sessionId, "| jeton présent :", Boolean(this.token),
            "| scrutin :", this.election?.title, "| type :", this.election?.type,
            "| choix :", this.election?.choices?.length, "| registre :", this.ledger?.getLength(), "bloc(s)");

        $("screen-wait").hidden = true;

        if (!this.token) {
            console.error("[VotePage] aucun jeton en sessionStorage (", PENDING_KEY, ")");
            return this._fatal(this.t.noToken);
        }

        this.eligibility = new EligibilityService({
            election: this.election,
            ledger: this.ledger,
            hasLocalReceipt: async hash => (await this.repo.loadReceipt(this.election.sessionId, hash))?.owned === true
        });

        const router = this.node.router;

        this.voteService = new VoteService({
            election: this.election,
            ledger: this.ledger,
            eligibility: this.eligibility,
            repo: this.repo,
            publish: block => router.broadcast(router.create("BALLOT_BLOCK", { block: block.toJSON() }))
        });

        $("vote-title").textContent = this.election.title;
        $("vote-desc").textContent = this.election.description;
        $("vote-desc").hidden = !this.election.description;

        const check = await this.eligibility.check(this.token);

        console.log("[VotePage] éligibilité :", check.ok ? "OK" : check.code);

        // Déjà voté sur cet appareil : on réaffiche le reçu
        if (!check.ok && check.code === "DUPLICATE_TOKEN" && check.tokenHash) {

            const saved = await VoteService.loadReceipt({
                repo: this.repo,
                election: this.election,
                tokenHash: check.tokenHash
            });

            const row = await this.repo.loadReceipt(this.election.sessionId, check.tokenHash);

            console.log("[VotePage] déjà voté | reçu stocké ici :", row
                ? { owned: row.owned, index: row.index }
                : "aucun (ce navigateur n'a pas voté)",
                "| propriétaire :", Boolean(saved));

            if (saved) {
                return this._showReceipt(saved);
            }
        }

        this.tokenHash = check.tokenHash ?? null;

        if (!check.ok && check.code === "DUPLICATE_TOKEN") {
            return this._duplicate();
        }

        if (!check.ok) {
            return this._fatal(this.t.errors[check.code] ?? this.t.errors.DEFAULT);
        }

        if (this.election.type === "weighted" && check.weight > 1) {
            $("vote-weight").textContent = this.t.weight(check.weight);
            $("vote-weight").hidden = false;
        }

        this._renderChoices();
        console.log("[VotePage]", this.election.choices.length, "choix affichés");
        $("vote-form").addEventListener("submit", event => this.submit(event));
        $("screen-vote").hidden = false;
        this._watchDuplicates();
        this.refresh();
    }

    // ------------------------------------------------------------------

    _renderChoices() {

        const multiple = this.election.type === "multiple";

        $("vote-hint").textContent = multiple ? this.t.multiple(this.election.maxChoices) : this.t.single;
        $("choices").replaceChildren();

        for (const choice of this.election.choices) {

            const input = Object.assign(document.createElement("input"), {
                type: multiple ? "checkbox" : "radio",
                name: "choice",
                value: String(choice.id)
            });
            input.addEventListener("change", () => this._onChange(input));

            const label = document.createElement("label");
            label.className = "choice";
            label.append(input);

            if (choice.photo) {
                label.append(Object.assign(document.createElement("img"),
                    { className: "choice__photo", alt: "", src: choice.photo }));   // data:image/ vérifié par Election
            }

            label.append(Object.assign(document.createElement("span"),
                { className: "choice__label", textContent: choice.label }));

            const item = document.createElement("li");
            item.append(label);
            $("choices").append(item);
        }
    }

    _onChange(input) {

        if (this.election.type === "multiple" && input.checked
            && this.getSelection().length > this.election.maxChoices) {

            input.checked = false;
            console.log("[VotePage] limite atteinte :", this.election.maxChoices, "choix maximum");
            $("vote-hint").textContent = this.t.limit(this.election.maxChoices);
        }

        console.log("[VotePage] sélection :", this.getSelection().length, "choix coché(s)");

        this._error("");
        this.refresh();
    }

    getSelection() {

        return [...document.querySelectorAll("#choices input:checked")].map(input => Number(input.value));
    }

    refresh() {

        $("vote-submit").disabled = this.locked
            || this.election.checkSelection(this.getSelection()) !== null;
    }

    // ------------------------------------------------------------------
    // Double vote : avertissement, son, verrouillage de la page
    // ------------------------------------------------------------------

    /** Surveille un vote du même jeton arrivant d'ailleurs (autre onglet, autre appareil, pair). */
    _watchDuplicates() {

        // 1. Un bloc portant notre tokenHash entre dans le registre sans que ce soit le nôtre
        this.cleanups.push(this.ledger.onBlockAdded(block => {
            if (!this.casting && !this.done && block.tokenHash === this.tokenHash) {
                console.warn("[VotePage] un autre vote avec ce jeton vient d'arriver dans le registre");
                this._duplicate();
            }
        }));

        // 2. Un pair refuse un bloc pour DUPLICATE_TOKEN
        try {
            const off = this.node.router.registerHandler("REJECT", message => {
                const { reason, tokenHash } = message?.payload ?? {};
                if (reason === "DUPLICATE_TOKEN" && tokenHash === this.tokenHash && !this.locked) {
                    this._duplicate();
                }
            });
            if (typeof off === "function") this.cleanups.push(off);
        } catch (error) {
            console.warn("[VotePage] écoute de REJECT impossible :", error);
        }
    }

    _duplicate() {

        if (this.locked) {
            return;
        }

        this.locked = true;
        this.cleanups.forEach(off => { try { off(); } catch { /* ignoré */ } });
        this.cleanups = [];

        // Plus aucun clic possible sur « Voter » ni sur les choix
        lockElement($("screen-vote"));
        $("vote-submit").disabled = true;

        this._fatal(this.t.duplicate);
        playAlertSound();
    }

    // ------------------------------------------------------------------

    async submit(event) {

        event.preventDefault();

        if (this.locked || this.casting) {
            return;
        }

        console.log("[VotePage] submit | choix :", this.getSelection().length);

        const label = $("vote-label");
        const original = label.textContent;

        $("vote-submit").disabled = true;
        $("vote-spinner").hidden = false;
        label.textContent = this.t.sending;
        this._error("");
        this.casting = true;

        try {

            const receipt = await this.voteService.cast(this.token, this.getSelection());
            this.done = true;

            console.log("[VotePage] vote réussi | reçu", receipt.receiptHash, "| bloc", receipt.index);

try { sessionStorage.removeItem(PENDING_KEY); } catch { /* ignoré */ }
            this._showReceipt(receipt);

        } catch (error) {

            console.error("[VotePage] vote échoué :", error.code ?? error.name, "-", error.message, error);

            const message = this.t.errors[error.code] ?? this.t.errors.DEFAULT;

            if (error.code === "DUPLICATE_TOKEN") {
                this._duplicate();
            } else if (["ELECTION_CLOSED", "INVALID_TOKEN"].includes(error.code)) {
                this._fatal(message);
            } else {
                this._error(message);
                this.refresh();
            }

        } finally {

            this.casting = false;
            label.textContent = original;
            $("vote-spinner").hidden = true;
        }
    }

   
    
_showReceipt(receipt) {

    console.log("[VotePage] affichage du reçu", receipt.receiptHash);

    $("screen-vote").hidden = true;
    $("vote-fatal").hidden = true;

    // 1. ReceiptScreen affiche le code et prépare copie et téléchargement
    this.receiptScreen.show(receipt);

    // 2. VotePage remplace la ligne meta par la version traduite
    const date = new Date(receipt.timestamp).toLocaleString(document.documentElement.lang || "fr");
    const meta = $("receiptMeta");
    if (meta) meta.textContent = this.t.meta(receipt.title, receipt.index, date);
}

























    _fatal(message) {

        console.warn("[VotePage] erreur bloquante :", message);

        $("screen-vote").hidden = true;
        $("vote-fatal-msg").textContent = message;
        $("vote-fatal").hidden = false;
    }

    _error(message) {

        $("vote-error").textContent = message;
        $("vote-error").hidden = message === "";
    }
}

export async function startVote(deps) {

    const page = new VotePage(deps);

    await page.init();

    return page;
}

export default startVote;