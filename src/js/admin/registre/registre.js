/* ==========================================================
   P2P-VoteEngine · Page 3 : Registre des électeurs
   JavaScript pur, sans framework.
     registreParse.js  lecture / validation des jetons
     registreVault.js  chiffrement RSA-OAEP (keys.js + ballot.js)
     registre_i18n.js  textes FR / EN  (thème et langue : theme_lang.js)
   ========================================================== */
import { I18N } from "../../../utils/I8n.js";
import { LIMITS, parseLines, mergeEntries, maskToken, checkFile } from "./registreParse.js";
import { saveRegistry, loadRegistry } from "./registreVault.js";

const CONFIG = {
  HOME_PAGE: 'index.html',
  BACK_PAGE: 'admin.html',        // page 2 : création du scrutin
  NEXT_PAGE: 'lancement.html',    // page 4 : clés et lancement de session
  BALLOT_KEY: 'p2pve.ballotDraft',
  SAVE_DELAY: 500,
  TOAST_MS: 4500
};

/* ---------- Utilitaires ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const root = document.documentElement;

/* Textes : la langue courante est celle posée par theme_lang.js sur <html lang> */
const lang = () => (root.lang === 'en' ? 'en' : 'fr');
const lookup = (obj, key) => key.split('.').reduce((o, k) => o?.[k], obj);
const t = (key, vars = {}) =>
  String(lookup(I18N[lang()]?.registre, key) ?? lookup(I18N.fr?.registre, key) ?? key)
    .replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '');
const isOne = n => (lang() === 'fr' ? n < 2 : n === 1);
const plural = (n, base, vars = {}) => t(`${base}.${isOne(n) ? 'one' : 'many'}`, { n, ...vars });

/* ---------- Éléments ---------- */
const el = {};
['alerts', 'noBallot', 'ballotSummary', 'weightedNote', 'weightedText', 'dropzone', 'dropFormat', 'importBtn',
 'fileInput', 'manualLabel', 'manualInput', 'manualHint', 'addBtn', 'counterNum', 'counterText', 'counterWeight',
 'clearBtn', 'tableWrap', 'thWeight', 'rows', 'emptyState', 'vault', 'statusHint', 'statusValid', 'backBtn',
 'nextBtn', 'nextLabel', 'nextArrow', 'clearDialog', 'clearText', 'toasts', 'net', 'netLabel']
  .forEach(id => { el[id] = $('#' + id); });
const spinner = $('.spinner', el.nextBtn);

/* ---------- État ---------- */
function readBallot() {
  try {
    const d = JSON.parse(localStorage.getItem(CONFIG.BALLOT_KEY) || 'null');
    return d && d.title && Array.isArray(d.choices) ? d : null;
  } catch { return null; }
}

const state = {
  entries: [],      // [{ id, token, weight }]
  nextId: 1,
  ballot: readBallot(),
  vault: 'idle',    // idle | saving | saved | error
  alerts: [],       // [{ group, kind, title(), body(), details[] }]
  loading: false
};

const weighted = () => state.ballot?.type === 'weighted';
const defaultWeight = () => Number(state.ballot?.weighting?.defaultWeight) || 1;
const validWeight = w => Number.isInteger(w) && w >= 1 && w <= LIMITS.MAX_WEIGHT;
const badWeights = () => (weighted() ? state.entries.filter(e => !validWeight(e.weight)) : []);
const totalWeight = () => state.entries.reduce((s, e) => s + (validWeight(e.weight) ? e.weight : 0), 0);

/* ==========================================================
   Toasts
   ========================================================== */
function toast(message, kind = 'info') {
  const n = document.createElement('div');
  n.className = 'toast toast--' + kind;
  n.textContent = message;
  el.toasts.append(n);
  setTimeout(() => n.remove(), CONFIG.TOAST_MS);
}

/* ==========================================================
   Alertes (fichier invalide, doublons, lignes ignorées…)
   Les textes sont des fonctions : ils se retraduisent au changement de langue.
   ========================================================== */
function pushAlert(a) {
  state.alerts = [a, ...state.alerts.filter(x => x.group !== a.group)];
  renderAlerts();
}

function dropAlerts(...groups) {
  state.alerts = state.alerts.filter(a => !groups.includes(a.group));
  renderAlerts();
}

