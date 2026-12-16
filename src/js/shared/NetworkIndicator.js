export class NetworkIndicator {
    #el;
    #label;
    #translator;
    #peerCount = 0;

    // translator : instance de Translator, utilisée pour les textes "net.*"
    constructor({
        translator,
        el = document.getElementById("net"),
        label = document.getElementById("netLabel")
    } = {}) {
        this.#translator = translator;
        this.#el = el;
        this.#label = label;
    }

    init() {
        window.addEventListener("online", () => this.update());
        window.addEventListener("offline", () => this.update());
        navigator.connection?.addEventListener("change", () => this.update());
        this.update();
        return this;
    }

    // Appelé par les pages réseau quand le nombre de pairs change
    setPeerCount(count) {
        this.#peerCount = count;
        this.update();
    }

    get state() {
        if (!navigator.onLine) return "offline";
        if (["slow-2g", "2g"].includes(navigator.connection?.effectiveType)) return "degraded";
        return "online";
    }

    update() {
        if (!this.#el) {
            return;
        }

        const state = this.state;
        this.#el.dataset.state = state;

        if (!this.#label) {
            return;
        }

        const n = this.#peerCount;
        const key = state === "online" ? (n > 1 ? "net.onlineMany" : "net.online") : `net.${state}`;

        this.#label.textContent = this.#translator.t(key, { n });
    }
}