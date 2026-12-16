/**
 * LedgerRepository.js : sauvegarde locale du registre (IndexedDB) pour survivre
 * à un rafraîchissement de la page.
 *
 * Trois choses sont stockées, par session :
 *   - les blocs du registre            (store "blocks", clé [sessionId, index])
 *   - le reçu de l'électeur            (store "receipts", clé [sessionId, tokenHash])
 *   - la clé privée révélée / résultat (store "meta", clés "<sessionId>:privateKey" et ":result")
 *
 * Si IndexedDB est indisponible (navigation privée stricte...), un repli sur
 * localStorage est utilisé pour que l'application continue de fonctionner.
 *
 * Utilisation :
 *   const repo = new LedgerRepository();
 *   await repo.appendBlock(sessionId, block);      // un bloc
 *   const blocks = await repo.load(sessionId);     // tableau trié par index
 *   await repo.saveResult(sessionId, result);
 */

const DB_NAME = "p2pve-ledger";
const DB_VERSION = 2;
const STORE_BLOCKS = "blocks";
const STORE_META = "meta";
const STORE_RECEIPTS = "receipts";
const LS_PREFIX = "p2pve.ledger.";


function requestToPromise(request) {

    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}


function transactionDone(tx) {

    return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("Transaction annulée."));
    });
}


export class LedgerRepository {

    constructor() {

        this._dbPromise = null;
    }


    // ------------------------------------------------------------------
    // Ouverture de la base
    // ------------------------------------------------------------------

