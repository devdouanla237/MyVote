import { SessionNodeAdapter } from "./SessionNodeAdapter.js";
import { PENDING_KEY } from "./EligibilityService.js";
const ERRORS = {
    INVALID_SESSION_ID: "Le Session ID est invalide.",
    SESSION_NOT_FOUND: "Session introuvable : vérifiez l’ID ou demandez à l’organisateur s’il a démarré.",
    TIMEOUT: "L’organisateur ne répond pas (délai de 10 secondes dépassé).",
    NETWORK_ERROR: "Problème de connexion : vérifiez votre Internet puis réessayez.",
    SYNC_FAILED: "La synchronisation du registre a échoué. Réessayez.",
    INVALID_TOKEN: "Jeton invalide : vérifiez le jeton fourni par l’organisateur.",
    DUPLICATE_TOKEN: "Ce jeton a déjà été utilisé et ne peut plus servir.",
    UNKNOWN: "Une erreur inattendue est survenue. Réessayez."
};
const STEPS = ["host", "mesh", "sync"];
const BADGES = { pending: "En attente", active: "En cours", done: "Terminé", failed: "Échec", warning: "Partiel" };
const ICONS = { pending: "#i-clock", active: "#i-spinner", done: "#i-check", failed: "#i-cross", warning: "#i-alert" };

const plural = (n, one, many) => (n > 1 ? many : one);
const clampInt = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(0, n) : 0; };
const makeError = code => Object.assign(new Error(code), { code });

// PeerJS (.type) ou erreur du projet (.code) -> code du projet
function toCode(err, stepId) {
    switch (err?.type) {
        case "peer-unavailable": return "SESSION_NOT_FOUND";
        case "network": case "server-error": case "socket-error":
        case "socket-closed": case "disconnected": case "webrtc": return "NETWORK_ERROR";
    }
    const raw = err?.code || err?.message;
    if (typeof raw === "string" && Object.hasOwn(ERRORS, raw)) return raw;
    return stepId === "sync" ? "SYNC_FAILED" : "UNKNOWN";
}

function withTimeout(promise, ms, signal) {
    return new Promise((resolve, reject) => {
        let done = false;
        const finish = (fn, value) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            signal.removeEventListener("abort", onAbort);
            fn(value);
        };
        const onAbort = () => finish(reject, makeError("ABORTED"));
        const timer = setTimeout(() => finish(reject, makeError("TIMEOUT")), ms);
        if (signal.aborted) return onAbort();
        signal.addEventListener("abort", onAbort, { once: true });
        Promise.resolve(promise).then(v => finish(resolve, v), e => finish(reject, e));
    });
}

export class WaitingRoomPage {
    static HOST_TIMEOUT_MS = 10000;
    static JOIN_PAGE = "join-session.html";
    static SESSION_ID = /^[A-Z0-9]{8}$/;
    static MAX_FAILED_SHOWN = 5;

