const LIMITS = Object.freeze({
    MAX_FILE_BYTES: 1024 * 1024, MAX_VOTERS: 2000, MAX_WEIGHT: 1_000_000, TOKEN_MIN: 3, TOKEN_MAX: 64
});
const SEP = /[;,\t]/;
const TOKEN_RE = /^[\x21-\x7E]+$/;
const HEAD_TOKEN = /^(jetons?|tokens?|id|identifiants?)$/i;
const HEAD_WEIGHT = /^(poids|weight|voix|votes?|points?)$/i;
const unquote = s => s.trim().replace(/^"(.*)"$/, "$1").trim();

export class TokenParser {
    static LIMITS = LIMITS;

    static isValidToken(s) {
        return s.length >= LIMITS.TOKEN_MIN && s.length <= LIMITS.TOKEN_MAX
            && TOKEN_RE.test(s) && !SEP.test(s) && !s.includes('"');
    }

    // Texte -> { entries: [{token, weight}], invalid: [{line, reason, raw}] }
    static parse(text, { weighted = false, defaultWeight = 1 } = {}) {
        const entries = [];
        const invalid = [];
        let first = true;

        text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).forEach((raw, i) => {
            if (!raw.trim()) return;
            const cells = raw.split(SEP).map(unquote);

            if (first) {
                first = false;
                if (HEAD_TOKEN.test(cells[0]) && (cells.length < 2 || HEAD_WEIGHT.test(cells[1]))) return;
            }

            const token = cells[0];
            if (!TokenParser.isValidToken(token)) { invalid.push({ line: i + 1, reason: "TOKEN", raw }); return; }

            let weight = 1;
            if (weighted) {
                weight = defaultWeight;
                const cell = cells[1];
                if (cell !== undefined && cell !== "") {
                    const w = Number(cell);
                    if (!/^\d+$/.test(cell) || w < 1 || w > LIMITS.MAX_WEIGHT) {
                        invalid.push({ line: i + 1, reason: "WEIGHT", raw });
                        return;
                    }
                    weight = w;
                }
            }
            entries.push({ token, weight });
        });
        return { entries, invalid };
    }

    // existing : liste de jetons déjà présents
    static merge(existing, incoming, max = LIMITS.MAX_VOTERS) {
        const seen = new Set(existing);
        const accepted = [];
        const duplicates = [];
        let overflow = 0;
        for (const e of incoming) {
            if (seen.has(e.token)) { duplicates.push(e.token); continue; }
            if (seen.size >= max) { overflow++; continue; }
            seen.add(e.token);
            accepted.push(e);
        }
        return { accepted, duplicates, overflow };
    }

    // AB••••12
    static mask(token) {
        if (token.length <= 4) return token[0] + "•".repeat(token.length - 1);
        return token.slice(0, 2) + "•".repeat(Math.min(token.length - 4, 6)) + token.slice(-2);
    }

    // reason : TYPE | EMPTY | TOO_BIG | UNREADABLE
    static async checkFile(file) {
        if (!/\.(txt|csv)$/i.test(file.name)) return { ok: false, reason: "TYPE" };
        if (file.size === 0) return { ok: false, reason: "EMPTY" };
        if (file.size > LIMITS.MAX_FILE_BYTES) return { ok: false, reason: "TOO_BIG" };
        let text;
        try { text = await file.text(); } catch { return { ok: false, reason: "UNREADABLE" }; }
        if (/[\u0000\uFFFD]/.test(text)) return { ok: false, reason: "UNREADABLE" };
        if (!text.trim()) return { ok: false, reason: "EMPTY" };
        return { ok: true, text };
    }
}

export default TokenParser;