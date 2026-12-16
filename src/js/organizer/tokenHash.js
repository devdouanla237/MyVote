/**
 * tokenHash.js : empreintes des jetons et sel de session.
 *
 * Le jeton de l'électeur ne circule jamais sur le réseau. Chaque nœud ne connaît que
 *   tokenHash = SHA-256( sel + ":" + jeton )   (64 caractères hexadécimaux minuscules)
 * où le sel est tiré une fois par session (16 octets, 32 caractères hexadécimaux).
 *
 * L'organisateur et l'électeur doivent calculer EXACTEMENT la même chose : le jeton est
 * donc haché tel qu'il est enregistré dans le registre (casse respectée, sans espaces
 * autour). Si la page « Rejoindre » modifie le jeton (majuscules, trim), faites la même
 * transformation lors de la création du registre.
 *
 * Utilisation :
 *   const salt   = generateSalt();
 *   const voters = await buildVoters(entries, salt);   // entries = [{ token, weight }]
 *   const hash   = await hashToken(tokenSaisi, election.salt);
 */

const toHex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");


/** SHA-256 d'un texte (UTF-8), en hexadécimal minuscule. */
export async function sha256Hex(text) {

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));

    return toHex(new Uint8Array(digest));
}


/** Sel de session : 16 octets aléatoires, 32 caractères hexadécimaux. */
export function generateSalt() {

    const bytes = new Uint8Array(16);

    crypto.getRandomValues(bytes);

    return toHex(bytes);
}


/** tokenHash d'un jeton pour un sel donné. */
export function hashToken(token, salt) {

    if (typeof token !== "string" || token === "") {
        return Promise.reject(new Error("Jeton vide."));
    }

    return sha256Hex(`${salt}:${token}`);
}


/**
 * Transforme le registre de l'organisateur en liste publique d'électeurs.
 * @param {{token:string, weight:number}[]} entries
 * @param {string} salt
 * @returns {Promise<{tokenHash:string, weight:number}[]>}
 * @throws {Error} avec .code = "DUPLICATE_TOKEN" si deux jetons donnent la même empreinte
 */
export async function buildVoters(entries, salt) {

    const voters = await Promise.all(
        entries.map(async entry => ({
            tokenHash: await hashToken(entry.token, salt),
            weight: entry.weight ?? 1
        }))
    );

    const seen = new Set();

    for (const voter of voters) {

        if (seen.has(voter.tokenHash)) {
            const error = new Error("Deux jetons identiques dans le registre.");
            error.code = "DUPLICATE_TOKEN";
            throw error;
        }

        seen.add(voter.tokenHash);
    }

    return voters;
}