function renderAlerts() {
  el.alerts.replaceChildren(...state.alerts.map(a => {
    const box = document.createElement('div');
    box.className = `alert alert--${a.kind}`;
    box.setAttribute('role', a.kind === 'error' ? 'alert' : 'status');
    const icon = a.kind === 'info' ? 'i-info' : 'i-alert';
    box.innerHTML = `
      <svg class="icon"><use href="#${icon}"/></svg>
      <div class="alert__body"><strong></strong><p></p><ul></ul></div>
      <button type="button" class="alert__close"><svg class="icon icon--sm"><use href="#i-x"/></svg></button>`;
    $('strong', box).textContent = a.title();
    $('p', box).textContent = a.body ? a.body() : '';
    $('ul', box).append(...(a.details || []).map(d => Object.assign(document.createElement('li'), { textContent: d() })));
    const close = $('.alert__close', box);
    close.setAttribute('aria-label', t('alert.close'));
    close.addEventListener('click', () => dropAlerts(a.group));
    return box;
  }));
}

/* ==========================================================
   Affichage
   ========================================================== */
function renderStatic() {
  const w = weighted();
  $$('[data-i18n-aria]').forEach(n => n.setAttribute('aria-label', t(n.dataset.i18nAria)));
  el.manualLabel.textContent = t(w ? 'manual.labelWeighted' : 'manual.label');
  el.manualInput.placeholder = t(w ? 'manual.placeholderWeighted' : 'manual.placeholder');
  el.manualHint.textContent = t(w ? 'manual.hintWeighted' : 'manual.hint', { w: defaultWeight() });
  el.dropFormat.textContent = t(w ? 'drop.formatWeighted' : 'drop.format');
  el.weightedNote.hidden = !w;
  el.weightedText.textContent = t('weighted.text', { w: defaultWeight() });
  el.thWeight.hidden = !w;
}

function renderSummary() {
  const b = state.ballot;
  el.noBallot.hidden = Boolean(b);
  el.ballotSummary.hidden = !b;
  if (!b) return;
  $('.bs-title', el.ballotSummary).textContent = b.title;
  $('.bs-type', el.ballotSummary).textContent = t(`type.${b.type}`);
  $('.bs-meta', el.ballotSummary).textContent = t('ballot.choices', { n: b.choices.length });
}

function renderCount() {
  const n = state.entries.length;
  el.counterNum.textContent = n;
  el.counterText.textContent = t(isOne(n) ? 'count.one' : 'count.many');
  el.counterWeight.hidden = !(weighted() && n > 0);
  el.counterWeight.textContent = t('count.weight', { w: totalWeight() });
  el.clearBtn.disabled = n === 0;
}

function buildRow(e, i) {
  const tr = document.createElement('tr');
  tr.dataset.id = e.id;
  tr.innerHTML = `
    <td class="col-n">${i + 1}</td>
    <td class="col-token"><code class="token"></code></td>
    ${weighted() ? `<td class="col-weight"><div class="control"><input type="number" class="weight-input" min="1" step="1" inputmode="numeric"></div></td>` : ''}
    <td class="col-del"><button type="button" class="icon-btn delete"><svg class="icon"><use href="#i-trash"/></svg></button></td>`;
  $('.token', tr).textContent = maskToken(e.token);
  const input = $('.weight-input', tr);
  if (input) {
    input.value = Number.isFinite(e.weight) ? e.weight : '';
    input.setAttribute('aria-label', t('table.weightOf', { n: i + 1 }));
    $('.control', tr).classList.toggle('is-invalid', !validWeight(e.weight));
  }
  $('.delete', tr).setAttribute('aria-label', t('table.delete', { n: i + 1 }));
  return tr;
}

function renderTable() {
  const empty = state.entries.length === 0;
  el.tableWrap.hidden = empty;
  el.emptyState.hidden = !empty;
  el.rows.replaceChildren(...state.entries.map(buildRow));
}

function renderActions() {
  const n = state.entries.length;
  const reason = !state.ballot ? 'status.noBallot' : n === 0 ? 'status.empty' : badWeights().length ? 'status.badWeights' : null;
  const ready = !reason;
  el.nextBtn.disabled = !ready || state.loading;
  el.statusValid.hidden = !ready;
  el.statusHint.hidden = ready;
  if (reason) el.statusHint.textContent = t(reason);
  else $('span', el.statusValid).textContent = `${t('status.ready')} · ${n} ${t(isOne(n) ? 'count.one' : 'count.many')}`;
}

function renderVault() {
  const s = state.entries.length ? state.vault : 'idle';
  el.vault.hidden = s === 'idle';
  el.vault.dataset.state = s;
  if (s === 'idle') return;
  const icon = $('use', el.vault);
  icon.setAttribute('href', s === 'saving' ? '#i-loader' : s === 'error' ? '#i-alert' : '#i-lock');
  $('svg', el.vault).classList.toggle('spinner', s === 'saving');
  $('span', el.vault).textContent = t(`vault.${s}`);
}

function renderNet() {
  const on = navigator.onLine;
  el.net.dataset.state = on ? 'online' : 'offline';
  el.netLabel.textContent = t(on ? 'net.online' : 'net.offline');
}

