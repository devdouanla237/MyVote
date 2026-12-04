/* ==========================================================
   P2P-VoteEngine · Création du scrutin (page 2)
   Point d'entrée : relie les modules entre eux.
     config · translate · state · ui · choices · validation · draft
   ========================================================== */
import { CONFIG, $, $$, sleep } from "./config.js";
import { t } from "./translate.js";
import { state, newChoice, choiceById } from "./state.js";
import { toast, initNetwork } from "./ui.js";
import { renderChoices, initChoices } from "./choices.js";
import { validate } from "./validation.js";
import { buildDraft, saveDraft, clearDraft, restoreDraft, toFullJson, toDisplayJson } from "./draft.js";

/* ---------- Éléments ---------- */
const el = {};
['ballotForm', 'formFields', 'title', 'desc', 'maxField', 'maxChoices', 'weightField', 'defaultWeight',
 'endDate', 'endTime', 'typeHint', 'choicesList', 'choicesCount', 'nextBtn', 'nextLabel', 'nextArrow',
 'cancelBtn', 'statusHint', 'statusValid', 'leaveDialog', 'resultSection', 'jsonOutput']
  .forEach(id => { el[id] = $('#' + id); });
const spinner = $('.spinner', el.nextBtn);

/* ==========================================================
   Erreurs et barre d'actions
   ========================================================== */
function showError(key, msg) {
  const p = $('#err-' + key);
  if (!p) return;
  const visible = Boolean(msg) && state.touched.has(key);
  p.hidden = !visible;
  $('span', p).textContent = visible ? msg : '';
  if (key !== 'choices') $$('.control', p.closest('.field')).forEach(c => c.classList.toggle('is-invalid', visible));
  if (key === 'title') el.title.setAttribute('aria-invalid', String(visible));
}

function refresh() {
  const e = state.errors = validate();
  const hasErrors = Object.keys(e).length > 0;
  ['title', 'max', 'weight', 'choices', 'date', 'time'].forEach(k => showError(k, e[k]));

  /* Lignes de choix en erreur (libellé vide) */
  const show = state.touched.has('choices');
  const minMsg = t('err.minChoices', { min: CONFIG.MIN_CHOICES });
  $$('.choice-row', el.choicesList).forEach(row => {
    const c = choiceById(row.dataset.id);
    const bad = show && c && !c.label.trim() && Boolean(e.choices) && e.choices !== minMsg;
    $('.choice-input', row).closest('.control').classList.toggle('is-invalid', bad);
  });
  el.choicesCount.classList.toggle('is-error', show && Boolean(e.choices));

  /* Compteurs */
  const n = state.choices.length;
  el.choicesCount.textContent = t('choices.count', { n, min: CONFIG.MIN_CHOICES });
  $('#hint-max').textContent = t('hint.max', { n: Math.max(n - 1, 1) });

  /* Barre d'actions */
  el.statusValid.hidden = hasErrors || state.loading;
  el.statusHint.hidden = !(hasErrors || state.loading);
  el.statusHint.textContent = t(state.loading ? 'status.saving' : 'status.incomplete');
  el.nextBtn.disabled = hasErrors || state.loading;
}

/* ==========================================================
   Type de scrutin
   ========================================================== */
function applyType(type) {
  state.type = type;
  el.maxField.hidden = type !== 'multiple';
  el.weightField.hidden = type !== 'weighted';
  el.typeHint.textContent = t('hint.' + type);
  $('#hint-weight').textContent = t('hint.weightDefault');
  $('#weightUnit').textContent = t('unit.weight');
  $('#weightLabel').textContent = t('field.weight');
}

$$('input[name="type"]').forEach(r => r.addEventListener('change', () => { applyType(r.value); refresh(); }));

/* Champs « touchés » : l'erreur apparaît après la sortie du champ */
[['title', 'title'], ['max', 'maxChoices'], ['weight', 'defaultWeight'], ['date', 'endDate'], ['time', 'endTime']]
  .forEach(([k, id]) => el[id].addEventListener('blur', () => { state.touched.add(k); refresh(); }));
