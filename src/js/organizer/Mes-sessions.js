/**
 * mes-sessions.js : page « Mes sessions » (mes-sessions.html).
 *
 * Affiche les sessions créées par cet organisateur (SessionStore.list),
 * avec un bouton Ouvrir et un bouton Supprimer.
 * Identifiants utilisés dans la page : organizerId, newElection, emptyState, sessionList.
 */

import { SessionStore } from "./SessionStore.js";
import { loadElection, removeElection, removeKey } from "./sessionData.js";

// Pages à adapter si vos fichiers ont un autre nom
const PAGE_CREATION = "create-scrutin.html";
const PAGE_LANCEMENT = "lancement.html";

const LIBELLES = {
    brouillon: "Brouillon",
    ouverte: "Ouverte",
    close: "Clôturée"
};

const magasin = new SessionStore();

const liste = document.getElementById("sessionList");
const messageVide = document.getElementById("emptyState");


// Crée un élément HTML. textContent : un titre saisi ne peut pas injecter de HTML.
function creer(balise, classe, texte) {

    const element = document.createElement(balise);

    if (classe) {
        element.className = classe;
    }

    if (texte) {
        element.textContent = texte;
    }

    return element;
}


function formaterDate(date) {

    return new Date(date).toLocaleString("fr-FR");
}


// Une carte = une session
function creerCarte(session) {

    const scrutin = loadElection(session.sessionId);

    const carte = creer("li", "card");

    carte.append(creer("h2", "", session.title || "Sans titre"));

    const code = creer("p");
    code.append(creer("code", "", session.sessionId));
    carte.append(code);

    carte.append(creer("span", "badge badge--" + session.status, LIBELLES[session.status] || session.status));

    if (Number.isFinite(session.endsAt)) {
        carte.append(creer("p", "muted", "Fin du vote : " + formaterDate(session.endsAt)));
    }

    if (scrutin) {
        const nombre = scrutin.voters.length;
        carte.append(creer("p", "muted", nombre + (nombre > 1 ? " électeurs autorisés" : " électeur autorisé")));
    } else {
        carte.append(creer("p", "muted", "Données du scrutin introuvables : recréez cette session."));
    }

    carte.append(creer("p", "muted", "Créée le " + formaterDate(session.createdAt)));

    carte.append(creerBoutons(session, scrutin !== null));

    return carte;
}


function creerBoutons(session, scrutinPresent) {

    const boutons = creer("div", "card__actions");

    // On ne peut ouvrir qu'une session complète et non clôturée
    if (scrutinPresent && session.status !== "close") {

        const ouvrir = creer("a", "btn btn--primary", "Ouvrir");
        ouvrir.href = PAGE_LANCEMENT + "?session=" + encodeURIComponent(session.sessionId);
        boutons.append(ouvrir);
    }

    const supprimer = creer("button", "btn btn--danger", "Supprimer");
    supprimer.type = "button";
    supprimer.addEventListener("click", function () {
        supprimerSession(session.sessionId);
    });
    boutons.append(supprimer);

    return boutons;
}


function supprimerSession(sessionId) {

    if (!confirm("Supprimer la session " + sessionId + " ? Cette action est définitive.")) {
        return;
    }

    magasin.remove(sessionId);
    removeElection(sessionId);
    removeKey(sessionId);

    afficher();
}


function afficher() {

    const sessions = magasin.list();

    messageVide.hidden = sessions.length > 0;

    liste.replaceChildren(...sessions.map(creerCarte));
}


function demarrer() {

    // Même clé de thème que les autres pages
    document.documentElement.dataset.theme =
        localStorage.getItem("p2pve.theme") === "light" ? "light" : "dark";

    document.getElementById("organizerId").textContent = magasin.getOrganizerId();
    document.getElementById("newElection").href = PAGE_CREATION;

    afficher();
}


demarrer();