function renderAll() {
  renderStatic();
  renderSummary();
  renderCount();
  renderTable();
  renderActions();
  renderVault();
  renderAlerts();
  renderNet();
}

/* ==========================================================
   Enregistrement chiffré (registreVault.js)
   ========================================================== */
let saveP = Promise.resolve();
let saveSeq = 0;
let saveTimer = 0;

function persist() {
  clearTimeout(saveTimer);
  if (badWeights().length) return saveP;                 // on attend des poids valides
  const snapshot = state.entries.map(({ token, weight }) => ({ token, weight }));
  const mine = ++saveSeq;
  state.vault = 'saving';
  renderVault();
  saveP = saveP
    .then(() => saveRegistry(snapshot))
    .then(ok => ok, () => false)
    .then(ok => {
      if (mine !== saveSeq) return;
      state.vault = ok ? 'saved' : 'error';
      renderVault();
    });
  return saveP;
}

const persistSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, CONFIG.SAVE_DELAY); };

/* ==========================================================
   Ajout de jetons (fichier ou saisie manuelle)
   ========================================================== */
function addEntries(list) {
  state.entries.push(...list.map(e => ({ id: state.nextId++, ...e })));
}

/* Retourne { added, invalid } ; affiche les alertes correspondantes */
function ingest(text) {
  dropAlerts('file', 'dup', 'ignored', 'overflow');
  const parsed = parseLines(text, { weighted: weighted(), defaultWeight: defaultWeight() });

  if (parsed.invalid.length) {
    const n = parsed.invalid.length;
    const shown = parsed.invalid.slice(0, 5);
    pushAlert({
      group: 'ignored', kind: 'warning',
      title: () => plural(n, 'alert.ignored'),
      details: [
        ...shown.map(i => () => t(`alert.ignored.${i.reason}`, { line: i.line })),
        ...(n > 5 ? [() => t('alert.dup.more', { k: n - 5 })] : [])
      ]
    });
  }

  if (!parsed.entries.length) {
    dropAlerts('ignored');
    pushAlert({
      group: 'file', kind: 'error',
      title: () => t('alert.noValid'),
      body: () => t(weighted() ? 'file.NO_VALID_W' : 'file.NO_VALID'),
      details: parsed.invalid.slice(0, 3).map(i => () => t(`alert.ignored.${i.reason}`, { line: i.line }))
    });
    return { added: 0, invalid: parsed.invalid };
  }

  const m = mergeEntries(state.entries.map(e => e.token), parsed.entries);
  addEntries(m.accepted);

  if (m.duplicates.length) {
    const n = m.duplicates.length;
    const shown = m.duplicates.slice(0, 5).map(maskToken);
    pushAlert({
      group: 'dup', kind: 'warning',
      title: () => plural(n, 'alert.dup'),
      body: () => t('alert.dup.text'),
      details: [...shown.map(s => () => s), ...(n > 5 ? [() => t('alert.dup.more', { k: n - 5 })] : [])]
    });
  }
  if (m.overflow) {
    pushAlert({
      group: 'overflow', kind: 'warning',
      title: () => t('alert.overflow.title'),
      body: () => t('alert.overflow.text', { max: LIMITS.MAX_VOTERS, n: m.overflow })
    });
  }

  if (m.accepted.length) {
    toast(plural(m.accepted.length, 'toast.added'), 'success');
    renderCount(); renderTable(); renderActions();
    persist();
  }
  return { added: m.accepted.length, invalid: parsed.invalid };
}

async function importFile(file) {
  el.dropzone.classList.remove('is-error');
  dropAlerts('file');
  const res = await checkFile(file);
  if (!res.ok) {
    el.dropzone.classList.add('is-error');
    pushAlert({
      group: 'file', kind: 'error',
      title: () => t('alert.fileInvalid'),
      body: () => `${file.name} : ${t('file.' + res.reason)}`
    });
    return;
  }
  const r = ingest(res.text);
  if (!r.added && !state.entries.length) el.dropzone.classList.add('is-error');
}

/* ---------- Zone de dépôt ---------- */
el.importBtn.addEventListener('click', e => { e.stopPropagation(); el.fileInput.click(); });
el.dropzone.addEventListener('click', e => { if (!e.target.closest('button, input')) el.fileInput.click(); });
el.fileInput.addEventListener('change', () => {
  const file = el.fileInput.files[0];
  el.fileInput.value = '';                               // permet de réimporter le même fichier
  if (file) importFile(file);
});

['dragenter', 'dragover'].forEach(ev =>
  el.dropzone.addEventListener(ev, e => { e.preventDefault(); el.dropzone.classList.add('is-dragover'); }));
['dragleave', 'dragend'].forEach(ev =>
  el.dropzone.addEventListener(ev, e => {
    if (!el.dropzone.contains(e.relatedTarget)) el.dropzone.classList.remove('is-dragover');
  }));
