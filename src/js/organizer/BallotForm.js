import { BallotValidator } from "./BallotValidator.js";
import { BallotDraft } from "./BallotDraft.js";
import { ChoiceList } from "./ChoiceList.js";

/* =========================================
   CONFIGURATION DU FORMULAIRE
========================================= */

// Identifiants des éléments HTML utilisés.
const IDS = [
    "ballotForm",
    "formFields",
    "title",
    "desc",
    "maxField",
    "maxChoices",
    "weightField",
    "defaultWeight",
    "endDate",
    "endTime",
    "typeHint",
    "choicesCount",
    "nextBtn",
    "nextLabel",
    "nextArrow",
    "cancelBtn",
    "statusHint",
    "statusValid",
    "leaveDialog"
];

// Messages à afficher selon le type de scrutin.
const TYPE_HINT = {
    single: "hintSingle",
    multiple: "hintMultiple",
    weighted: "hintWeighted"
};

// Correspondance entre les champs et leurs identifiants.
const FIELD_INPUT = [
    ["title", "title"],
    ["max", "maxChoices"],
    ["weight", "defaultWeight"],
    ["date", "endDate"],
    ["time", "endTime"]
];

// Ajoute un zéro devant les nombres inférieurs à 10.
// Exemple : 5 devient 05.
function pad(number) {
    return String(number).padStart(2, "0");
}


/* =========================================
   LOGGER DE DÉBOGAGE (avec flag global)
========================================= */

// ⚠️ Passer à false en production pour désactiver tous les logs.
const DEBUG = true;

const LOG_PREFIX = "[BallotForm]";
let logCounter = 0;

function log(...args) {
    if (!DEBUG) return;
    logCounter++;
    console.log(`${LOG_PREFIX} #${logCounter}`, ...args);
}

function logError(...args) {
    if (!DEBUG) return;
    logCounter++;
    console.error(`${LOG_PREFIX} #${logCounter} [ERREUR]`, ...args);
}

function logWarn(...args) {
    if (!DEBUG) return;
    logCounter++;
    console.warn(`${LOG_PREFIX} #${logCounter} [ATTENTION]`, ...args);
}

function group(label) {
    if (!DEBUG) return;
    console.group(`${LOG_PREFIX} ▼ ${label}`);
}

function groupEnd() {
    if (!DEBUG) return;
    console.groupEnd();
}


/* =========================================
   CLASSE PRINCIPALE
========================================= */

export class BallotForm {

    // Pages de navigation.
    static HOME_PAGE = "../../../index.html";
    static NEXT_PAGE = "registre.html";

    // Délais.
    static SAVE_DELAY = 900;
    static REDIRECT_DELAY = 1200;


    /* =====================================
       ATTRIBUTS DE LA CLASSE
    ===================================== */

    #translator;
    #toaster;
    #validator;
    #draft;
    #choices;

    #elements = {};
    #spinner;

    // Champs déjà utilisés par l'utilisateur.
    #touched = new Set();

    // Erreurs détectées dans le formulaire.
    #errors = {};

    // État du formulaire.
    #loading = false;

    // Type de scrutin par défaut.
    #type = "single";


    /* =====================================
       CONSTRUCTEUR
    ===================================== */

