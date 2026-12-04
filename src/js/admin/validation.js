/* ==========================================================
   validation.js : règles de validation du formulaire
   Retourne { title, date, time, max, weight, choices }
   ========================================================== */
import { CONFIG, $ } from "./config.js";
import { t } from "./translate.js";
import { state } from "./state.js";

const isPosInt = v => Number.isInteger(v) && v >= 1;

export function validate() {
  const e = {};
  const val = id => $(id).value;

  if (!val('#title').trim()) e.title = t('err.title');

  /* Date et heure de fin */
  if (!val('#endDate')) e.date = t('err.dateRequired');
  if (!val('#endTime')) e.time = t('err.timeRequired');
  if (val('#endDate')) {
    const end = new Date(`${val('#endDate')}T${val('#endTime') || '23:59:59'}`);
    if (!(end.getTime() > Date.now())) e.date = t('err.datePast');
  }

  /* Choix : au moins 2, aucun vide, aucun doublon */
  const labels = state.choices.map(c => c.label.trim());
  const filled = labels.filter(Boolean);
  if (filled.length < CONFIG.MIN_CHOICES) e.choices = t('err.minChoices', { min: CONFIG.MIN_CHOICES });
  else if (filled.length < labels.length) e.choices = t('err.emptyChoice');
  else if (new Set(filled.map(l => l.toLowerCase())).size !== filled.length) e.choices = t('err.dupChoice');

  /* Multiple : nombre maximum de choix par électeur */
  if (state.type === 'multiple') {
    const n = Math.max(state.choices.length - 1, 1);
    const v = Number(val('#maxChoices'));
    if (val('#maxChoices') === '' || !isPosInt(v) || v > n) e.max = t('err.max', { n });
  }

  /* Pondéré : poids par défaut d'un électeur (entier ≥ 1) */
  if (state.type === 'weighted' && (val('#defaultWeight') === '' || !isPosInt(Number(val('#defaultWeight'))))) {
    e.weight = t('err.weightDefault');
  }
  return e;
}