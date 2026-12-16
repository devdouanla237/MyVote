/**
 * ReceiptScreen.js : affichage, copie et téléchargement du reçu de vote.
 * Éléments attendus (vote.html) : #receiptSection, #receiptCode, #receiptMeta,
 * #copyReceipt, #downloadReceipt. Les éléments absents sont tolérés.
 */

import { formatReceipt } from "../crypto/receiptHash.js";

const $ = id => document.getElementById(id);

export class ReceiptScreen {

    constructor() {
        this.receipt = null;
        $("copyReceipt")?.addEventListener("click", () => this.copy());
        $("downloadReceipt")?.addEventListener("click", () => this.download());
    }

    show(receipt) {

        this.receipt = receipt;

        $("receiptCode").textContent = formatReceipt(receipt.receiptHash);

        const meta = $("receiptMeta");

        if (meta) {
            const date = new Date(receipt.timestamp).toLocaleString(document.documentElement.lang || "fr");
            meta.textContent = `${receipt.title} · bloc n° ${receipt.index} · ${date}`;
        }

        $("receiptSection").hidden = false;
        $("receiptSection").scrollIntoView?.({ behavior: "smooth", block: "center" });
    }

    async copy() {

        const button = $("copyReceipt");

        try {
            await navigator.clipboard.writeText(this.receipt.receiptHash);
            this._flash(button, "✓");
        } catch {
            // Presse-papiers refusé : on sélectionne le texte pour une copie manuelle
            const range = document.createRange();
            range.selectNodeContents($("receiptCode"));
            getSelection().removeAllRanges();
            getSelection().addRange(range);
        }
    }

    download() {

        const { receiptHash, index, timestamp, sessionId, title } = this.receipt;

        const text = [
            "P2P-VoteEngine : reçu de vote",
            `Scrutin : ${title}`,
            `Session : ${sessionId}`,
            `Reçu    : ${receiptHash}`,
            `Bloc    : ${index}`,
            `Date    : ${new Date(timestamp).toISOString()}`,
            "",
            "Ce reçu prouve que votre bulletin figure dans le registre.",
            "Il ne révèle ni votre jeton ni votre choix."
        ].join("\n");

        const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
        const link = Object.assign(document.createElement("a"), { href: url, download: `recu-${sessionId}.txt` });

        link.click();
        URL.revokeObjectURL(url);
    }

    _flash(button, symbol) {
        if (!button) return;
        const old = button.textContent;
        button.textContent = symbol;
        setTimeout(() => { button.textContent = old; }, 1200);
    }
}

export default ReceiptScreen;