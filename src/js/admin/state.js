/* ==========================================================
   state.js : état partagé du formulaire
   ========================================================== */

export const state = {
  type: 'single',      // 'single' | 'multiple' | 'weighted'
  choices: [],         // [{ id, label, photo }]
  touched: new Set(),  // champs dont l'erreur peut s'afficher
  errors: {},
  loading: false,
  nextId: 1
};

export const newChoice = (label = '', photo = null) => ({ id: state.nextId++, label, photo });
export const choiceById = id => state.choices.find(c => c.id === Number(id));
