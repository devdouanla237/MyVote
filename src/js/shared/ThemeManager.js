export class ThemeManager {
    static KEY = "p2pve.theme";

    
    constructor(storage, root = document.documentElement) {
        this.storage
 = storage;
        this.root = root;
    }

    init() {
        // Sombre par défaut, sauf choix "light" mémorisé
        this.apply(this.storage
.get(ThemeManager.KEY) === "light" ? "light" : "dark");

        document.querySelectorAll("[data-theme-set]").forEach(btn =>
            btn.addEventListener("click", () => this.apply(btn.dataset.themeSet)));

        document.getElementById("themeSingle")
            ?.addEventListener("click", () => this.toggle());

        return this;
    }

    get current() {
        return this.root.getAttribute("data-theme");
    }

    toggle() {
        this.apply(this.current === "dark" ? "light" : "dark");
    }

    apply(theme) {
        this.root.setAttribute("data-theme", theme);

        document.querySelectorAll("[data-theme-set]").forEach(btn => {
            const active = btn.dataset.themeSet === theme;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });

        this.storage
.set(ThemeManager.KEY, theme);
    }
}