    _open() {

        if (this._dbPromise) {
            return this._dbPromise;
        }

        this._dbPromise = new Promise((resolve, reject) => {

            if (typeof indexedDB === "undefined") {
                reject(new Error("IndexedDB indisponible."));
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = () => {

                const db = request.result;

                if (!db.objectStoreNames.contains(STORE_BLOCKS)) {
                    db.createObjectStore(STORE_BLOCKS, { keyPath: ["sessionId", "index"] });
                }

                if (!db.objectStoreNames.contains(STORE_META)) {
                    db.createObjectStore(STORE_META, { keyPath: "key" });
                }

                // Reçus de vote (ajouté en version 2) : un reçu par jeton et par session
                if (!db.objectStoreNames.contains(STORE_RECEIPTS)) {
                    db.createObjectStore(STORE_RECEIPTS, { keyPath: ["sessionId", "tokenHash"] });
                }
            };

            let blockedTimer = null;

            request.onsuccess = () => {

                clearTimeout(blockedTimer);

                const db = request.result;

                // Un autre onglet a besoin de mettre la base à jour : on libère la nôtre
                db.onversionchange = () => {
                    db.close();
                    this._dbPromise = null;
                };

                resolve(db);
            };

            request.onerror = () => reject(request.error);

            // Un autre onglet garde l'ancienne version ouverte : on lui laisse 4 s pour se fermer
            request.onblocked = () => {
                console.warn("[LedgerRepository] mise à jour d'IndexedDB en attente : un autre onglet de l'application est encore ouvert.");
                blockedTimer = setTimeout(
                    () => reject(new Error("Ouverture d'IndexedDB bloquée : fermez les autres onglets de l'application.")),
                    4000
                );
            };
        });

        // Si l'ouverture échoue, on pourra réessayer plus tard
        this._dbPromise.catch(() => { this._dbPromise = null; });

        return this._dbPromise;
    }


    // ------------------------------------------------------------------
    // Repli localStorage
    // ------------------------------------------------------------------

    _lsRead(key, fallback) {

        try {
            const raw = localStorage.getItem(LS_PREFIX + key);
            return raw === null ? fallback : JSON.parse(raw);
        } catch {
            return fallback;
        }
    }

    _lsWrite(key, value) {

        try {
            localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
            return true;
        } catch {
            return false;
        }
    }

    _lsRemove(key) {

        try { localStorage.removeItem(LS_PREFIX + key); } catch { /* ignoré */ }
    }


    // ------------------------------------------------------------------
    // Blocs
    // ------------------------------------------------------------------

    /**
     * Enregistre UN bloc (remplace celui qui a le même index).
     * @returns {Promise<boolean>} false si rien n'a pu être écrit
     */
    async appendBlock(sessionId, block) {

        const data = typeof block.toJSON === "function" ? block.toJSON() : { ...block };

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_BLOCKS, "readwrite");

            tx.objectStore(STORE_BLOCKS).put({ sessionId, ...data });

            await transactionDone(tx);

            return true;

        } catch (error) {

            console.warn("[LedgerRepository] IndexedDB indisponible, repli localStorage :", error.message);

            const blocks = this._lsRead(`${sessionId}.blocks`, []);

            blocks[data.index] = data;

            return this._lsWrite(`${sessionId}.blocks`, blocks);
        }
    }

    /** Enregistre plusieurs blocs d'un coup (ex. après une synchronisation). */
    async save(sessionId, blocks) {

        for (const block of blocks) {
            await this.appendBlock(sessionId, block);
        }

        return true;
    }

    /**
     * Relit les blocs sauvegardés, triés par index.
     * @returns {Promise<object[]>}
     */
    async load(sessionId) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_BLOCKS, "readonly");

            const range = IDBKeyRange.bound([sessionId, 0], [sessionId, Number.MAX_SAFE_INTEGER]);

            const rows = await requestToPromise(tx.objectStore(STORE_BLOCKS).getAll(range));

            return rows
                .sort((a, b) => a.index - b.index)
                .map(({ sessionId: _ignored, ...block }) => block);

        } catch (error) {

            return this._lsRead(`${sessionId}.blocks`, []).filter(Boolean);
        }
    }


    // ------------------------------------------------------------------
    // Données annexes : reçu, clé privée révélée, résultat
    // ------------------------------------------------------------------

    async _putMeta(sessionId, name, value) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_META, "readwrite");

            tx.objectStore(STORE_META).put({ key: `${sessionId}:${name}`, value });

            await transactionDone(tx);

            return true;

        } catch {

            return this._lsWrite(`${sessionId}.${name}`, value);
        }
    }

    async _getMeta(sessionId, name) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_META, "readonly");

            const row = await requestToPromise(tx.objectStore(STORE_META).get(`${sessionId}:${name}`));

            return row ? row.value : null;

        } catch {

            return this._lsRead(`${sessionId}.${name}`, null);
        }
    }

    /**
     * Enregistre le reçu de l'électeur (jamais son choix, jamais son jeton en clair).
     * @param {string} sessionId
     * @param {string} tokenHash  empreinte du jeton : un reçu par électeur
     * @param {object} receipt    { receiptHash, index, timestamp, sessionId, title, owned }
     *                            owned = true : reçu du votant de CE navigateur (seul celui-là s'affiche)
     * @returns {Promise<boolean>}
     */
    async saveReceipt(sessionId, tokenHash, receipt) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_RECEIPTS, "readwrite");

            tx.objectStore(STORE_RECEIPTS).put({ ...receipt, sessionId, tokenHash });

            await transactionDone(tx);

            return true;

        } catch (error) {

            console.warn("[LedgerRepository] reçu : repli localStorage :", error.message);

            return this._lsWrite(`${sessionId}.receipt.${tokenHash.slice(0, 16)}`, receipt);
        }
    }

    /**
     * Enregistre un reçu SEULEMENT s'il n'existe pas encore (lecture + écriture dans une seule
     * transaction : un reçu « owned » déjà écrit par le votant n'est jamais écrasé).
     */
    async saveReceiptIfAbsent(sessionId, tokenHash, receipt) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_RECEIPTS, "readwrite");

            const store = tx.objectStore(STORE_RECEIPTS);

            const existing = await requestToPromise(store.get([sessionId, tokenHash]));

            if (!existing) {
                store.put({ ...receipt, sessionId, tokenHash });
            }

            await transactionDone(tx);

            return true;

        } catch {

            return false;
        }
    }

    /**
     * Relit le reçu d'un électeur.
     * @returns {Promise<object|null>}
     */
    async loadReceipt(sessionId, tokenHash) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_RECEIPTS, "readonly");

            const row = await requestToPromise(tx.objectStore(STORE_RECEIPTS).get([sessionId, tokenHash]));

            if (row) {
                const { tokenHash: _ignored, ...receipt } = row;
                return receipt;
            }

        } catch {

            const fallback = this._lsRead(`${sessionId}.receipt.${tokenHash.slice(0, 16)}`, null);

            if (fallback) {
                return fallback;
            }
        }

        return this._legacyReceipt(sessionId, tokenHash);
    }

    /** Tous les reçus connus de cette session (ceux de tous les votants), triés par index de bloc. */
    async listReceipts(sessionId) {

        try {

            const db = await this._open();

            const tx = db.transaction(STORE_RECEIPTS, "readonly");

            const rows = await requestToPromise(tx.objectStore(STORE_RECEIPTS).getAll(
                IDBKeyRange.bound([sessionId, ""], [sessionId, "\uffff"])
            ));

            return rows.sort((a, b) => a.index - b.index).map(({ tokenHash: _ignored, ...receipt }) => receipt);

        } catch {

            return [];
        }
    }

    /** Un reçu saisi par un électeur figure-t-il dans la session ? (vérification publique) */
    async findReceipt(sessionId, receiptHash) {

        const wanted = String(receiptHash ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();

        return (await this.listReceipts(sessionId)).find(item => item.receiptHash === wanted) ?? null;
    }

    // Anciens reçus (versions précédentes : localStorage) : relus et migrés vers IndexedDB
    _legacyReceipt(sessionId, tokenHash) {

        try {

            const key = `p2pve.receipt.${sessionId}.${tokenHash.slice(0, 16)}`;

            const receipt = JSON.parse(localStorage.getItem(key));

            if (receipt) {
                this.saveReceipt(sessionId, tokenHash, { ...receipt, owned: true })
                    .then(ok => { if (ok) localStorage.removeItem(key); });
            }

            return receipt ? { ...receipt, owned: true } : null;

        } catch {

            return null;
        }
    }

    savePrivateKey(sessionId, jwk) { return this._putMeta(sessionId, "privateKey", jwk); }
    loadPrivateKey(sessionId) { return this._getMeta(sessionId, "privateKey"); }

    saveResult(sessionId, result) { return this._putMeta(sessionId, "result", result); }
    loadResult(sessionId) { return this._getMeta(sessionId, "result"); }


    // ------------------------------------------------------------------
    // Suppression
    // ------------------------------------------------------------------

    async clear(sessionId) {

        try {

            const db = await this._open();

            const tx = db.transaction([STORE_BLOCKS, STORE_META, STORE_RECEIPTS], "readwrite");

            tx.objectStore(STORE_BLOCKS).delete(
                IDBKeyRange.bound([sessionId, 0], [sessionId, Number.MAX_SAFE_INTEGER])
            );

            tx.objectStore(STORE_RECEIPTS).delete(
                IDBKeyRange.bound([sessionId, ""], [sessionId, "\uffff"])
            );

            ["privateKey", "result"].forEach(name =>
                tx.objectStore(STORE_META).delete(`${sessionId}:${name}`));

            await transactionDone(tx);

        } catch { /* on nettoie aussi le repli */ }

        ["blocks", "receipt", "privateKey", "result"].forEach(name =>
            this._lsRemove(`${sessionId}.${name}`));
    }
}

export default LedgerRepository;