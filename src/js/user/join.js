// P2P-VoteEngine – page « Rejoindre une session » (JavaScript pur, sans framework)

// Messages associés aux codes d'erreur du projet
const MESSAGES = {
  INVALID_SESSION_ID: "Session ID invalide : il doit contenir exactement 8 caractères.",
  SESSION_NOT_FOUND: "Session introuvable : vérifiez l'ID ou demandez à l'organisateur s'il a démarré.",
  TIMEOUT: "L'organisateur ne répond pas (délai de 10 secondes dépassé).",
  NETWORK_ERROR: "Problème de connexion : vérifiez votre Internet puis réessayez.",
  INVALID_TOKEN: "Jeton invalide : vérifiez le jeton fourni par l'organisateur.",
  DUPLICATE_TOKEN: "Ce jeton a déjà été utilisé et ne peut plus servir."
};

const $ = (id) => document.getElementById(id);
const form = $('joinForm');
const sid = $('sessionId');
const tok = $('token');
const submit = $('submit');

// À remplacer par la vraie connexion PeerJS.
// Doit se résoudre en cas de succès, ou rejeter avec { code: 'TIMEOUT' | 'SESSION_NOT_FOUND' | ... }
function joinSession(sessionId, token) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject({ code: 'TIMEOUT' }), 10000); // délai de 10 s
    setTimeout(() => { clearTimeout(t); resolve({ sessionId }); }, 1500); // simulation
  });
}

const isValid = () => sid.value.length === 8 && tok.value.trim() !== '';

function clearErrors() {
  $('fSession').classList.remove('has-error');
  $('fToken').classList.remove('has-error');
  $('sessionErr').hidden = true;
  $('tokenErr').hidden = true;
  $('banner').hidden = true;
}

function updateState() {
  const len = sid.value.length;
  $('counter').hidden = len === 0;
  $('counter').textContent = len + '/8';
  submit.disabled = !isValid();
}

function showError(code) {
  clearErrors();
  const msg = MESSAGES[code] || MESSAGES.NETWORK_ERROR;
  if (code === 'INVALID_SESSION_ID') {
    $('fSession').classList.add('has-error');
    $('sessionErr').textContent = msg;
    $('sessionErr').hidden = false;
  } else if (code === 'INVALID_TOKEN' || code === 'DUPLICATE_TOKEN') {
    $('fToken').classList.add('has-error');
    $('tokenErr').textContent = msg;
    $('tokenErr').hidden = false;
  } else {
    $('bannerMsg').textContent = msg;
    $('retry').hidden = !(code === 'TIMEOUT' || code === 'NETWORK_ERROR');
    $('banner').hidden = false;
  }
}

function setLoading(on) {
  form.classList.toggle('is-loading', on);
  $('spinner').hidden = !on;
  $('label').textContent = on ? "Connexion à l'organisateur…" : 'Rejoindre';
  sid.disabled = on;
  tok.disabled = on;
  submit.disabled = on || !isValid();
}

// Majuscules automatiques, 8 caractères alphanumériques max
sid.addEventListener('input', () => {
  sid.value = sid.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  clearErrors();
  updateState();
});
tok.addEventListener('input', () => { clearErrors(); updateState(); });

// Afficher / masquer le jeton
$('showToken').addEventListener('click', (e) => {
  const show = tok.type === 'password';
  tok.type = show ? 'text' : 'password';
  e.currentTarget.textContent = show ? 'Masquer' : 'Afficher';
  e.currentTarget.setAttribute('aria-pressed', String(show));
});

// Soumission
async function submitForm(ev) {
  if (ev) ev.preventDefault();
  if (sid.value.length !== 8) { showError('INVALID_SESSION_ID'); return; }
  clearErrors();
  setLoading(true);
  try {
    await joinSession(sid.value, tok.value.trim());
    location.href = 'waiting.html'; // page 7 : connexion et salle d'attente
  } catch (err) {
    setLoading(false);
    showError(err && err.code);
  }
}
form.addEventListener('submit', submitForm);
$('retry').addEventListener('click', () => submitForm());

// Bascule de thème clair / sombre
$('theme').addEventListener('click', () => {
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark' ||
    (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'light' : 'dark';
});

updateState();
