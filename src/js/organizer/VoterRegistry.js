import { TokenParser } from "./TokenParser.js";

export class VoterRegistry {
    #entries = [];
    #nextId = 1;

    static isValidWeight(w) {
        return Number.isInteger(w) && w >= 1 && w <= TokenParser.LIMITS.MAX_WEIGHT;
    }

    get entries() { return this.#entries; }
    get size() { return this.#entries.length; }
    get tokens() { return this.#entries.map(e => e.token); }

    add(list) { this.#entries.push(...list.map(e => ({ id: this.#nextId++, ...e }))); }
    remove(id) { this.#entries = this.#entries.filter(e => e.id !== Number(id)); }
    clear() { this.#entries = []; }
    get(id) { return this.#entries.find(e => e.id === Number(id)); }

    badWeights() { return this.#entries.filter(e => !VoterRegistry.isValidWeight(e.weight)); }
    totalWeight() {
        return this.#entries.reduce((s, e) => s + (VoterRegistry.isValidWeight(e.weight) ? e.weight : 0), 0);
    }
    snapshot() { return this.#entries.map(({ token, weight }) => ({ token, weight })); }
}