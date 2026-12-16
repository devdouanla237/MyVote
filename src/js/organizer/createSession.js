/**
 * createSession.js : crée une session de vote complète sur ce navigateur.
 *
 * Étapes :
 *   1. SessionStore.create       -> identifiant de session
 *   2. TokenHasher               -> sel de session et empreintes des jetons
 *   3. generateKeyPair           -> génération des clés cryptographiques
 *   4. Election.fromDraft        -> construction et vérification du scrutin
 *   5. saveElection / saveKey    -> enregistrement des données
 *
 * Si une étape échoue, les données créées sont supprimées.
 */

import { generateKeyPair } from "../crypto/keys.js";
import { Election } from "../election/Election.js";
import TokenHasher from "../organizer/TokenHasher.js";
import { SessionStore } from "./SessionStore.js";

import {
    saveElection,
    saveKey,
    removeElection,
    removeKey
} from "./sessionData.js";


export async function createSession(brouillon, jetons) {

    console.log("[CREATE SESSION] Début de la création.");

    // 1. Création du gestionnaire de sessions.
    const magasin = new SessionStore();

    // 2. Création de l'identifiant de session.
    const session = magasin.create({
        title: brouillon.title,
        endsAt: Date.parse(brouillon.endAt)
    });

    try {

        // 3. Création du gestionnaire de hachage.
        const hasher = new TokenHasher();

        // Récupération du sel généré.
        const sel = hasher.salt;

        console.log("[CREATE SESSION] Sel généré.");

        // 4. Génération des clés cryptographiques.
        const { publicKey, privateKey } = await generateKeyPair();

        console.log("[CREATE SESSION] Clés cryptographiques générées.");

        // 5. Transformation des jetons en empreintes.
        const electeurs = await hasher.buildVoters(jetons);

        console.log("[CREATE SESSION] Empreintes des électeurs générées.");

        // 6. Construction et vérification du scrutin.
        const scrutin = Election.fromDraft(brouillon, {
            sessionId: session.sessionId,
            publicKey,
            salt: sel,
            voters: electeurs
        });

        console.log("[CREATE SESSION] Scrutin construit.");

        // 7. Enregistrement du scrutin.
        saveElection(session.sessionId, scrutin.toJSON());

        // 8. Enregistrement de la clé privée.
        saveKey(session.sessionId, privateKey);

        console.log("[CREATE SESSION] Données enregistrées.");

        // 9. Calcul de l'empreinte du scrutin.
        const empreinte = Election.formatFingerprint(
            await scrutin.computeFingerprint()
        );

        console.log("[CREATE SESSION] Session créée avec succès.");

        return {
            session,
            fingerprint: empreinte
        };

    } catch (erreur) {

        console.error("[CREATE SESSION] Échec de création :", erreur);

        // Suppression de toutes les données liées à cette session.
        magasin.remove(session.sessionId);
        removeElection(session.sessionId);
        removeKey(session.sessionId);

        console.warn("[CREATE SESSION] Nettoyage effectué.");

        throw erreur;
    }
}
