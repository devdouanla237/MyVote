export class Translator {
    static KEY = "p2pve.lang";

 
    lang = "fr";

    constructor({ storage, i18n, page, root = document.documentElement }) {
        this.storage = storage;
        this.i18n = i18n;
        this.page = page;
        this.root = root;
    }

    init() {
        document.querySelectorAll(".lang__btn").forEach(btn =>
            btn.addEventListener("click", () => this.apply(btn.dataset.lang)));

        this.apply(this.storage.get(Translator.KEY) === "en" ? "en" : "fr");
        return this;
    }

    get lang() { return this.lang; }

    // Lit "page.clé.sous-clé" dans le dictionnaire de la langue courante
    static lookup(object, path) {
        return path.split(".").reduce((current, key) => current?.[key], object);
    }

    t(key, vars = {}) {
        const text = Translator.lookup(this.i18n[this.lang]?.[this.page], key)
            ?? Translator.lookup(this.i18n.fr?.[this.page], key)
            ?? key;
        return String(text).replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? "");
    }

    apply(lang) {
        const dictionary = this.i18n[lang];
        if (!dictionary) {
            console.warn(`Langue non disponible : ${lang}`);
            return;
        }

        this.lang = lang;
        this.root.lang = lang;   // registre.js observe cet attribut

        const translate = (selector, attribute, apply) =>
            document.querySelectorAll(selector).forEach(el => {
                const key = `${this.page}.${el.getAttribute(attribute)}`;
                const text = Translator.lookup(dictionary, key);
                if (text === undefined) {
                    console.warn(`Traduction manquante : ${key}`);
                    return;
                }
                apply(el, text);
            });

        translate("[data-i18n]", "data-i18n", (el, text) => { el.textContent = text; });
        translate("[data-i18n-placeholder]", "data-i18n-placeholder", (el, text) => { el.placeholder = text; });
        translate("[data-i18n-aria]", "data-i18n-aria", (el, text) => el.setAttribute("aria-label", text));

        document.querySelectorAll("[data-lang]").forEach(btn => {
            const active = btn.dataset.lang === lang;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", String(active));
        });

        this.storage.set(Translator.KEY, lang);
    }
}