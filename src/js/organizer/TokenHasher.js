import { generateSalt, hashToken, buildVoters, sha256Hex } from "./tokenHash.js";
export class TokenHasher {

    #salt;

    // Sans argument : un nouveau sel de session est tiré
    constructor(salt = generateSalt()) {
        if (!/^[0-9a-f]{32}$/.test(salt)) {
            throw new Error("Sel invalide : 32 caractères hexadécimaux attendus.");
        }
        this.#salt = salt;
    }

    get salt() { return this.#salt; }

    // Règle unique des deux côtés : trim seulement
    static normalize(token) {
        return String(token ?? "").trim();
    }

    hash(token) {
        return hashToken(TokenHasher.normalize(token), this.#salt);
    }

    // entries : [{ token, weight }] -> [{ tokenHash, weight }]
    // Lève { code: "DUPLICATE_TOKEN" } si deux jetons ont la même empreinte
    buildVoters(entries) {
        return buildVoters(
            entries.map(e => ({ ...e, token: TokenHasher.normalize(e.token) })),
            this.#salt
        );
    }

   sha256Hex(token) {
        return sha256Hex(TokenHasher.normalize(token));
    }
}   

export default TokenHasher;