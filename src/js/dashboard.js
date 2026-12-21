import { network, hostSession } from "./NetworkManager/host.js";
import { startMesh, stopMesh } from "./NetworkManager/mesh.js";
import { router, MESSAGE_TYPES } from "./NetworkManager/router.js";

const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);

const sessionId = (params.get("session") || "")
  .trim()
  .toUpperCase();

let mesh = null;
let started = false;
let closed = false;

let endAt = null;
let totalElectors = null;

const receivedTokens = new Set();
const peers = new Set();


// ======================================================
// INFORMATIONS DU SCRUTIN
// ======================================================

function loadElectionInfo() {

  try {

    const draft = JSON.parse(
      localStorage.getItem("p2pve.ballotDraft") || "null"
    );

    if (draft?.title) {
      $("election-title").textContent = draft.title;
    }

    if (draft?.endAt) {
      endAt = new Date(draft.endAt);
    }

  } catch (error) {

    console.warn(
      "Impossible de lire le brouillon du scrutin :",
      error
    );

  }

  const totalFromUrl = Number(params.get("totalElectors"));

  const totalFromStorage = Number(
    localStorage.getItem("p2pve.totalElectors")
  );

  totalElectors =
    Number.isInteger(totalFromUrl) && totalFromUrl > 0
      ? totalFromUrl
      : Number.isInteger(totalFromStorage) && totalFromStorage > 0
        ? totalFromStorage
        : null;

  $("vote-total").textContent = `/ ${totalElectors ?? "—"}`;

  $("session-id").textContent = sessionId || "À générer";

  $("end-date-label").textContent =
    endAt && !Number.isNaN(endAt.getTime())
      ? `Fin prévue : ${endAt.toLocaleString("fr-FR")}`
      : "Date de clôture non renseignée";

  updateParticipation();
  updateCountdown();

}


// ======================================================
// NOTIFICATIONS
// ======================================================

function notify(message, kind = "info") {

  $("notice").textContent = message;

  $("notice").dataset.kind = kind;

}


// ======================================================
// ÉTAT DU RÉSEAU
// ======================================================

function updateNetworkStatus(state, label) {

  $("network-status").dataset.state = state;

  $("network-label").textContent = label;

}


// ======================================================
// PARTICIPATION
// ======================================================

function updateParticipation() {

  const count = receivedTokens.size;

  $("vote-count").childNodes[0].textContent =
    String(count) + " ";

  if (totalElectors) {

    const rate = Math.min(
      100,
      count / totalElectors * 100
    );

    $("participation").textContent =
      `${rate.toFixed(1)} %`;

    $("participation-bar").style.width =
      `${rate}%`;

    $("participation-detail").textContent =
      `${count} votant(s) sur ${totalElectors}`;

  } else {

    $("participation").textContent = "—";

    $("participation-bar").style.width = "0%";

    $("participation-detail").textContent =
      "Effectif électoral non renseigné";

  }

}


// ======================================================
// LISTE DES PARTICIPANTS
// ======================================================

function renderPeers() {

  const list = $("peer-list");

  $("peer-count").textContent = String(peers.size);

  $("peer-counter").textContent = String(peers.size);

  list.replaceChildren();

  if (peers.size === 0) {

    const empty = document.createElement("li");

    empty.className = "empty-state";

    empty.textContent =
      "Aucun participant connecté pour le moment.";

    list.append(empty);

    return;

  }

  [...peers].sort().forEach(id => {

    const li = document.createElement("li");

    const peerId = document.createElement("span");

    peerId.className = "peer-id";

    peerId.textContent = id;

    const state = document.createElement("span");

    state.className = "peer-state";

    state.textContent = "Connecté";

    li.append(peerId, state);

    list.append(li);

  });

}


// ======================================================
// COMPTE À REBOURS
// ======================================================

