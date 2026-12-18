import { TokenParser } from "./TokenParser.js";
import { VoterRegistry } from "./VoterRegistry.js";
import { RegistryVault } from "./RegistryVault.js";
import { BallotDraft } from "./BallotDraft.js";

const $ = (sel, root = document) => root.querySelector(sel);
const IDS = ["alerts", "noBallot", "ballotSummary", "weightedNote", "weightedText", "dropzone", "dropFormat",
    "importBtn", "fileInput", "manualLabel", "manualInput", "manualHint", "addBtn", "counterNum", "counterText",
    "counterWeight", "clearBtn", "tableWrap", "thWeight", "rows", "emptyState", "vault", "statusHint",
    "statusValid", "backBtn", "backLink", "nextBtn", "nextLabel", "nextArrow", "clearDialog", "clearText"];

export class RegistryPage {
    static BACK_PAGE = "create-scrutin.html";
    static NEXT_PAGE = "lancement.html";
    static SAVE_DELAY = 500;

    #t; #toaster;
    #registry = new VoterRegistry();
    #vault = new RegistryVault();
    #ballot;
    #el = {};
    #spinner;
    #vaultState = "idle";            // idle | saving | saved | error
    #alerts = [];                    // [{ group, kind, title(), body?(), details?[] }]
    #loading = false;
    #saveP = Promise.resolve();
    #saveSeq = 0;
    #saveTimer = 0;

    constructor({ translator, toaster, draft = new BallotDraft() }) {
        this.#t = translator;
        this.#toaster = toaster;
        const d = draft.restore();
        this.#ballot = d && d.title ? d : null;
    }

    // ---- aides de texte
    get #weighted() { return this.#ballot?.type === "weighted"; }
    get #defaultWeight() { return Number(this.#ballot?.weighting?.defaultWeight) || 1; }
    #tr(key, vars) { return this.#t.t(key, vars); }
    #isOne(n) { return this.#t.lang === "fr" ? n < 2 : n === 1; }
    #plural(n, base, vars = {}) { return this.#tr(`${base}.${this.#isOne(n) ? "one" : "many"}`, { n, ...vars }); }

