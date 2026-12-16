export class Toaster {
    

    constructor({ container = document.getElementById("toasts"), duration = 4500 } = {}) {
        this.container = container;
        this.duration = duration;
    }

    // kind : "info" | "success" | "error"
    show(message, kind = "info") {
        if (!this.container) {
            return null;
        }

        const toast = document.createElement("div");
        toast.className = `toast toast--${kind}`;
        toast.textContent = message;          // textContent : aucun HTML injecté

        this.container.append(toast);
        setTimeout(() => toast.remove(), this.duration);

        return toast;
    }

    success(message) { return this.show(message, "success"); }
    error(message)   { return this.show(message, "error"); }
}