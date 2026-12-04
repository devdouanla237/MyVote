/* ==========================================================
   translate.js : fonction t(clé, variables)
   Ordre : EXTRA[langue] → I18N[langue] → EXTRA.fr → I18N.fr → la clé.
   EXTRA prime sur I18N pour les textes du vote pondéré (nouvelle définition).
   ========================================================== */
import { I18N } from "../../utils/I8n.js"; // vérifiez le nom (I18n.js ?) et le chemin
import { CONFIG, store } from "./config.js";

const EXTRA = {
  fr: {
    'hint.weighted': "Chaque électeur a un poids (voix, parts…) défini dans le registre : son vote compte autant de fois.",
    'field.weight': "Poids par défaut d'un électeur",
    'hint.weightDefault': "Appliqué aux électeurs dont le registre (étape suivante) ne précise pas de poids.",
    'err.weightDefault': 'Le poids doit être un nombre entier supérieur ou égal à 1.',
    'unit.weight': 'voix',
    'toast.photoInvalid': "Le fichier choisi n'est pas une image valide.",
    'toast.photoTooLarge': 'Image trop lourde (200 Ko maximum).',
    'result.title': 'Résultat · JSON du scrutin',
    'result.copy': 'Copier',
    'result.download': 'Télécharger',
    'result.copied': 'JSON copié dans le presse-papiers.',
    'result.copyError': 'Copie impossible : sélectionnez le texte à la main.'
  },
  en: {
    'hint.weighted': 'Each voter has a weight (votes, shares…) set in the register: their vote counts that many times.',
    'field.weight': "Voter's default weight",
    'hint.weightDefault': "Applied to voters whose register entry (next step) has no weight.",
    'err.weightDefault': 'The weight must be a whole number of 1 or more.',
    'unit.weight': 'votes',
    'toast.photoInvalid': 'The selected file is not a valid image.',
    'toast.photoTooLarge': 'Image too large (200 KB maximum).',
    'result.title': 'Result · ballot JSON',
    'result.copy': 'Copy',
    'result.download': 'Download',
    'result.copied': 'JSON copied to the clipboard.',
    'result.copyError': 'Copy failed: select the text manually.'
  }
};

export const lang = (() => {
  const l = new URLSearchParams(location.search).get('lang') || store.get(CONFIG.LANG_KEY) || 'fr';
  return I18N[l] ? l : 'fr';
})();

export const t = (key, vars = {}) =>
  String(EXTRA[lang]?.[key] ?? I18N[lang]?.[key] ?? EXTRA.fr[key] ?? I18N.fr?.[key] ?? key)
    .replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '');