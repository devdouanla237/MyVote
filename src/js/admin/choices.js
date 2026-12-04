/* ==========================================================
   choices.js : liste des choix (ajout, suppression, ordre, photo)
   Un choix = { label, photo? }. Le poids d'un vote pondéré appartient
   à l'ÉLECTEUR (registre), jamais au choix.
   ========================================================== */
import { CONFIG, $, $$ } from "./config.js";
import { t } from "./translate.js";
import { state, newChoice, choiceById } from "./state.js";
import { toast } from "./ui.js";

const list = $('#choicesList');

const ROW = `
  <button type="button" class="grip"><svg class="icon"><use href="#i-grip"/></svg></button>
  <span class="badge" aria-hidden="true"></span>
  <div class="control grow"><input type="text" class="choice-input" maxlength="80" autocomplete="off"></div>
  <div class="control control--photo">
    <label class="photo-label">
      <svg class="icon"><use href="#i-image"/></svg>
      <input type="file" class="photo-input" accept="image/*" hidden>
    </label>
  </div>
  <button type="button" class="icon-btn delete"><svg class="icon"><use href="#i-trash"/></svg></button>`;

const applyPhoto = (row, photo) => {
  const label = $('.photo-label', row);
  label.classList.toggle('has-photo', Boolean(photo));
  label.style.backgroundImage = photo ? `url("${photo}")` : '';
};

function buildRow(c) {
  const li = document.createElement('li');
  li.className = 'choice-row';
  li.dataset.id = c.id;
  li.innerHTML = ROW;
  $('.choice-input', li).value = c.label;
  applyPhoto(li, c.photo);
  return li;
}

/* Numéros, libellés accessibles, bouton supprimer (min. 2 choix) */
export function updateRowLabels() {
  const rows = $$('.choice-row', list);
  rows.forEach((row, i) => {
    const n = i + 1;
    $('.badge', row).textContent = n;
    $('.grip', row).setAttribute('aria-label', t('choice.move', { n }));
    const inp = $('.choice-input', row);
    inp.placeholder = inp.ariaLabel = t('choice.placeholder', { n });
    const del = $('.delete', row);
    del.setAttribute('aria-label', t('choice.delete', { n }));
    del.disabled = rows.length <= CONFIG.MIN_CHOICES;
  });
}

export function renderChoices() {
  list.replaceChildren(...state.choices.map(buildRow));
  updateRowLabels();
}

export function initChoices(onChange) {
  const sync = () => {                      // réordonne state.choices selon le DOM
    const ids = $$('.choice-row', list).map(r => Number(r.dataset.id));
    state.choices.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    updateRowLabels();
    onChange();
  };
  const rowChoice = el => {
    const row = el.closest('.choice-row');
    return [row, row && choiceById(row.dataset.id)];
  };

  $('#addChoice').addEventListener('click', () => {
    const c = newChoice();
    state.choices.push(c);
    const row = buildRow(c);
    list.append(row);
    updateRowLabels();
    $('.choice-input', row).focus();
    onChange();
  });

  list.addEventListener('input', e => {
    const [, c] = rowChoice(e.target);
    if (c && e.target.matches('.choice-input')) { c.label = e.target.value; onChange(); }
  });

  list.addEventListener('focusout', e => {
    if (e.target.matches('.choice-input')) { state.touched.add('choices'); onChange(); }
  });

  list.addEventListener('click', e => {
    const del = e.target.closest('.delete');
    if (!del || del.disabled) return;
    const [row] = rowChoice(del);
    state.choices = state.choices.filter(c => c.id !== Number(row.dataset.id));
    row.remove();
    state.touched.add('choices');
    updateRowLabels();
    onChange();
    $('.choice-input', list)?.focus();
  });

  /* Photo : lecture en dataURL, stockée dans state.choices */
  list.addEventListener('change', e => {
    if (!e.target.matches('.photo-input')) return;
    const [row, c] = rowChoice(e.target);
    const file = e.target.files[0];
    if (!c || !file) return;
    const fail = key => { toast(t(key), 'error'); e.target.value = ''; };
    if (!file.type.startsWith('image/')) return fail('toast.photoInvalid');
    if (file.size > CONFIG.MAX_PHOTO_BYTES) return fail('toast.photoTooLarge');
    const reader = new FileReader();
    reader.onload = () => { c.photo = reader.result; applyPhoto(row, c.photo); };
    reader.onerror = () => fail('toast.photoInvalid');
    reader.readAsDataURL(file);
  });

  /* Réordonner : clavier (flèches sur la poignée) */
  list.addEventListener('keydown', e => {
    const grip = e.target.closest('.grip');
    if (!grip || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const [row] = rowChoice(grip);
    if (e.key === 'ArrowUp' && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
    if (e.key === 'ArrowDown' && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
    sync();
    $('.grip', row).focus();
  });

  /* Réordonner : souris / doigt (Pointer Events) */
  let drag = null;
  list.addEventListener('pointerdown', e => {
    const grip = e.target.closest('.grip');
    if (!grip || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = grip.closest('.choice-row');
    drag.classList.add('is-dragging');
    grip.setPointerCapture(e.pointerId);
  });
  list.addEventListener('pointermove', e => {
    if (!drag) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.choice-row');
    if (!over || over === drag || over.parentElement !== list) return;
    const r = over.getBoundingClientRect();
    list.insertBefore(drag, e.clientY > r.top + r.height / 2 ? over.nextElementSibling : over);
  });
  const end = () => { if (drag) { drag.classList.remove('is-dragging'); drag = null; sync(); } };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);
}