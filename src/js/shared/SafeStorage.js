export class SafeStorage {

    constructor(storage = globalThis.localStorage) {
        this.storage = storage;
    }

    get(key) {
        try { return this.storage.getItem(key); } catch { return null; }
    }

    set(key, value) {
        try { this.storage.setItem(key, value); return true; } catch { return false; }
    }

    remove(key) {
        try { this.storage.removeItem(key); } catch { /* ignoré */ }
    }
}