import { SessionStore } from "./sessionStore.js";

class SessionsView {

    // À ADAPTER aux noms de vos pages existantes
    static CREATION_PAGE = "admin.html";
    static LAUNCH_PAGE = "lancement.html";

    #store;
    #list = document.getElementById("sessionList");
    #emptyState = document.getElementById("emptyState");

    constructor(store) {
        this.#store = store;
    }

    init() {
        // Même clé de thème que votre page d'accueil
        document.documentElement.dataset.theme =
            localStorage.getItem("p2pve.theme") === "light" ? "light" : "dark";

        document.getElementById("organizerId").textContent = this.#store.getOrganizerId();
        document.getElementById("newElection").href = SessionsView.CREATION_PAGE;
        this.render();
    }

    render() {
        const sessions = this.#store.list();
        this.#emptyState.hidden = sessions.length > 0;
        this.#list.replaceChildren(...sessions.map(session => this.#card(session)));
    }

    #card(session) {
        const item = this.#element("li", "card");
        const code = this.#element("p");
        code.append(this.#element("code", "", session.sessionId));

        item.append(
            this.#element("h2", "", session.title || "Sans titre"),
            code,
            this.#element("span", `badge badge--${session.status}`, session.status),
            this.#element("p", "muted", "Créée le " + new Date(session.createdAt).toLocaleString("fr-FR")),
            this.#actions(session)
        );
        return item;
    }

    #actions(session) {
        const actions = this.#element("div", "card__actions");

        if (session.status !== "close") {
            const open = this.#element("a", "btn btn--primary", "Ouvrir");
            open.href = `${SessionsView.LAUNCH_PAGE}?session=${encodeURIComponent(session.sessionId)}`;
            actions.append(open);
        }

        const remove = this.#element("button", "btn btn--danger", "Supprimer");
        remove.type = "button";
        remove.addEventListener("click", () => this.#remove(session.sessionId));
        actions.append(remove);

        return actions;
    }

    #remove(sessionId) {
        // Remplacez confirm() par votre modale de la page Composants
        if (confirm(`Supprimer la session ${sessionId} ?`)) {
            this.#store.remove(sessionId);
            this.render();
        }
    }

    // textContent partout : un titre saisi ne peut pas injecter de HTML
    #element(tag, className = "", text = "") {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }
}

new SessionsView(new SessionStore()).init();