el.dropzone.addEventListener('drop', e => {
  e.preventDefault();
  el.dropzone.classList.remove('is-dragover');
  const files = Array.from(e.dataTransfer?.files || []);
  if (!files.length) return;
  if (files.length > 1) toast(t('toast.multi', { name: files[0].name }), 'info');
  importFile(files[0]);
});
/* Un fichier lâché à côté de la zone ne doit pas ouvrir la page du navigateur */
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => e.preventDefault());

/* ---------- Saisie manuelle ---------- */
const syncAddBtn = () => { el.addBtn.disabled = !el.manualInput.value.trim(); };
el.manualInput.addEventListener('input', syncAddBtn);
el.manualInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addManual(); }
});
el.addBtn.addEventListener('click', addManual);

function addManual() {
  if (el.addBtn.disabled) return;
  const r = ingest(el.manualInput.value);
  /* Les lignes invalides restent dans la zone pour être corrigées */
  el.manualInput.value = r.invalid.map(i => i.raw).join('\n');
  syncAddBtn();
  el.manualInput.focus();
}

/* ---------- Tableau : suppression et poids ---------- */
el.rows.addEventListener('click', e => {
  const btn = e.target.closest('.delete');
  if (!btn) return;
  const tr = btn.closest('tr');
  const next = tr.nextElementSibling || tr.previousElementSibling;
  state.entries = state.entries.filter(x => x.id !== Number(tr.dataset.id));
  renderCount(); renderTable(); renderActions();
  persist();
  (next ? $(`tr[data-id="${next.dataset.id}"] .delete`, el.rows) : el.manualInput)?.focus();
});

el.rows.addEventListener('input', e => {
  if (!e.target.matches('.weight-input')) return;
  const tr = e.target.closest('tr');
  const entry = state.entries.find(x => x.id === Number(tr.dataset.id));
  if (!entry) return;
  entry.weight = e.target.value === '' ? NaN : Number(e.target.value);
  $('.control', tr).classList.toggle('is-invalid', !validWeight(entry.weight));
  renderCount(); renderActions();
  if (!badWeights().length) persistSoon();
});

/* ---------- Vider la liste (modale de confirmation) ---------- */
el.clearBtn.addEventListener('click', () => {
  el.clearText.textContent = t('dlg.text', { n: state.entries.length });
  el.clearDialog.returnValue = '';
  if (el.clearDialog.showModal) el.clearDialog.showModal();
  else if (confirm(t('dlg.title'))) clearAll();
});
el.clearDialog.addEventListener('close', () => {
  if (el.clearDialog.returnValue === 'clear') clearAll();
});

function clearAll() {
  state.entries = [];
  state.alerts = [];
  el.dropzone.classList.remove('is-error');
  persist();
  renderAll();
  toast(t('toast.cleared'), 'info');
  el.manualInput.focus();
}

/* ==========================================================
   Navigation
   ========================================================== */
function setLoading(on) {
  state.loading = on;
  spinner.hidden = !on;
  el.nextArrow.hidden = on;
  el.nextBtn.classList.toggle('is-loading', on);
  el.nextBtn.setAttribute('aria-busy', String(on));
  el.nextLabel.textContent = t(on ? 'actions.loading' : 'actions.next');
  renderActions();
  if (on) el.nextBtn.disabled = true;
}

el.nextBtn.addEventListener('click', async () => {
  if (el.nextBtn.disabled) return;
  setLoading(true);
  await persist();                                       // attend la fin du chiffrement
  if (state.vault === 'error') {
    setLoading(false);
    toast(t('toast.saveError'), 'error');
    return;
  }
  location.href = CONFIG.NEXT_PAGE;
});

/* ==========================================================
   Langue, réseau, initialisation
   ========================================================== */
/* theme_lang.js pose <html lang> au changement de langue : on retraduit les textes dynamiques */
new MutationObserver(() => { renderAll(); el.nextLabel.textContent = t(state.loading ? 'actions.loading' : 'actions.next'); })
  .observe(root, { attributes: true, attributeFilter: ['lang'] });
window.addEventListener('online', renderNet);
window.addEventListener('offline', renderNet);

(async function init() {
  el.backBtn.href = CONFIG.BACK_PAGE;
  syncAddBtn();
  renderAll();

  const res = await loadRegistry();                      // déchiffre avec decryptBallot
  if (res.status === 'ok') {
    addEntries(res.entries);
    state.vault = 'saved';
  } else if (res.status === 'locked' || res.status === 'corrupt') {
    pushAlert({
      group: 'vault', kind: 'info',
      title: () => t('alert.locked.title'),
      body: () => t('alert.locked.text')
    });
  }
  renderAll();
})();