    #adapter; #network;
    #el = { steps: {} };
    #lastBanner = "";
    #state = {
        sessionId: "",
        steps: { host: "pending", mesh: "pending", sync: "pending" },
        peers: { connected: 0, total: 0, failed: [] },
        sync: { received: 0, total: null },
        phase: "idle",          // idle | running | partial | failed | ready | leaving
        error: null,            // { step, code }
        runId: 0,
        controller: null
    };

    constructor({ adapter = new SessionNodeAdapter(), network }) {
        this.#adapter = adapter;
        this.#network = network;
    }

    // ------------------------------------------------------------ init
    init() {
        const $ = id => document.getElementById(id);
        ["session-id", "status-text", "banner-region", "peer-count", "peer-of", "peer-label", "failed-block",
            "failed-list", "progress", "progress-bar", "sync-text", "btn-vote", "btn-retry", "btn-continue",
            "btn-leave", "leave-dialog", "leave-stay", "leave-confirm"].forEach(id => { this.#el[id] = $(id); });
        STEPS.forEach(id => {
            const li = document.querySelector(`.step[data-step="${id}"]`);
            this.#el.steps[id] = {
                li, use: li.querySelector("use"),
                badge: li.querySelector(".step__badge"), detail: li.querySelector(".step__detail")
            };
        });
        const el = this.#el;

        



let sessionId = (new URLSearchParams(location.search).get("session") || "").trim().toUpperCase();

if (!sessionId) {
    // Repli : le Session ID saisi sur la page « Rejoindre » (sessionStorage)
    try {
       sessionId = (JSON.parse(sessionStorage.getItem("p2pve.pendingJoin"))?.sessionId || "").toUpperCase();
      // sessionId="ATE09S9R"; 
       console.log("[WaitingRoom] Session ID lu depuis sessionStorage :", sessionId);
    } catch { /* ignoré */ }
}

console.log("[WaitingRoom] URL :", location.href, "| sessionId lu :", JSON.stringify(sessionId));





        this.#state.sessionId = sessionId;

        el["session-id"].textContent = sessionId || "—";

        el["btn-leave"].addEventListener("click", () => el["leave-dialog"].showModal());
        el["leave-stay"].addEventListener("click", () => el["leave-dialog"].close());
        el["leave-confirm"].addEventListener("click", () => this.leave());
        el["leave-dialog"].addEventListener("click", e => { if (e.target === el["leave-dialog"]) el["leave-dialog"].close(); });
        el["btn-retry"].addEventListener("click", () => this.retry());
        el["btn-continue"].addEventListener("click", () => { if (this.#state.phase === "partial") this.#run("sync"); });
        el["btn-vote"].addEventListener("click", async () => {
            if (this.#state.phase !== "ready") return;
            // Même page, mêmes connexions PeerJS : on affiche le bulletin au lieu de naviguer
            const node = this.#adapter.node;
            console.log("[WaitingRoom] clic « Accéder au bulletin » | scrutin chargé :", Boolean(node.election),
                "| blocs :", node.ledger.getLength(), "| pairs :", node.getPeers().length);
            try {
                const { startVote } = await import("./VotePage.js");
                await startVote({ node, sessionId: this.#state.sessionId });
                console.log("[WaitingRoom] VotePage démarrée");
            } catch (error) {
                console.error("[WaitingRoom] impossible de démarrer le vote :", error);
            }
        });

        window.addEventListener("offline", () => {
            const s = this.#state;
            if (s.phase === "running") { s.runId += 1; this.#abort(); this.#failActive("NETWORK_ERROR"); }
            this.#render();
        });
        window.addEventListener("online", () => this.#render());
        window.addEventListener("pagehide", () => this.#abort());

        this.#adapter.onNetworkStatus?.(s => { if (s) this.#network?.setPeerCount(clampInt(s.peerCount)); });

        if (!WaitingRoomPage.SESSION_ID.test(sessionId)) {
            this.#state.steps.host = "failed";
            this.#state.error = { step: "host", code: "INVALID_SESSION_ID" };
            this.#state.phase = "failed";
            this.#render();
            return this;
        }
        this.#run("host");
        return this;
    }

    // ----------------------------------------------------- déroulement
    #abort() { this.#state.controller?.abort(); this.#state.controller = null; }

    #failActive(code) {
        const s = this.#state;
        const id = STEPS.find(x => s.steps[x] === "active") || STEPS.find(x => s.steps[x] === "pending") || "host";
        s.steps[id] = "failed";
        s.error = { step: id, code };
        s.phase = "failed";
    }

    async #run(from) {
        const s = this.#state;
        this.#abort();
        s.runId += 1;
        const runId = s.runId;
        const controller = new AbortController();
        s.controller = controller;
        const { signal } = controller;
        const alive = () => runId === s.runId && !signal.aborted;

        const start = STEPS.indexOf(from);
        const retryOnly = from === "mesh" ? s.peers.failed.slice() : [];

        STEPS.forEach((id, i) => { if (i >= start) s.steps[id] = "pending"; });
        if (start <= 0) s.peers = { connected: 0, total: 0, failed: [] };
        if (start === 1) s.peers.failed = [];
        if (start <= 2) s.sync = { received: 0, total: null };
        s.error = null;
        s.phase = "running";
        this.#render();

        const runners = {
            host: async () => {
                const stepCtl = new AbortController();
                const link = () => stepCtl.abort();
                signal.addEventListener("abort", link, { once: true });
                try {
                    await withTimeout(this.#adapter.connectToHost(s.sessionId, { signal: stepCtl.signal }),
                        WaitingRoomPage.HOST_TIMEOUT_MS, signal);
                } catch (err) {
                    stepCtl.abort();
                    throw err;
                } finally {
                    signal.removeEventListener("abort", link);
                }
            },
            mesh: async () => {
                const res = await this.#adapter.meshWithPeers({
                    signal, retryOnly,
                    onProgress: p => {
                        if (!alive() || !p) return;
                        s.peers.connected = clampInt(p.connected);
                        s.peers.total = Math.max(clampInt(p.total), s.peers.connected);
                        this.#render();
                    }
                }) || {};
                if (!alive()) return;
                const failed = Array.isArray(res.failed) ? res.failed.map(String) : [];
                const connected = clampInt(res.connected);
                s.peers = { connected, total: Math.max(clampInt(res.total), connected + failed.length), failed };
            },
            sync: async () => {
                const res = await this.#adapter.syncLedger({
                    signal,
                    onProgress: p => {
                        if (!alive() || !p) return;
                        s.sync.total = clampInt(p.total);
                        s.sync.received = Math.min(clampInt(p.received), s.sync.total);
                        this.#render();
                    }
                }) || {};
                if (!alive()) return;
                const blocks = res.blocks === undefined ? (s.sync.total || 0) : clampInt(res.blocks);
                s.sync = { received: blocks, total: blocks };
            }
        };

        try {
            if (!navigator.onLine) throw makeError("NETWORK_ERROR");

            for (let i = start; i < STEPS.length; i++) {
                const id = STEPS[i];
                s.steps[id] = "active";
                this.#render();
                await runners[id]();
                if (!alive()) return;

                if (id === "mesh" && s.peers.failed.length > 0) {
                    s.steps.mesh = "warning";
                    s.phase = "partial";
                    this.#render();
                    return;                       // pause : Réessayer ou Continuer
                }
                s.steps[id] = "done";
                this.#render();
            }

            s.phase = "ready";
            this.#render();
            this.#el["btn-vote"].focus();
            document.dispatchEvent(new CustomEvent("waitingroom:ready",
                { detail: { sessionId: s.sessionId, peers: s.peers.connected } }));
        } catch (err) {
            if (!alive()) return;
              console.error("[WaitingRoom] échec étape", STEPS.find(x => s.steps[x] === "active") || from, err);
            const stepId = STEPS.find(x => s.steps[x] === "active") || from;
            this.#failActive(toCode(err, stepId));
            this.#render();
        }
    }

    retry() {
        const s = this.#state;
        if (s.phase === "partial") this.#run("mesh");
        else if (s.phase === "failed" && s.error) this.#run(s.error.step);
    }

    leave() {
        const s = this.#state;
        this.#el["leave-dialog"].close();
        s.runId += 1;
        this.#abort();
        s.phase = "leaving";
        this.#render();
        try { this.#adapter.leave?.(); } catch { /* on quitte quand même */ }
        location.assign(WaitingRoomPage.JOIN_PAGE);
    }

    // ------------------------------------------------------------ rendu
    #stepDetail(id, status) {
        const { peers, sync } = this.#state, failed = peers.failed.length;
        if (status === "failed") return "Cette étape a échoué : voir le message ci-dessous.";
        if (id === "host") {
            if (status === "active") return "Contact de l’organisateur (délai maximum : 10 secondes)…";
            if (status === "done") return "Connecté à l’organisateur de la session.";
            return "Premier contact avec l’organisateur du scrutin.";
        }
        if (id === "mesh") {
            if (status === "active") return peers.total > 0
                ? `${peers.connected} sur ${peers.total} ${plural(peers.total, "pair connecté", "pairs connectés")}…`
                : "Recherche des autres électeurs connectés…";
            if (status === "warning") return `${failed} ${plural(failed, "pair injoignable", "pairs injoignables")} sur ${peers.total}.`;
            if (status === "done") return peers.total > 0
                ? `${peers.connected} ${plural(peers.connected, "pair connecté", "pairs connectés")}.`
                : "Aucun autre pair pour l’instant : les prochains arrivants se relieront à vous.";
            return "Liaison directe avec les autres électeurs.";
        }
        if (status === "active") return sync.total
            ? `${sync.received} sur ${sync.total} ${plural(sync.total, "bloc reçu", "blocs reçus")}…`
            : "Réception du scrutin et du registre des votes…";
        if (status === "done") return sync.total
            ? `Registre à jour (${sync.total} ${plural(sync.total, "bloc", "blocs")}).`
            : "Registre vide : aucun vote enregistré pour l’instant.";
        return "Réception du registre des votes.";
    }

    #headline() {
        const s = this.#state;
        switch (s.phase) {
            case "ready": return "Prêt à voter.";
            case "partial": return "Maillage partiel : certains pairs sont injoignables.";
            case "failed": return "La connexion a échoué.";
            case "leaving": return "Sortie de la session…";
            case "running": {
                const a = STEPS.find(id => s.steps[id] === "active");
                return a === "host" ? "Connexion à l’organisateur…" : a === "mesh" ? "Liaison avec les autres pairs…"
                    : a === "sync" ? "Synchronisation du registre…" : "Connexion en cours…";
            }
            default: return "Préparation de la connexion…";
        }
    }

    #banner() {
        const s = this.#state, failed = s.peers.failed.length;
        if (s.phase === "failed" && s.error) return { kind: "error", text: ERRORS[s.error.code] || ERRORS.UNKNOWN };
        if (!navigator.onLine) return { kind: "error", text: ERRORS.NETWORK_ERROR };
        if (s.phase === "partial") return { kind: "warning", text:
            `${failed} ${plural(failed, "pair est injoignable", "pairs sont injoignables")}. Réessayez, ou continuez sans ${plural(failed, "lui", "eux")} : votre vote reste valide.` };
        if (s.phase === "ready") return failed > 0
            ? { kind: "warning", text: `Vous pouvez voter, mais ${failed} ${plural(failed, "pair reste injoignable", "pairs restent injoignables")}.` }
            : { kind: "success", text: "Registre synchronisé. Vous pouvez accéder au bulletin." };
        return null;
    }

    #renderStepper() {
        const s = this.#state;
        STEPS.forEach(id => {
            const status = s.steps[id], r = this.#el.steps[id];
            r.li.dataset.status = status;
            r.use.setAttribute("href", ICONS[status]);
            r.badge.textContent = BADGES[status];
            r.detail.textContent = this.#stepDetail(id, status);
            if (status === "active") r.li.setAttribute("aria-current", "step"); else r.li.removeAttribute("aria-current");
        });
    }

    #renderPeers() {
        const el = this.#el, { connected, total, failed } = this.#state.peers;
        el["peer-count"].textContent = String(connected);
        el["peer-of"].textContent = total > 0 ? `sur ${total}` : "";
        el["peer-label"].textContent = plural(connected, "pair connecté", "pairs connectés");
        this.#network?.setPeerCount(connected);

        el["failed-list"].textContent = "";
        el["failed-block"].hidden = failed.length === 0;
        const max = WaitingRoomPage.MAX_FAILED_SHOWN;
        failed.slice(0, max).forEach(id => {
            el["failed-list"].appendChild(Object.assign(document.createElement("li"), { textContent: id }));
        });
        if (failed.length > max) {
            const more = failed.length - max;
            el["failed-list"].appendChild(Object.assign(document.createElement("li"),
                { textContent: `+ ${more} ${plural(more, "autre", "autres")}` }));
        }
    }

    #renderSync() {
        const el = this.#el, status = this.#state.steps.sync, { received, total } = this.#state.sync;
          console.log("[WaitingRoom] renderSync() : status =", status, "| received =", received, "| total =", total);
        
        let pct = 0, text = "En attente", indeterminate = false;
        if (status === "done") {
            pct = 100;
            text = total ? `${total} / ${total} ${plural(total, "bloc", "blocs")}` : "Registre vide : rien à synchroniser";
        } else if (status === "active" || status === "failed") {
            if (total === null) {
                indeterminate = status === "active";
                text = status === "active" ? "Démarrage de la synchronisation…" : "Synchronisation interrompue";
            } else {
                pct = total > 0 ? Math.round((received / total) * 100) : 100;
                text = `${received} / ${total} ${plural(total, "bloc", "blocs")}${status === "failed" ? " (interrompue)" : ""}`;
            }
        }
        pct = Math.min(100, Math.max(0, pct));
        el.progress.dataset.status = status;
        el.progress.classList.toggle("is-indeterminate", indeterminate);
        el["progress-bar"].style.width = indeterminate ? "" : `${pct}%`;
        if (indeterminate) el.progress.removeAttribute("aria-valuenow"); else el.progress.setAttribute("aria-valuenow", String(pct));
        el.progress.setAttribute("aria-valuetext", text);
        el["sync-text"].textContent = text;
    }

    #renderBanner() {
        const b = this.#banner(), key = b ? `${b.kind}|${b.text}` : "";
        if (key === this.#lastBanner) return;
        this.#lastBanner = key;
        const region = this.#el["banner-region"];
        region.textContent = "";
        if (!b) return;

        const box = document.createElement("div");
        box.className = `banner banner--${b.kind}`;
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("class", "icon");
        svg.setAttribute("aria-hidden", "true");
        const use = document.createElementNS(ns, "use");
        use.setAttribute("href", b.kind === "success" ? "#i-check" : b.kind === "warning" ? "#i-alert" : "#i-cross");
        svg.appendChild(use);
        const p = Object.assign(document.createElement("p"), { className: "banner__text", textContent: b.text });
        box.append(svg, p);
        region.appendChild(box);
    }

    #renderActions() {
        const el = this.#el, { phase, error } = this.#state;
        el["btn-retry"].hidden = !(phase === "partial" || (phase === "failed" && error && error.code !== "INVALID_SESSION_ID"));
        el["btn-continue"].hidden = phase !== "partial";
        el["btn-vote"].hidden = phase !== "ready";
        el["btn-leave"].textContent = phase === "ready" ? "Quitter" : "Annuler";
    }

    #render() {
        this.#renderStepper();
        this.#renderPeers();
        this.#renderSync();
        this.#renderBanner();
        const text = this.#headline();
        if (this.#el["status-text"].textContent !== text) this.#el["status-text"].textContent = text;
        this.#renderActions();
    }
}

export default function init({ network }) {
    return new WaitingRoomPage({ network }).init();
}