    // =========================================================== init
    async init() {
        IDS.forEach(id => { this.#el[id] = document.getElementById(id); });
        const el = this.#el;
        this.#spinner = $(".spinner", el.nextBtn);
        el.backBtn.href = RegistryPage.BACK_PAGE;
        if (el.backLink) el.backLink.href = RegistryPage.BACK_PAGE;

        this.#bind();
        this.#syncAddBtn();
        this.#renderAll();

        const res = await this.#vault.load();
        if (res.status === "ok") { this.#registry.add(res.entries); this.#vaultState = "saved"; }
        else if (res.status === "locked" || res.status === "corrupt") {
            this.#pushAlert({ group: "vault", kind: "info",
                title: () => this.#tr("alert.locked.title"), body: () => this.#tr("alert.locked.text") });
        }
        this.#renderAll();
        return this;
    }

    // ======================================================= rendu
    #renderStatic() {
        const el = this.#el, w = this.#weighted;
        el.manualLabel.textContent = this.#tr(w ? "manual.labelWeighted" : "manual.label");
        el.manualInput.placeholder = this.#tr(w ? "manual.placeholderWeighted" : "manual.placeholder");
        el.manualHint.textContent = this.#tr(w ? "manual.hintWeighted" : "manual.hint", { w: this.#defaultWeight });
        el.dropFormat.textContent = this.#tr(w ? "drop.formatWeighted" : "drop.format");
        el.weightedNote.hidden = !w;
        el.weightedText.textContent = this.#tr("weighted.text", { w: this.#defaultWeight });
        el.thWeight.hidden = !w;
    }

    #renderSummary() {
        const b = this.#ballot, el = this.#el;
        el.noBallot.hidden = Boolean(b);
        el.ballotSummary.hidden = !b;
        if (!b) return;
        $(".bs-title", el.ballotSummary).textContent = b.title;
        $(".bs-type", el.ballotSummary).textContent = this.#tr(`type.${b.type}`);
        $(".bs-meta", el.ballotSummary).textContent = this.#tr("ballot.choices", { n: b.choices.length });
    }

    #renderCount() {
        const el = this.#el, n = this.#registry.size;
        el.counterNum.textContent = n;
        el.counterText.textContent = this.#tr(this.#isOne(n) ? "count.one" : "count.many");
        el.counterWeight.hidden = !(this.#weighted && n > 0);
        el.counterWeight.textContent = this.#tr("count.weight", { w: this.#registry.totalWeight() });
        el.clearBtn.disabled = n === 0;
    }

    #buildRow(e, i) {
        const tr = document.createElement("tr");
        tr.dataset.id = e.id;
        tr.innerHTML = `
          <td class="col-n">${i + 1}</td>
          <td class="col-token"><code class="token"></code></td>
          ${this.#weighted ? `<td class="col-weight"><div class="control"><input type="number" class="weight-input" min="1" step="1" inputmode="numeric"></div></td>` : ""}
          <td class="col-del"><button type="button" class="icon-btn delete"><svg class="icon"><use href="#i-trash"/></svg></button></td>`;
        $(".token", tr).textContent = TokenParser.mask(e.token);
        const input = $(".weight-input", tr);
        if (input) {
            input.value = Number.isFinite(e.weight) ? e.weight : "";
            input.setAttribute("aria-label", this.#tr("table.weightOf", { n: i + 1 }));
            $(".control", tr).classList.toggle("is-invalid", !VoterRegistry.isValidWeight(e.weight));
        }
        $(".delete", tr).setAttribute("aria-label", this.#tr("table.delete", { n: i + 1 }));
        return tr;
    }

    #renderTable() {
        const el = this.#el, empty = this.#registry.size === 0;
        el.tableWrap.hidden = empty;
        el.emptyState.hidden = !empty;
        el.rows.replaceChildren(...this.#registry.entries.map((e, i) => this.#buildRow(e, i)));
    }

    #renderActions() {
        const el = this.#el, n = this.#registry.size;
        const reason = !this.#ballot ? "status.noBallot" : n === 0 ? "status.empty"
            : (this.#weighted && this.#registry.badWeights().length) ? "status.badWeights" : null;
        const ready = !reason;
        el.nextBtn.disabled = !ready || this.#loading;
        el.statusValid.hidden = !ready;
        el.statusHint.hidden = ready;
        if (reason) el.statusHint.textContent = this.#tr(reason);
        else $("span", el.statusValid).textContent =
            `${this.#tr("status.ready")} · ${n} ${this.#tr(this.#isOne(n) ? "count.one" : "count.many")}`;
    }

    #renderVault() {
        const el = this.#el;
        const s = this.#registry.size ? this.#vaultState : "idle";
        el.vault.hidden = s === "idle";
        el.vault.dataset.state = s;
        if (s === "idle") return;
        $("use", el.vault).setAttribute("href", s === "saving" ? "#i-loader" : s === "error" ? "#i-alert" : "#i-lock");
        $("svg", el.vault).classList.toggle("spinner", s === "saving");
        $("span", el.vault).textContent = this.#tr(`vault.${s}`);
    }

    #renderAlerts() {
        this.#el.alerts.replaceChildren(...this.#alerts.map(a => {
            const box = document.createElement("div");
            box.className = `alert alert--${a.kind}`;
            box.setAttribute("role", a.kind === "error" ? "alert" : "status");
            box.innerHTML = `
              <svg class="icon"><use href="#${a.kind === "info" ? "i-info" : "i-alert"}"/></svg>
              <div class="alert__body"><strong></strong><p></p><ul></ul></div>
              <button type="button" class="alert__close"><svg class="icon icon--sm"><use href="#i-x"/></svg></button>`;
            $("strong", box).textContent = a.title();
            $("p", box).textContent = a.body ? a.body() : "";
            $("ul", box).append(...(a.details || []).map(d => Object.assign(document.createElement("li"), { textContent: d() })));
            const close = $(".alert__close", box);
            close.setAttribute("aria-label", this.#tr("alert.close"));
            close.addEventListener("click", () => this.#dropAlerts(a.group));
            return box;
        }));
    }

    #renderAll() {
        this.#renderStatic(); this.#renderSummary(); this.#renderCount(); this.#renderTable();
        this.#renderActions(); this.#renderVault(); this.#renderAlerts();
    }

    #refreshList() { this.#renderCount(); this.#renderTable(); this.#renderActions(); }

    #pushAlert(a) { this.#alerts = [a, ...this.#alerts.filter(x => x.group !== a.group)]; this.#renderAlerts(); }
    #dropAlerts(...groups) { this.#alerts = this.#alerts.filter(a => !groups.includes(a.group)); this.#renderAlerts(); }

    // ================================================= enregistrement
    #persist() {
        clearTimeout(this.#saveTimer);
        if (this.#weighted && this.#registry.badWeights().length) return this.#saveP;
        const snapshot = this.#registry.snapshot();
        const mine = ++this.#saveSeq;
        this.#vaultState = "saving";
        this.#renderVault();
        this.#saveP = this.#saveP
            .then(() => this.#vault.save(snapshot))
            .then(ok => ok, () => false)
            .then(ok => {
                if (mine !== this.#saveSeq) return;
                this.#vaultState = ok ? "saved" : "error";
                this.#renderVault();
            });
        return this.#saveP;
    }

    #persistSoon() {
        clearTimeout(this.#saveTimer);
        this.#saveTimer = setTimeout(() => this.#persist(), RegistryPage.SAVE_DELAY);
    }

    // ================================================== ajout de jetons
    // Retourne { added, invalid }
    #ingest(text) {
        this.#dropAlerts("file", "dup", "ignored", "overflow");
        const parsed = TokenParser.parse(text, { weighted: this.#weighted, defaultWeight: this.#defaultWeight });
        const reasonText = i => () => this.#tr(`alert.ignored.${i.reason}`, { line: i.line });

        if (parsed.invalid.length) {
            const n = parsed.invalid.length;
            this.#pushAlert({
                group: "ignored", kind: "warning",
                title: () => this.#plural(n, "alert.ignored"),
                details: [...parsed.invalid.slice(0, 5).map(reasonText),
                    ...(n > 5 ? [() => this.#tr("alert.dup.more", { k: n - 5 })] : [])]
            });
        }

        if (!parsed.entries.length) {
            this.#dropAlerts("ignored");
            this.#pushAlert({
                group: "file", kind: "error",
                title: () => this.#tr("alert.noValid"),
                body: () => this.#tr(this.#weighted ? "file.NO_VALID_W" : "file.NO_VALID"),
                details: parsed.invalid.slice(0, 3).map(reasonText)
            });
            return { added: 0, invalid: parsed.invalid };
        }

        const m = TokenParser.merge(this.#registry.tokens, parsed.entries);
        this.#registry.add(m.accepted);

        if (m.duplicates.length) {
            const n = m.duplicates.length;
            const shown = m.duplicates.slice(0, 5).map(TokenParser.mask);
            this.#pushAlert({
                group: "dup", kind: "warning",
                title: () => this.#plural(n, "alert.dup"),
                body: () => this.#tr("alert.dup.text"),
                details: [...shown.map(s => () => s), ...(n > 5 ? [() => this.#tr("alert.dup.more", { k: n - 5 })] : [])]
            });
        }
        if (m.overflow) {
            this.#pushAlert({
                group: "overflow", kind: "warning",
                title: () => this.#tr("alert.overflow.title"),
                body: () => this.#tr("alert.overflow.text", { max: TokenParser.LIMITS.MAX_VOTERS, n: m.overflow })
            });
        }
        if (m.accepted.length) {
            this.#toaster.success(this.#plural(m.accepted.length, "toast.added"));
            this.#refreshList();
            this.#persist();
        }
        return { added: m.accepted.length, invalid: parsed.invalid };
    }

    async #importFile(file) {
        const dz = this.#el.dropzone;
        dz.classList.remove("is-error");
        this.#dropAlerts("file");
        const res = await TokenParser.checkFile(file);
        if (!res.ok) {
            dz.classList.add("is-error");
            this.#pushAlert({
                group: "file", kind: "error",
                title: () => this.#tr("alert.fileInvalid"),
                body: () => `${file.name} : ${this.#tr("file." + res.reason)}`
            });
            return;
        }
        const r = this.#ingest(res.text);
        if (!r.added && !this.#registry.size) dz.classList.add("is-error");
    }

    #syncAddBtn() { this.#el.addBtn.disabled = !this.#el.manualInput.value.trim(); }

    #addManual() {
        const el = this.#el;
        if (el.addBtn.disabled) return;
        const r = this.#ingest(el.manualInput.value);
        el.manualInput.value = r.invalid.map(i => i.raw).join("\n");   // lignes à corriger
        this.#syncAddBtn();
        el.manualInput.focus();
    }

    #clearAll() {
        this.#registry.clear();
        this.#alerts = [];
        this.#el.dropzone.classList.remove("is-error");
        this.#persist();
        this.#renderAll();
        this.#toaster.show(this.#tr("toast.cleared"), "info");
        this.#el.manualInput.focus();
    }

    // ===================================================== événements
    #bind() {
        const el = this.#el, dz = el.dropzone;

        el.importBtn.addEventListener("click", e => { e.stopPropagation(); el.fileInput.click(); });
        dz.addEventListener("click", e => { if (!e.target.closest("button, input")) el.fileInput.click(); });
        el.fileInput.addEventListener("change", () => {
            const file = el.fileInput.files[0];
            el.fileInput.value = "";
            if (file) this.#importFile(file);
        });

        ["dragenter", "dragover"].forEach(ev =>
            dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("is-dragover"); }));
        ["dragleave", "dragend"].forEach(ev =>
            dz.addEventListener(ev, e => { if (!dz.contains(e.relatedTarget)) dz.classList.remove("is-dragover"); }));
        dz.addEventListener("drop", e => {
            e.preventDefault();
            dz.classList.remove("is-dragover");
            const files = [...(e.dataTransfer?.files || [])];
            if (!files.length) return;
            if (files.length > 1) this.#toaster.show(this.#tr("toast.multi", { name: files[0].name }), "info");
            this.#importFile(files[0]);
        });
        window.addEventListener("dragover", e => e.preventDefault());
        window.addEventListener("drop", e => e.preventDefault());

        el.manualInput.addEventListener("input", () => this.#syncAddBtn());
        el.manualInput.addEventListener("keydown", e => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.#addManual(); }
        });
        el.addBtn.addEventListener("click", () => this.#addManual());

        el.rows.addEventListener("click", e => {
            const btn = e.target.closest(".delete");
            if (!btn) return;
            const tr = btn.closest("tr");
            const next = tr.nextElementSibling || tr.previousElementSibling;
            this.#registry.remove(tr.dataset.id);
            this.#refreshList();
            this.#persist();
            (next ? $(`tr[data-id="${next.dataset.id}"] .delete`, el.rows) : el.manualInput)?.focus();
        });

        el.rows.addEventListener("input", e => {
            if (!e.target.matches(".weight-input")) return;
            const tr = e.target.closest("tr");
            const entry = this.#registry.get(tr.dataset.id);
            if (!entry) return;
            entry.weight = e.target.value === "" ? NaN : Number(e.target.value);
            $(".control", tr).classList.toggle("is-invalid", !VoterRegistry.isValidWeight(entry.weight));
            this.#renderCount(); this.#renderActions();
            if (!this.#registry.badWeights().length) this.#persistSoon();
        });

        el.clearBtn.addEventListener("click", () => {
            el.clearText.textContent = this.#tr("dlg.text", { n: this.#registry.size });
            el.clearDialog.returnValue = "";
            el.clearDialog.showModal();
        });
        el.clearDialog.addEventListener("close", () => {
            if (el.clearDialog.returnValue === "clear") this.#clearAll();
        });

        el.nextBtn.addEventListener("click", () => this.#next());

        // Le Translator change <html lang> : on retraduit les textes dynamiques
        new MutationObserver(() => {
            this.#renderAll();
            el.nextLabel.textContent = this.#tr(this.#loading ? "actions.loading" : "actions.next");
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    }

    #setLoading(on) {
        const el = this.#el;
        this.#loading = on;
        this.#spinner.hidden = !on;
        el.nextArrow.hidden = on;
        el.nextBtn.classList.toggle("is-loading", on);
        el.nextBtn.setAttribute("aria-busy", String(on));
        el.nextLabel.textContent = this.#tr(on ? "actions.loading" : "actions.next");
        this.#renderActions();
        if (on) el.nextBtn.disabled = true;
    }

    async #next() {
        if (this.#el.nextBtn.disabled) return;
        this.#setLoading(true);
        await this.#persist();
        if (this.#vaultState === "error") {
            this.#setLoading(false);
            this.#toaster.error(this.#tr("toast.saveError"));
            return;
        }
        location.href = RegistryPage.NEXT_PAGE;
    }
}

export default function init({ storage, translator, toaster }) {
    return new RegistryPage({ translator, toaster, draft: new BallotDraft(storage) }).init();
}