    constructor(options) {

        group("constructeur");

        log("Options reçues :", {
            translator: Boolean(options.translator),
            toaster: Boolean(options.toaster),
            validator: Boolean(options.validator),
            draft: Boolean(options.draft)
        });

        // Récupération des dépendances.
        this.#translator = options.translator;
        this.#toaster = options.toaster;

        // Création du validateur si aucun n'est fourni.
        this.#validator = options.validator || new BallotValidator();

        // Création du gestionnaire de brouillon.
        this.#draft = options.draft || new BallotDraft();

        log("Validateur :", this.#validator.constructor.name);
        log("Brouillon :", this.#draft.constructor.name);


        // Création de la liste des choix.
        this.#choices = new ChoiceList({

            translator: this.#translator,

            toaster: this.#toaster,

            // Cette fonction est appelée lorsque la liste change.
            onChange: (touched) => {

                log("ChoiceList.onChange, touched =", touched);

                if (touched) {
                    this.#touched.add("choices");
                    log("Champ 'choices' marqué comme touché. Set =", [...this.#touched]);
                }

                // Actualiser le formulaire.
                this.refresh();
            }
        });

        log("ChoiceList créée");

        groupEnd();
    }


    /* =====================================
       1. INITIALISATION
    ===================================== */

    init() {

        group("init()");
        log("Démarrage de l'initialisation");

        // Récupérer les éléments HTML.
        this.#getElements();
        log("Éléments HTML récupérés :", Object.keys(this.#elements).length);

        // Vérifier que les éléments HTML existent.
        this.#checkElements();
        log("Tous les éléments HTML sont présents");

        // Récupérer le spinner.
        this.#spinner = this.#elements.nextBtn.querySelector(".spinner");

        if (!this.#spinner) {
            logError("Spinner introuvable dans nextBtn");
            throw new Error("Élément spinner introuvable.");
        }

        log("Spinner trouvé :", this.#spinner);

        // Définir la date minimale.
        this.#setMinimumDate();
        log("Date minimale définie :", this.#elements.endDate.min);

        // Restaurer les anciennes données.
        this.#restoreDraft();

        // Initialiser la liste des choix.
        log("Initialisation de ChoiceList...");
        this.#choices.init();

        log("Rendu de ChoiceList...");
        this.#choices.render();
        log("Nombre de choix après rendu :", this.#choices.count);

        // Écouter les événements du formulaire.
        this.#bindEvents();

        // Appliquer le type de scrutin.
        this.#applyType(this.#type);

        // Actualiser l'affichage.
        this.refresh();

        log("Initialisation terminée");

        groupEnd();

        return this;
    }


    // Récupérer les éléments HTML à partir de leurs identifiants.
    #getElements() {

        log("Récupération des éléments par ID :", IDS);

        for (const id of IDS) {

            this.#elements[id] = document.getElementById(id);

            if (!this.#elements[id]) {
                logWarn(`Élément #${id} introuvable`);
            }
        }
    }


    // Vérifier que tous les éléments HTML sont présents.
    #checkElements() {

        const missingElements = [];

        for (const id of IDS) {

            if (!this.#elements[id]) {
                missingElements.push(id);
            }
        }

        if (missingElements.length > 0) {

            logError("Éléments HTML manquants :", missingElements);

            throw new Error(
                "Éléments HTML introuvables : " +
                missingElements.join(", ")
            );
        }

        log("Vérification des éléments : OK");
    }


    // Définir la date du jour comme date minimale.
    #setMinimumDate() {

        const today = new Date();

        const year = today.getFullYear();
        const month = pad(today.getMonth() + 1);
        const day = pad(today.getDate());

        this.#elements.endDate.min = `${year}-${month}-${day}`;

        log("Date minimale :", this.#elements.endDate.min);
    }


    /* =====================================
       2. RESTAURATION DU BROUILLON
    ===================================== */

    #restoreDraft() {

        group("restoreDraft()");

        // Récupérer les données sauvegardées.
        const savedData = this.#draft.restore();

        log("Données restaurées :", savedData);

        if (savedData) {

            log("Remplissage du formulaire depuis le brouillon");

            // Remplir le formulaire avec les anciennes données.
            this.#fillForm(savedData);

        } else {

            log("Aucun brouillon, création de 2 choix vides par défaut");

            // Créer deux choix vides par défaut.
            this.#choices.load([{}, {}]);
        }

        groupEnd();
    }


    // Remplir les champs du formulaire.
    #fillForm(data) {

        group("fillForm()");

        log("Données à injecter :", data);

        const el = this.#elements;

        el.title.value = data.title || "";
        el.desc.value = data.description || "";

        log("Titre :", el.title.value);
        log("Description :", el.desc.value);


        // Restaurer le type de scrutin.
        const radio = document.querySelector(
            `input[name="type"][value="${data.type}"]`
        );

        if (radio) {

            radio.checked = true;

            this.#type = data.type;

            log("Type restauré :", this.#type);

        } else {

            logWarn("Radio de type introuvable pour :", data.type);
        }


        // Restaurer le nombre maximal de choix.
        if (data.maxChoices) {

            el.maxChoices.value = data.maxChoices;

            log("MaxChoices :", el.maxChoices.value);
        }


        // Restaurer le poids par défaut.
        if (data.weighting && data.weighting.defaultWeight) {

            el.defaultWeight.value = data.weighting.defaultWeight;

            log("DefaultWeight :", el.defaultWeight.value);
        }


        // Restaurer la date et l'heure.
        if (data.endAt) {

            const endDate = new Date(data.endAt);

            log("endAt parsé :", endDate);

            const year = endDate.getFullYear();
            const month = pad(endDate.getMonth() + 1);
            const day = pad(endDate.getDate());

            const hours = pad(endDate.getHours());
            const minutes = pad(endDate.getMinutes());

            el.endDate.value = `${year}-${month}-${day}`;

            el.endTime.value = `${hours}:${minutes}`;

            log("Date :", el.endDate.value, "Heure :", el.endTime.value);
        }


        // Restaurer les propositions.
        log("Chargement des choix :", data.choices);

        this.#choices.load(data.choices);

        groupEnd();
    }


    /* =====================================
       3. RÉCUPÉRATION DES VALEURS
    ===================================== */

    #getFormValues() {

        const el = this.#elements;

        // Récupérer toutes les informations saisies.
        const values = {

            title: el.title.value,

            description: el.desc.value,

            type: this.#type,

            endDate: el.endDate.value,

            endTime: el.endTime.value,

            maxChoices: el.maxChoices.value,

            defaultWeight: el.defaultWeight.value,

            labels: this.#choices.labels,

            choices: this.#choices.items
        };

        log("Valeurs du formulaire :", values);

        return values;
    }


    /* =====================================
       4. GESTION DES ÉVÉNEMENTS
    ===================================== */

    #bindEvents() {

        group("bindEvents()");

        const el = this.#elements;


        // Écouter le changement de type de scrutin.
        const radios = document.querySelectorAll('input[name="type"]');

        log(`Radios de type trouvés : ${radios.length}`);

        radios.forEach((radio) => {

            radio.addEventListener("change", () => {

                log("Changement de type :", radio.value);

                this.#applyType(radio.value);

                this.refresh();
            });
        });


        // Détecter les champs quittés par l'utilisateur.
        FIELD_INPUT.forEach((field) => {

            const key = field[0];
            const id = field[1];

            el[id].addEventListener("blur", () => {

                log(`Blur sur champ '${key}' (id=${id})`);

                this.#touched.add(key);

                log("Champs touchés :", [...this.#touched]);

                this.refresh();
            });
        });


        // Écouter les modifications des champs textuels.
        const textFields = [
            "title",
            "desc",
            "maxChoices",
            "defaultWeight"
        ];

        textFields.forEach((id) => {

            el[id].addEventListener("input", () => {

                log(`Input sur '${id}'`);

                this.refresh();
            });
        });


        // Écouter les modifications de la date et de l'heure.
        const dateFields = [
            ["date", "endDate"],
            ["time", "endTime"]
        ];

        dateFields.forEach((field) => {

            const key = field[0];
            const id = field[1];

            el[id].addEventListener("input", () => {

                log(`Input sur '${id}' (key='${key}')`);

                this.#touched.add(key);

                this.refresh();
            });
        });


        // Soumission du formulaire.
        el.ballotForm.addEventListener("submit", (event) => {

            log("Événement submit déclenché");

            this.submit(event);
        });


        // Annulation du formulaire.
        el.cancelBtn.addEventListener("click", () => {

            log("Clic sur Annuler");

            this.#cancel();
        });


        // Écouter la fermeture de la boîte de dialogue.
        el.leaveDialog.addEventListener("close", () => {

            log("leaveDialog fermé, returnValue =", el.leaveDialog.returnValue);

            if (el.leaveDialog.returnValue === "leave") {

                log("Confirmation de sortie, nettoyage du brouillon");

                this.#draft.clear();

                log("Redirection vers :", BallotForm.HOME_PAGE);

                location.href = BallotForm.HOME_PAGE;

            } else {

                log("Sortie annulée par l'utilisateur");
            }
        });


        // Observer les changements de langue.
        this.#observeLanguage();

        groupEnd();
    }


    /* =====================================
       5. OBSERVATION DE LA LANGUE
    ===================================== */

    #observeLanguage() {

        const observer = new MutationObserver(() => {

            log("Changement de langue détecté, lang =", document.documentElement.lang);

            // Actualiser les informations liées au type.
            this.#applyType(this.#type);

            // Actualiser les textes de la liste des choix.
            this.#choices.refreshLabels();

            // Actualiser le texte du bouton.
            if (this.#loading) {

                this.#elements.nextLabel.textContent =
                    this.#translator.t("actions.loading");

            } else {

                this.#elements.nextLabel.textContent =
                    this.#translator.t("actions.next");
            }

            // Actualiser le formulaire.
            this.refresh();
        });


        // Observer uniquement l'attribut lang du document.
        observer.observe(document.documentElement, {

            attributes: true,

            attributeFilter: ["lang"]
        });

        log("MutationObserver de langue installé");
    }


    /* =====================================
       6. GESTION DU TYPE DE SCRUTIN
    ===================================== */

    #applyType(type) {

        log("applyType() appelé avec :", type);

        const el = this.#elements;

        this.#type = type;


        // Afficher le champ du nombre maximal de choix
        // uniquement pour le scrutin multiple.
        const isMultiple = type === "multiple";
        const isWeighted = type === "weighted";

        log(`maxField hidden = ${!isMultiple}, weightField hidden = ${!isWeighted}`);

        if (isMultiple) {

            el.maxField.hidden = false;

        } else {

            el.maxField.hidden = true;
        }


        // Afficher le champ du poids uniquement
        // pour le scrutin pondéré.
        if (isWeighted) {

            el.weightField.hidden = false;

        } else {

            el.weightField.hidden = true;
        }


        // Afficher l'explication correspondant au type.
        const hintKey = TYPE_HINT[type];

        log("Clé de hint :", "type." + hintKey);

        el.typeHint.textContent = this.#translator.t(
            "type." + hintKey
        );


        // Actualiser les informations sur la pondération.
        document.getElementById("hint-weight").textContent =
            this.#translator.t("weight.hint");

        document.getElementById("weightUnit").textContent =
            this.#translator.t("weight.unit");

        document.getElementById("weightLabel").textContent =
            this.#translator.t("weight.label");
    }


    /* =====================================
       7. TRADUCTION DES ERREURS
    ===================================== */

    #getErrorText(error) {

        if (!error) {
            return "";
        }

        const text = this.#translator.t(error.key, error.vars);

        log(`Traduction erreur '${error.key}' →`, text);

        return text;
    }


