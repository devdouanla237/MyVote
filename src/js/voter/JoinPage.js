/**
 * JoinPage.js : contrôleur de join-session.html.
 *
 * Valide le Session ID (8 caractères A-Z/0-9, majuscules automatiques) et le jeton,
 * mémorise la saisie en sessionStorage (effacée au vote) et passe à la page suivante.
 * Le jeton n'est PAS transformé (trim seulement) : tokenHash doit être identique
 * côté organisateur.
 *
 * Éléments : #joinForm #sessionId #counter #token #showToken #banner #bannerMsg
 *            #retry #submit #spinner #label #fSession (les #...Err absents sont tolérés).
 */

import { normalizeToken, PENDING_KEY } from "./EligibilityService.js";

const NEXT_PAGE = "./salle-attente.html";   // étapes 2 et 3 : maillage + synchronisation
const SESSION_RE = /^[A-Z0-9]{8}$/;

const $ = id => document.getElementById(id);

export class JoinPage {

    init() {

        this.form = $("joinForm");
        this.session = $("sessionId");
        this.token = $("token");

        this.session.addEventListener("input", () => { this._cleanSession(); this.refresh(); });
        this.token.addEventListener("input", () => this.refresh());

        $("showToken").addEventListener("click", () => this._toggleToken());
        $("retry")?.addEventListener("click", () => this.form.requestSubmit());
        this.form.addEventListener("submit", event => this.submit(event));

        this.refresh();
    }

    _cleanSession() {

        this.session.value = this.session.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    }

    _toggleToken() {

        const visible = this.token.type === "password";
        const button = $("showToken");

        this.token.type = visible ? "text" : "password";
        button.setAttribute("aria-pressed", String(visible));
    }

    refresh() {

        const length = this.session.value.length;
        const counter = $("counter");

        counter.textContent = `${length}/8`;
        counter.hidden = length === 0;

        $("submit").disabled = !(SESSION_RE.test(this.session.value) && normalizeToken(this.token.value) !== "");

        this._banner("");
    }

    submit(event) {

        event.preventDefault();

        const sessionId = this.session.value;
        const token = normalizeToken(this.token.value);

        if (!SESSION_RE.test(sessionId)) {
            $("fSession").classList.add("has-error");
            this._banner("Le Session ID doit contenir exactement 8 caractères (A-Z, 0-9).");
            return;
        }

        $("fSession").classList.remove("has-error");

        try {
            sessionStorage.setItem(PENDING_KEY, JSON.stringify({ sessionId, token }));
        } catch {
            this._banner("Stockage indisponible : impossible de continuer (navigation privée ?).", true);
            return;
        }

        this.form.classList.add("is-loading");
        $("spinner").hidden = false;
        $("submit").disabled = true;

location.assign(`${NEXT_PAGE}?session=${encodeURIComponent(sessionId)}`);    }

    _banner(message, retry = false) {

        $("bannerMsg").textContent = message;
        $("retry").hidden = !retry;
        $("banner").hidden = message === "";
    }
}

if ($("joinForm")) {
    new JoinPage().init();
}