['title', 'desc', 'maxChoices', 'defaultWeight'].forEach(id => el[id].addEventListener('input', refresh));
[['date', 'endDate'], ['time', 'endTime']].forEach(([k, id]) =>
  el[id].addEventListener('input', () => { state.touched.add(k); refresh(); }));

/* ==========================================================
   JSON après validation
   ========================================================== */
let lastJson = '';

function showResult(draft) {
  lastJson = toFullJson(draft);
  $('#resultTitle').textContent = t('result.title');
  $('#copyJson').textContent = t('result.copy');
  $('#downloadJson').textContent = t('result.download');
  el.jsonOutput.textContent = toDisplayJson(draft);
  el.resultSection.hidden = false;
  el.resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('#copyJson').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(lastJson); toast(t('result.copied'), 'success'); }
  catch { toast(t('result.copyError'), 'error'); }
});

$('#downloadJson').addEventListener('click', () => {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([lastJson], { type: 'application/json' })),
    download: 'scrutin.json'
  });
  a.click();
  URL.revokeObjectURL(a.href);
});

/* ==========================================================
   Soumission (bouton Suivant)
   ========================================================== */
function setLoading(on) {
  state.loading = on;
  el.formFields.disabled = el.cancelBtn.disabled = on;
  spinner.hidden = !on;
  el.nextArrow.hidden = on;
  el.nextBtn.classList.toggle('is-loading', on);
  el.nextBtn.setAttribute('aria-busy', String(on));
  el.nextLabel.textContent = t(on ? 'actions.loading' : 'actions.next');
  refresh();
  if (on) el.nextBtn.disabled = true;
}

function focusFirstError() {
  const hit = [['title', 'title'], ['max', 'maxChoices'], ['weight', 'defaultWeight'], ['date', 'endDate'], ['time', 'endTime']]
    .find(([k]) => state.errors[k]);
  (hit ? el[hit[1]] : $('.choice-input', el.choicesList))?.focus();
}

el.ballotForm.addEventListener('submit', async ev => {
  ev.preventDefault();
  ['title', 'date', 'time', 'max', 'weight', 'choices'].forEach(k => state.touched.add(k));
  refresh();
  if (Object.keys(state.errors).length) return focusFirstError();
  if (!navigator.onLine) return toast(t('toast.offline'), 'error');

  setLoading(true);
  await sleep(CONFIG.SAVE_DELAY);
  const draft = buildDraft();
  const ok = saveDraft(draft);
  setLoading(false);
  if (!ok) return toast(t('toast.saveError'), 'error');

  toast(t('toast.saved'), 'success');
  showResult(draft);
  if (CONFIG.NEXT_PAGE) setTimeout(() => { location.href = CONFIG.NEXT_PAGE; }, 1200);
});

/* ==========================================================
   Annuler (confirmation si des données sont saisies)
   ========================================================== */
const isDirty = () => el.title.value.trim() || el.desc.value.trim() || el.endDate.value || el.endTime.value
  || state.choices.some(c => c.label.trim());

el.cancelBtn.addEventListener('click', () => {
  if (!isDirty()) location.href = CONFIG.HOME_PAGE;
  else if (el.leaveDialog.showModal) el.leaveDialog.showModal();
  else if (confirm(t('dlg.title') + ' ' + t('dlg.text'))) location.href = CONFIG.HOME_PAGE;
});

el.leaveDialog.addEventListener('close', () => {
  if (el.leaveDialog.returnValue === 'leave') { clearDraft(); location.href = CONFIG.HOME_PAGE; }
});

/* ==========================================================
   Initialisation
   ========================================================== */
(function init() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  el.endDate.min = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;

  if (!restoreDraft()) state.choices = [newChoice(), newChoice()];

  initChoices(refresh);
  renderChoices();
  applyType(state.type);
  refresh();
  initNetwork();
})();