    /* =====================================
       8. AFFICHAGE DES ERREURS
    ===================================== */

    #showError(key) {

        const errorElement = document.getElementById("err-" + key);

        if (!errorElement) {

            logWarn(`Élément d'erreur introuvable pour la clé : ${key}`);

            return;
        }


        // Récupérer le message d'erreur.
        const message = this.#getErrorText(this.#errors[key]);


        // Afficher l'erreur seulement si le champ a été utilisé.
        let visible = false;

        if (message && this.#touched.has(key)) {

            visible = true;
        }

        log(`showError('${key}') : message="${message}", touched=${this.#touched.has(key)}, visible=${visible}`);


        errorElement.hidden = !visible;


        // Afficher le message dans le HTML.
        const span = errorElement.querySelector("span");

        if (span) {

            if (visible) {
                span.textContent = message;
            } else {
                span.textContent = "";
            }
        }


        // Ajouter ou retirer le style d'erreur.
        if (key !== "choices") {

            const field = errorElement.closest(".field");

            if (field) {

                const controls = field.querySelectorAll(".control");

                controls.forEach((control) => {

                    control.classList.toggle("is-invalid", visible);
                });
            }
        }


        // Informer les technologies d'assistance
        // lorsque le titre contient une erreur.
        if (key === "title") {

            this.#elements.title.setAttribute(
                "aria-invalid",
                String(visible)
            );
        }
    }


    /* =====================================
       9. ACTUALISATION DU FORMULAIRE
    ===================================== */

    refresh() {

        group("refresh()");

        const el = this.#elements;


        // Récupérer les valeurs du formulaire.
        const values = this.#getFormValues();


        // Vérifier les valeurs avec le validateur.
        this.#errors = this.#validator.validate(values);

        log("Erreurs retournées par le validateur :", this.#errors);


        // Vérifier s'il existe des erreurs.
        const hasErrors = Object.keys(this.#errors).length > 0;

        log("hasErrors =", hasErrors);
        log("Champs touchés :", [...this.#touched]);


        // Afficher les erreurs des différents champs.
        const fields = [
            "title",
            "max",
            "weight",
            "choices",
            "date",
            "time"
        ];

        fields.forEach((key) => {

            this.#showError(key);
        });


        // Vérifier si la liste des choix a été utilisée.
        const choicesTouched = this.#touched.has("choices");


        // Signaler les choix vides.
        const hasChoiceError = Boolean(this.#errors.choices);

        const isMinimumError =
            hasChoiceError &&
            this.#errors.choices.key === "errors.choicesMin";

        log(`choicesTouched=${choicesTouched}, hasChoiceError=${hasChoiceError}, isMinimumError=${isMinimumError}`);


        this.#choices.markEmpty(
            choicesTouched &&
            hasChoiceError &&
            !isMinimumError
        );


        // Ajouter une classe CSS en cas d'erreur.
        el.choicesCount.classList.toggle(
            "is-error",
            choicesTouched && hasChoiceError
        );


        // Compter les propositions.
        const numberOfChoices = this.#choices.count;

        log("Nombre de choix :", numberOfChoices);


        // Afficher le nombre de propositions.
        el.choicesCount.textContent = this.#translator.t(
            "choices.count",
            {
                n: numberOfChoices,
                min: ChoiceList.MIN
            }
        );

        log("Texte choicesCount :", el.choicesCount.textContent);


        // Actualiser l'indication du nombre maximal de choix.
        const maximum = Math.max(numberOfChoices - 1, 1);

        document.getElementById("hint-max").textContent =
            this.#translator.t("max.hint", {
                n: maximum
            });


        // Afficher le message de validation.
        el.statusValid.hidden = hasErrors || this.#loading;


        // Afficher le message d'information.
        el.statusHint.hidden = !(hasErrors || this.#loading);


        // Choisir le message à afficher.
        if (this.#loading) {

            el.statusHint.textContent =
                this.#translator.t("status.saving");

        } else {

            el.statusHint.textContent =
                this.#translator.t("status.incomplete");
        }

        log(`statusValid.hidden=${el.statusValid.hidden}, statusHint.hidden=${el.statusHint.hidden}`);

        groupEnd();
    }


    /* =====================================
       10. GESTION DU CHARGEMENT
    ===================================== */

    #setLoading(isLoading) {

        log("setLoading(", isLoading, ")");

        const el = this.#elements;

        // Mettre à jour l'état du formulaire.
        this.#loading = isLoading;


        // Désactiver les champs pendant la sauvegarde.
        el.formFields.disabled = isLoading;

        el.cancelBtn.disabled = isLoading;


        // Afficher ou cacher le spinner.
        this.#spinner.hidden = !isLoading;


        // Cacher la flèche pendant le chargement.
        el.nextArrow.hidden = isLoading;


        // Modifier le texte du bouton.
        if (isLoading) {

            el.nextLabel.textContent =
                this.#translator.t("actions.loading");

        } else {

            el.nextLabel.textContent =
                this.#translator.t("actions.next");
        }

        log("nextLabel =", el.nextLabel.textContent);


        // Actualiser l'affichage.
        this.refresh();
    }


    /* =====================================
       11. FOCUS SUR LA PREMIÈRE ERREUR
    ===================================== */

    #focusFirstError() {

        log("focusFirstError()");

        // Chercher le premier champ qui contient une erreur.
        let firstError = null;

        for (const field of FIELD_INPUT) {

            const key = field[0];
            const id = field[1];

            if (this.#errors[key]) {

                firstError = id;

                log(`Première erreur trouvée sur '${key}' → id=${id}`);

                break;
            }
        }


        // Donner le focus au premier champ incorrect.
        if (firstError) {

            this.#elements[firstError].focus();

            log("Focus donné à :", firstError);

        } else {

            // Si l'erreur concerne les choix,
            // donner le focus au premier choix.
            log("Pas d'erreur de champ, focus sur le premier choix");

            this.#choices.focusFirst();
        }
    }


    /* =====================================
       12. SOUMISSION DU FORMULAIRE
    ===================================== */

    async submit(event) {

        group("submit()");

        // Empêcher le rechargement de la page.
        event.preventDefault();

        log("Soumission interceptée");


        // Empêcher plusieurs soumissions simultanées.
        if (this.#loading) {

            logWarn("Soumission bloquée : chargement déjà en cours");

            groupEnd();

            return;
        }


        // Considérer tous les champs comme utilisés.
        const fields = [
            "title",
            "date",
            "time",
            "max",
            "weight",
            "choices"
        ];

        fields.forEach((key) => {

            this.#touched.add(key);
        });

        log("Tous les champs marqués comme touchés :", [...this.#touched]);


        // Vérifier une nouvelle fois le formulaire.
        this.refresh();


        // Arrêter si des erreurs existent.
        const hasErrors = Object.keys(this.#errors).length > 0;

        log("hasErrors après refresh :", hasErrors, this.#errors);

        if (hasErrors) {

            logWarn("Formulaire invalide, focus sur la première erreur");

            this.#focusFirstError();

            groupEnd();

            return;
        }


        // Vérifier la connexion Internet.
        if (!navigator.onLine) {

            logWarn("Hors ligne, impossible de sauvegarder");

            this.#toaster.error(
                this.#translator.t("toast.offline")
            );

            groupEnd();

            return;
        }


        // Activer le mode chargement.
        log("Passage en mode chargement");

        this.#setLoading(true);


        let saved = false;


        try {

            // Attendre avant la sauvegarde.
            log(`Attente de ${BallotForm.SAVE_DELAY} ms avant sauvegarde...`);

            await new Promise((resolve) => {

                setTimeout(resolve, BallotForm.SAVE_DELAY);
            });

            log("Délai écoulé, récupération des valeurs");


            // Récupérer les données du formulaire.
            const values = this.#getFormValues();


            // Construire les données à sauvegarder.
            const data = this.#draft.build(values);

            log("Données construites pour la sauvegarde :", data);


            // Sauvegarder le brouillon.
            saved = await this.#draft.save(data);

            log("Résultat de save() :", saved);


        } catch (error) {

            // Afficher l'erreur dans la console.
            logError(
                "Erreur lors de la sauvegarde du bulletin :",
                error
            );

            logError("Stack :", error?.stack);


            // Informer l'utilisateur.
            this.#toaster.error(
                this.#translator.t("toast.saveError")
            );

            groupEnd();

            return;


        } finally {

            // Désactiver le chargement dans tous les cas.
            log("Désactivation du mode chargement");

            this.#setLoading(false);
        }


        // Vérifier si la sauvegarde a réussi.
        if (!saved) {

            logWarn("Sauvegarde échouée (saved=false)");

            this.#toaster.error(
                this.#translator.t("toast.saveError")
            );

            groupEnd();

            return;
        }


        // Informer l'utilisateur du succès.
        log("Sauvegarde réussie, toast succès");

        this.#toaster.success(
            this.#translator.t("toast.saved")
        );


        // Rediriger vers la page suivante.
        log(`Redirection vers ${BallotForm.NEXT_PAGE} dans ${BallotForm.REDIRECT_DELAY} ms`);

        setTimeout(() => {

            location.href = BallotForm.NEXT_PAGE;

        }, BallotForm.REDIRECT_DELAY);

        groupEnd();
    }


    /* =====================================
       13. ANNULATION DU FORMULAIRE
    ===================================== */

    #cancel() {

        group("#cancel()");

        // Récupérer les valeurs actuelles.
        const values = this.#getFormValues();

        log("Valeurs au moment de l'annulation :", values);


        // Vérifier si l'utilisateur a commencé à remplir le formulaire.
        let hasData = false;


        if (values.title.trim() !== "") {

            hasData = true;

            log("Titre non vide");
        }

        if (values.description.trim() !== "") {

            hasData = true;

            log("Description non vide");
        }

        if (values.endDate !== "") {

            hasData = true;

            log("Date non vide");
        }

        if (values.endTime !== "") {

            hasData = true;

            log("Heure non vide");
        }


        // Vérifier si au moins une proposition contient du texte.
        for (const label of values.labels) {

            if (label.trim() !== "") {

                hasData = true;

                log("Label non vide :", label);

                break;
            }
        }

        log("hasData =", hasData);


        // Si aucune donnée n'a été saisie,
        // retourner directement à l'accueil.
        if (!hasData) {

            log("Aucune donnée saisie, retour direct à l'accueil :", BallotForm.HOME_PAGE);

            location.href = BallotForm.HOME_PAGE;

            groupEnd();

            return;
        }


        // Sinon demander une confirmation.
        log("Ouverture de la boîte de dialogue de confirmation");

        this.#elements.leaveDialog.showModal();

        groupEnd();
    }

}


/* =========================================
   14. FONCTION D'INITIALISATION
========================================= */

export default function init(options) {

    group("init() (fonction exportée)");

    log("Options reçues :", {
        translator: Boolean(options?.translator),
        toaster: Boolean(options?.toaster),
        storage: options?.storage
    });

    // Créer le gestionnaire de brouillon.
    const draft = new BallotDraft(options.storage);

    log("BallotDraft créé");


    // Créer le formulaire et l'initialiser.
    const ballotForm = new BallotForm({

        translator: options.translator,

        toaster: options.toaster,

        draft: draft

    });

    log("BallotForm créé");


    const result = ballotForm.init();

    log("init() terminé, retour =", result);

    groupEnd();

    return result;
}