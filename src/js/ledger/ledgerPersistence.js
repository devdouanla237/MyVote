/**
 * ledgerPersistence.js : branche le Ledger sur LedgerRepository.
 *
 * À appeler UNE fois par page, juste après `new Ledger(...)` et AVANT la
 * synchronisation réseau (startSync / requestSync) :
 *
 *   import { Ledger } from "../ledger/Ledger.js";
 *   import { LedgerRepository } from "../ledger/LedgerRepository.js";
 *   import { attachPersistence } from "../ledger/ledgerPersistence.js";
 *
 *   const ledger = new Ledger({ validator });
 *   const repo = new LedgerRepository();
 *   const { restored, detach } = await attachPersistence(ledger, sessionId, repo);
 *   // restored = nombre de blocs rechargés depuis le stockage local
 *   // ensuite seulement : startSync({ ledger, mesh })
 *
 * Effet :
 *   1. les blocs sauvegardés sont rechargés dans le Ledger (revalidés un par un :
 *      chaîne, doublons, format) ;
 *   2. chaque nouveau bloc accepté (le tien comme ceux reçus des pairs) est
 *      enregistré automatiquement ;
 *   3. le reçu de chaque bloc (le tien, ceux reçus des pairs, ceux synchronisés ou restaurés)
 *      est enregistré dans le store "receipts" : tous les nœuds ont donc tous les reçus ;
 *   4. sync.js demande ensuite seulement les blocs manquants, car
 *      fromIndex = ledger.getLength().
 */

// Reçu déduit d'un bloc (owned:false) : copie du registre, jamais affichée comme « mon reçu ».
// Seul le navigateur qui a voté écrit owned:true (VoteService) ; saveReceiptIfAbsent ne l'écrase pas.
function mirrorReceipt(repo, sessionId, block) {

    return repo.saveReceiptIfAbsent(sessionId, block.tokenHash, {
        receiptHash: block.receiptHash,
        index: block.index,
        timestamp: block.timestamp,
        sessionId,
        owned: false
    });
}


export async function attachPersistence(ledger, sessionId, repo) {

    let restored = 0;

    // 1. Restauration (avant l'abonnement, pour ne pas réécrire ce qu'on vient de lire)
    try {

        const saved = await repo.load(sessionId);

        if (saved.length > 0) {
            restored = await ledger.load(saved);
        }

    } catch (error) {

        // Données corrompues ou incohérentes : on repart de zéro, le réseau resynchronisera
        console.warn("[persistence] sauvegarde inutilisable, elle est effacée :", error.message);

        await repo.clear(sessionId);

        restored = 0;
    }

    // Reçus des blocs restaurés (sauvegardes faites avant l'existence du store "receipts")
    for (const block of ledger.getBlocks()) {
        await mirrorReceipt(repo, sessionId, block).catch(() => {});
    }

    // 2. Sauvegarde de chaque bloc ajouté ensuite, et de son reçu
    const detach = ledger.onBlockAdded(block => {

        repo.appendBlock(sessionId, block)
            .then(() => mirrorReceipt(repo, sessionId, block))
            .catch(error => console.warn("[persistence] bloc ou reçu non sauvegardé :", error.message));
    });

    return { restored, detach };
}