import { SafeStorage } from "../shared/SafeStorage.js";

export class BallotDraft {
    static KEY = "p2pve.ballotDraft";
    #storage;

    constructor(storage = new SafeStorage()) { this.#storage = storage; }

    build({ title, description, type, endDate, endTime, maxChoices, defaultWeight, choices }) {
        const draft = {
            title: title.trim(),
            description: description.trim(),
            type,
            endAt: new Date(`${endDate}T${endTime}`).toISOString(),
            choices: choices.map(c => ({ label: c.label.trim(), ...(c.photo && { photo: c.photo }) })),
            savedAt: new Date().toISOString()
        };
        if (type === "multiple") draft.maxChoices = Number(maxChoices);
        if (type === "weighted") {
            draft.weighting = { source: "voter", defaultWeight: Number(defaultWeight), tally: "sum-of-voter-weights" };
        }
        return draft;
    }

    save(draft) { return this.#storage.set(BallotDraft.KEY, JSON.stringify(draft)); }
    clear() { this.#storage.remove(BallotDraft.KEY); }

    restore() {
        try {
            const d = JSON.parse(this.#storage.get(BallotDraft.KEY) || "null");
            return d && Array.isArray(d.choices) ? d : null;
        } catch { return null; }
    }
}