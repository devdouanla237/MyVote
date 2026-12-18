export class BallotValidator {
    static MIN_CHOICES = 2;

    // v : { title, endDate, endTime, type, maxChoices, defaultWeight, labels[] }  (valeurs brutes)
    // Retourne { title?, date?, time?, max?, weight?, choices? } avec { key, vars }
    validate(v, now = Date.now()) {
        const e = {};
        const min = BallotValidator.MIN_CHOICES;

        if (!v.title.trim()) e.title = { key: "errors.titleRequired" };
        if (!v.endDate) e.date = { key: "errors.dateRequired" };
        if (!v.endTime) e.time = { key: "errors.timeRequired" };
        if (v.endDate) {
            const end = new Date(`${v.endDate}T${v.endTime || "23:59:59"}`);
            if (!(end.getTime() > now)) e.date = { key: "errors.dateInvalid" };
        }

        const labels = v.labels.map(l => l.trim());
        const filled = labels.filter(Boolean);
        if (filled.length < min) e.choices = { key: "errors.choicesMin", vars: { min } };
        else if (filled.length < labels.length) e.choices = { key: "errors.choicesEmpty" };
        else if (new Set(filled.map(l => l.toLowerCase())).size !== filled.length) e.choices = { key: "errors.choicesDup" };

        if (v.type === "multiple") {
            const n = Math.max(labels.length - 1, 1);
            const x = Number(v.maxChoices);
            if (v.maxChoices === "") e.max = { key: "errors.maxRequired" };
            else if (!Number.isInteger(x) || x < 1 || x > n) e.max = { key: "errors.maxInvalid", vars: { n } };
        }

        if (v.type === "weighted") {
            const w = Number(v.defaultWeight);
            if (v.defaultWeight === "") e.weight = { key: "errors.weightRequired" };
            else if (!Number.isInteger(w) || w < 1) e.weight = { key: "errors.weightInvalid" };
        }
        return e;
    }
}