import { generateKeyPair } from "../crypto/keys.js";
import { encryptBallot, decryptBallot } from "../crypto/ballot.js";
import { TokenParser } from "./TokenParser.js";
import { VoterRegistry } from "./VoterRegistry.js";

export class RegistryVault {
    static VAULT_KEY = "p2pve.registry";
    static SESSION_KEY = "p2pve.registry.keys";
    static CHUNK_BYTES = 170;           // < 174 (limite de ballot.js)

    #encoder = new TextEncoder();

    #readKeys() {
        try { return JSON.parse(sessionStorage.getItem(RegistryVault.SESSION_KEY) || "null"); } catch { return null; }
    }

    async #keys(create) {
        let keys = this.#readKeys();
        if (!keys && create) {
            keys = await generateKeyPair();
            try { sessionStorage.setItem(RegistryVault.SESSION_KEY, JSON.stringify(keys)); } catch { /* mémoire seulement */ }
        }
        return keys;
    }

    #chunks(entries) {
        const chunks = [];
        let cur = [];
        for (const e of entries) {
            const line = `${e.token};${e.weight}`;
            if (cur.length && this.#encoder.encode(cur.concat(line).join("\n")).length > RegistryVault.CHUNK_BYTES) {
                chunks.push(cur.join("\n"));
                cur = [];
            }
            cur.push(line);
        }
        if (cur.length) chunks.push(cur.join("\n"));
        return chunks;
    }

    // Liste vide = suppression. Retourne true/false.
    async save(entries) {
        try {
            if (!entries.length) { this.clear(); return true; }
            const keys = await this.#keys(true);
            const chunks = await Promise.all(this.#chunks(entries).map(c => encryptBallot(keys.publicKey, c)));
            localStorage.setItem(RegistryVault.VAULT_KEY,
                JSON.stringify({ v: 1, count: entries.length, chunks, savedAt: Date.now() }));
            return true;
        } catch (e) {
            console.error("RegistryVault.save :", e);
            return false;
        }
    }

    // status : empty | ok | locked | corrupt
    async load() {
        let vault;
        try { vault = JSON.parse(localStorage.getItem(RegistryVault.VAULT_KEY) || "null"); } catch { vault = null; }
        if (!vault || !Array.isArray(vault.chunks)) return { status: "empty", entries: [] };

        const keys = await this.#keys(false);
        if (!keys) { this.clear(); return { status: "locked", entries: [] }; }

        try {
            const entries = [];
            for (const chunk of vault.chunks) {
                const clear = await decryptBallot(keys.privateKey, chunk);
                for (const line of clear.split("\n")) {
                    const cut = line.lastIndexOf(";");
                    const token = line.slice(0, cut);
                    const weight = Number(line.slice(cut + 1));
                    if (cut < 0 || !TokenParser.isValidToken(token) || !VoterRegistry.isValidWeight(weight)) {
                        throw new Error("ligne illisible");
                    }
                    entries.push({ token, weight });
                }
            }
            return { status: "ok", entries };
        } catch (e) {
            console.error("RegistryVault.load :", e);
            this.clear();
            return { status: "corrupt", entries: [] };
        }
    }

    clear() { try { localStorage.removeItem(RegistryVault.VAULT_KEY); } catch { /* ignoré */ } }
}