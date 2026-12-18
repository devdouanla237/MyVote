const ROW = `
  <button type="button" class="grip"><svg class="icon"><use href="#i-grip"/></svg></button>
  <span class="badge" aria-hidden="true"></span>
  <div class="control grow"><input type="text" class="choice-input" maxlength="80" autocomplete="off"></div>
  <div class="control control--photo">
    <label class="photo-label">
      <svg class="icon"><use href="#i-image"/></svg>
      <input type="file" class="photo-input" accept="image/*" hidden>
    </label>
  </div>
  <button type="button" class="icon-btn delete"><svg class="icon"><use href="#i-trash"/></svg></button>`;

export class ChoiceList {
    static MIN = 2;
    static MAX_PHOTO_BYTES = 200 * 1024;

    #list; #translator; #toaster; #onChange;
    #choices = [];
    #nextId = 1;
    #drag = null;

    // onChange(touched) : touched = true quand l'erreur "choix" doit devenir visible
    constructor({ list = document.getElementById("choicesList"), translator, toaster, onChange }) {
        this.#list = list;
        this.#translator = translator;
        this.#toaster = toaster;
        this.#onChange = onChange;
    }

    get count() { return this.#choices.length; }
    get labels() { return this.#choices.map(c => c.label); }
    get items() { return this.#choices.map(c => ({ ...c })); }

    #make(label = "", photo = null) { return { id: this.#nextId++, label, photo }; }
    #byId(id) { return this.#choices.find(c => c.id === Number(id)); }

    load(choices = []) {
        this.#choices = choices.map(c => this.#make(c.label || "", c.photo || null));
        while (this.#choices.length < ChoiceList.MIN) this.#choices.push(this.#make());
    }

    render() {
        this.#list.replaceChildren(...this.#choices.map(c => this.#buildRow(c)));
        this.refreshLabels();
    }

    #buildRow(c) {
        const li = document.createElement("li");
        li.className = "choice-row";
        li.dataset.id = c.id;
        li.innerHTML = ROW;
        li.querySelector(".choice-input").value = c.label;
        this.#applyPhoto(li, c.photo);
        return li;
    }

    #applyPhoto(row, photo) {
        const label = row.querySelector(".photo-label");
        label.classList.toggle("has-photo", Boolean(photo));
        label.style.backgroundImage = photo ? `url("${photo}")` : "";
    }

    // Numéros, libellés accessibles, bouton supprimer (minimum 2 choix)
    refreshLabels() {
        const t = (k, n) => this.#translator.t(k, { n });
        const rows = [...this.#list.querySelectorAll(".choice-row")];
        rows.forEach((row, i) => {
            const n = i + 1;
            row.querySelector(".badge").textContent = n;
            row.querySelector(".grip").setAttribute("aria-label", t("choice.move", n));
            const input = row.querySelector(".choice-input");
            input.placeholder = t("choice.placeholder", n);
            input.setAttribute("aria-label", t("choice.placeholder", n));
            const del = row.querySelector(".delete");
            del.setAttribute("aria-label", t("choice.delete", n));
            del.disabled = rows.length <= ChoiceList.MIN;
        });
    }

    // Marque en erreur les lignes dont le libellé est vide
    markEmpty(on) {
        this.#list.querySelectorAll(".choice-row").forEach(row => {
            const empty = !this.#byId(row.dataset.id)?.label.trim();
            row.querySelector(".choice-input").closest(".control").classList.toggle("is-invalid", on && empty);
        });
    }

    focusFirst() { this.#list.querySelector(".choice-input")?.focus(); }

    add() {
        const c = this.#make();
        this.#choices.push(c);
        const row = this.#buildRow(c);
        this.#list.append(row);
        this.refreshLabels();
        row.querySelector(".choice-input").focus();
        this.#onChange(false);
    }

    #syncOrder() {
        const ids = [...this.#list.querySelectorAll(".choice-row")].map(r => Number(r.dataset.id));
        this.#choices.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        this.refreshLabels();
        this.#onChange(false);
    }

    init() {
        const list = this.#list;

        list.addEventListener("input", e => {
            const c = this.#byId(e.target.closest(".choice-row")?.dataset.id);
            if (c && e.target.matches(".choice-input")) { c.label = e.target.value; this.#onChange(false); }
        });

        list.addEventListener("focusout", e => {
            if (e.target.matches(".choice-input")) this.#onChange(true);
        });

        list.addEventListener("click", e => {
            const del = e.target.closest(".delete");
            if (!del || del.disabled) return;
            const row = del.closest(".choice-row");
            this.#choices = this.#choices.filter(c => c.id !== Number(row.dataset.id));
            row.remove();
            this.refreshLabels();
            this.#onChange(true);
            this.focusFirst();
        });

        // Photo : lecture en dataURL
        list.addEventListener("change", e => {
            if (!e.target.matches(".photo-input")) return;
            const row = e.target.closest(".choice-row");
            const c = this.#byId(row?.dataset.id);
            const file = e.target.files[0];
            if (!c || !file) return;
            const fail = key => { this.#toaster.error(this.#translator.t(key)); e.target.value = ""; };
            if (!file.type.startsWith("image/")) return fail("toast.photoInvalid");
            if (file.size > ChoiceList.MAX_PHOTO_BYTES) return fail("toast.photoTooLarge");
            const reader = new FileReader();
            reader.onload = () => { c.photo = reader.result; this.#applyPhoto(row, c.photo); };
            reader.onerror = () => fail("toast.photoInvalid");
            reader.readAsDataURL(file);
        });

        // Réordonner au clavier
        list.addEventListener("keydown", e => {
            const grip = e.target.closest(".grip");
            if (!grip || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
            e.preventDefault();
            const row = grip.closest(".choice-row");
            if (e.key === "ArrowUp" && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
            if (e.key === "ArrowDown" && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
            this.#syncOrder();
            row.querySelector(".grip").focus();
        });

        // Réordonner à la souris ou au doigt
        list.addEventListener("pointerdown", e => {
            const grip = e.target.closest(".grip");
            if (!grip || (e.pointerType === "mouse" && e.button !== 0)) return;
            this.#drag = grip.closest(".choice-row");
            this.#drag.classList.add("is-dragging");
            grip.setPointerCapture(e.pointerId);
        });
        list.addEventListener("pointermove", e => {
            if (!this.#drag) return;
            const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".choice-row");
            if (!over || over === this.#drag || over.parentElement !== list) return;
            const r = over.getBoundingClientRect();
            list.insertBefore(this.#drag, e.clientY > r.top + r.height / 2 ? over.nextElementSibling : over);
        });
        const end = () => {
            if (!this.#drag) return;
            this.#drag.classList.remove("is-dragging");
            this.#drag = null;
            this.#syncOrder();
        };
        list.addEventListener("pointerup", end);
        list.addEventListener("pointercancel", end);

        document.getElementById("addChoice")?.addEventListener("click", () => this.add());
        return this;
    }
}