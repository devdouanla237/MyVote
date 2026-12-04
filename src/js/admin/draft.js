/* ==========================================================
   draft.js : JSON du scrutin (construction, sauvegarde, reprise)

   Scrutin pondéré : chaque ÉLECTEUR a un poids (voix, parts…), fourni par
   le registre (étape 2). Un vote compte autant de fois que le poids de
   l'électeur ; le score d'un choix = somme des poids de ses votants.
   ========================================================== */
import { CONFIG, $, store } from "./config.js";
import { state, newChoice } from "./state.js";

export function buildDraft() {
  const draft = {
    title: $('#title').value.trim(),
    description: $('#desc').value.trim(),
    type: state.type,
    endAt: new Date(`${$('#endDate').value}T${$('#endTime').value}`).toISOString(),
    choices: state.choices.map(c => ({ label: c.label.trim(), ...(c.photo && { photo: c.photo }) })),
    savedAt: new Date().toISOString()
  };
  if (state.type === 'multiple') draft.maxChoices = Number($('#maxChoices').value);
  if (state.type === 'weighted') {
    draft.weighting = {
      source: 'voter',                                   // le poids vient du registre
      defaultWeight: Number($('#defaultWeight').value),  // si l'électeur n'a pas de poids propre
      tally: 'sum-of-voter-weights'
    };
  }
  return draft;
}

export const toFullJson = d => JSON.stringify(d, null, 2);

/* Affichage : les photos (dataURL très longues) sont résumées */
export const toDisplayJson = d => JSON.stringify(d, (k, v) =>
  k === 'photo' && typeof v === 'string'
    ? `[image · ${Math.max(1, Math.round(v.length * 0.75 / 1024))} Ko]` : v, 2);

export const saveDraft = d => store.set(CONFIG.STORAGE_KEY, JSON.stringify(d));
export const clearDraft = () => store.remove(CONFIG.STORAGE_KEY);

/* Remplit formulaire + état depuis le brouillon ; false s'il n'y en a pas */
export function restoreDraft() {
  try {
    const d = JSON.parse(store.get(CONFIG.STORAGE_KEY) || 'null');
    if (!d || !Array.isArray(d.choices)) return false;

    $('#title').value = d.title || '';
    $('#desc').value = d.description || '';
    const radio = $(`input[name="type"][value="${d.type}"]`);
    if (radio) { radio.checked = true; state.type = d.type; }
    if (d.maxChoices) $('#maxChoices').value = d.maxChoices;
    if (d.weighting?.defaultWeight) $('#defaultWeight').value = d.weighting.defaultWeight;

    if (d.endAt) {
      const end = new Date(d.endAt), p = n => String(n).padStart(2, '0');
      $('#endDate').value = `${end.getFullYear()}-${p(end.getMonth() + 1)}-${p(end.getDate())}`;
      $('#endTime').value = `${p(end.getHours())}:${p(end.getMinutes())}`;
    }

    state.choices = d.choices.map(c => newChoice(c.label || '', c.photo || null));
    while (state.choices.length < CONFIG.MIN_CHOICES) state.choices.push(newChoice());
    return true;
  } catch { return false; }
}