function updateCountdown() {

  if (!endAt || Number.isNaN(endAt.getTime())) {
    return;
  }

  const remaining = endAt.getTime() - Date.now();

  if (remaining <= 0) {

    $("countdown").textContent = "Terminé";

    return;

  }

  const seconds = Math.floor(remaining / 1000);

  const days = Math.floor(seconds / 86400);

  const hours = Math.floor((seconds % 86400) / 3600);

  const minutes = Math.floor((seconds % 3600) / 60);

  const secs = seconds % 60;

  $("countdown").textContent =
    days > 0
      ? `${days} j ${hours} h`
      : `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

}


// ======================================================
// RÉCEPTION DES VOTES
// ======================================================

function handleBallotBlock(message) {

  const block = message?.payload?.block;

  if (!block || typeof block.tokenHash !== "string") {
    return;
  }

  receivedTokens.add(block.tokenHash);

  updateParticipation();

}


// ======================================================
// DÉMARRAGE DE LA SESSION
// ======================================================

async function startDashboardSession() {

  if (started) return;

  if (!/^[A-Z0-9]{8}$/.test(sessionId)) {

    notify(
      "Identifiant de session absent ou invalide. Ouvrez cette page avec ?session=ABCDEFGH.",
      "error"
    );

    return;

  }

  $("start-session").disabled = true;

  $("start-session").textContent = "Démarrage…";

  updateNetworkStatus("connecting", "Connexion en cours");

  notify(
    "Création de la session et initialisation du réseau P2P…"
  );

  try {

    await hostSession(sessionId);

    mesh = startMesh(network, {
      isHost: true
    });

    mesh.on("peer-joined", id => {

      peers.add(id);

      renderPeers();

      notify(
        `${id} vient de rejoindre la session.`,
        "success"
      );

    });

    mesh.on("peer-left", id => {

      peers.delete(id);

      renderPeers();

      notify(
        `${id} a quitté la session.`
      );

    });

    router.registerHandler(
      MESSAGE_TYPES.BALLOT_BLOCK,
      handleBallotBlock
    );

    started = true;

    $("session-state").textContent = "Session active";

    $("session-description").textContent =
      "L’organisateur est connecté et la session accepte les connexions.";

    $("session-dot").classList.add("online");

    $("close-session").disabled = false;

    updateNetworkStatus("online", "Réseau connecté");

    notify(
      "La session est active. Les électeurs peuvent maintenant se connecter.",
      "success"
    );

  } catch (error) {

    console.error(error);

    updateNetworkStatus(
      "offline",
      "Réseau indisponible"
    );

    notify(
      error?.message || "Impossible de démarrer la session.",
      "error"
    );

    $("start-session").disabled = false;

    $("start-session").textContent = "Réessayer";

  }

}


// ======================================================
// ÉVÉNEMENTS DES BOUTONS
// ======================================================

$("start-session").addEventListener(
  "click",
  startDashboardSession
);


$("copy-session").addEventListener("click", async () => {

  if (!sessionId) {

    return notify(
      "Aucun identifiant de session à copier.",
      "error"
    );

  }

  try {

    await navigator.clipboard.writeText(sessionId);

    notify(
      "Identifiant de session copié.",
      "success"
    );

  } catch {

    notify(
      "La copie automatique a échoué. Sélectionnez l’identifiant pour le copier."
    );

  }

});


$("close-session").addEventListener("click", () => {

  if (!started || closed) return;

  if (!window.confirm(
    "Voulez-vous vraiment clore le scrutin ? Cette action doit être irréversible."
  )) return;

  closed = true;

  $("session-state").textContent = "Clôture demandée";

  $("session-description").textContent =
    "L’interface a enregistré la demande. La clôture distribuée nécessite le module dédié.";

  $("close-session").disabled = true;

  notify(
    "La demande de clôture est prise en compte dans l’interface, mais la diffusion CLOSE_ELECTION reste à intégrer.",
    "error"
  );

});


// ======================================================
// THÈME
// ======================================================

$("theme-toggle").addEventListener("click", () => {

  const root = document.documentElement;

  const next =
    root.dataset.theme === "dark"
      ? "light"
      : "dark";

  root.dataset.theme = next;

  localStorage.setItem("p2pve.theme", next);

  $("theme-toggle").textContent =
    next === "dark" ? "☀" : "☾";

});


// ======================================================
// INITIALISATION
// ======================================================

loadElectionInfo();

renderPeers();

updateCountdown();

setInterval(updateCountdown, 1000);


if (sessionId) {

  notify(
    "Identifiant de session chargé. Cliquez sur « Démarrer la session » pour activer le réseau."
  );

  $("start-session").textContent =
    "Démarrer la session";

} else {

  $("start-session").disabled = true;

  notify(
    "Identifiant de session manquant. Ajoutez ?session=ABCDEFGH à l’adresse de cette page.",
    "error"
  );

}