/* ==========================================================
   registre_i18n.js : textes FR / EN de la page Registre des électeurs

   Ajoute I18N.fr.registre et I18N.en.registre à l'objet existant (utils/I8n.js).
   Doit être chargé AVANT theme_lang.js : theme_lang.js lit les clés
   « <nom de la page>.<clé> », donc ici « registre.* » (fichier registre.html).
   ========================================================== */
import { I18N } from "../../../utils/I8n";

export const REGISTRE_I18N = {
  fr: {
    a11y: { skip: 'Aller au contenu' },
    nav: { aria: "Fil d'Ariane", home: 'Accueil', organizer: 'Espace organisateur', registry: 'Registre des électeurs' },
    title: 'Registre des électeurs',
    lead: 'Chargez la liste des jetons autorisés à voter : un jeton par électeur.',
    step: { aria: 'Progression', 1: 'Scrutin', 2: 'Registre', 3: 'Lancement', compact: 'Étape 2 sur 3 · Registre' },
    type: { single: 'Unique', multiple: 'Multiple', weighted: 'Pondéré' },
    ballot: { label: 'Scrutin', choices: '{n} choix' },
    noBallot: { title: 'Aucun scrutin défini', text: "Créez d'abord le scrutin : le registre en dépend.", link: 'Créer le scrutin' },
    weighted: {
      title: 'Scrutin pondéré',
      text: "Chaque électeur a un poids (voix, parts…). Indiquez-le après le jeton : jeton;poids. Sans poids, la valeur par défaut du scrutin ({w}) s'applique."
    },
    import: { title: 'Importer un fichier' },
    drop: {
      title: 'Glissez-déposez votre fichier ici',
      format: 'Fichier .txt ou .csv · un jeton par ligne · 1 Mo maximum',
      formatWeighted: 'Fichier .txt ou .csv · une ligne « jeton;poids » · 1 Mo maximum'
    },
    manual: {
      or: 'ou',
      label: 'Saisie manuelle (un jeton par ligne)',
      labelWeighted: 'Saisie manuelle (une ligne « jeton;poids »)',
      placeholder: 'K7M2QX\nR4T9WB\nZ3N8VC',
      placeholderWeighted: 'K7M2QX;3\nR4T9WB;1\nZ3N8VC;2',
      hint: 'De 3 à 64 caractères, sans espace, virgule ni point-virgule. Ctrl+Entrée pour ajouter.',
      hintWeighted: 'Poids entier ≥ 1. Sans poids : {w}. Ctrl+Entrée pour ajouter.'
    },
    actions: { import: 'Importer', add: 'Ajouter', clear: 'Vider la liste', back: 'Retour', next: 'Suivant', loading: 'Enregistrement…' },
    list: { title: 'Électeurs autorisés' },
    count: { one: 'électeur autorisé', many: 'électeurs autorisés', weight: '{w} voix au total' },
    table: {
      n: 'N°', token: 'Jeton', weight: 'Poids', action: 'Action',
      delete: 'Supprimer le jeton n° {n}', weightOf: 'Poids du jeton n° {n}',
      empty: 'Aucun électeur autorisé', emptyHint: 'Importez un fichier ou saisissez des jetons ci-dessus.'
    },
    vault: {
      saving: 'Chiffrement et enregistrement…',
      saved: 'Liste chiffrée (RSA-OAEP) et enregistrée localement',
      error: 'Enregistrement impossible : stockage local indisponible ou plein.'
    },
    status: {
      noBallot: 'Créez d’abord le scrutin pour continuer.',
      empty: 'Ajoutez au moins un électeur pour continuer.',
      badWeights: 'Corrigez les poids invalides (entier ≥ 1).',
      ready: 'Registre prêt'
    },
    alert: {
      close: 'Fermer',
      fileInvalid: 'Fichier invalide',
      noValid: 'Aucun jeton valide',
      dup: { one: '{n} doublon détecté', many: '{n} doublons détectés', text: 'Ignorés : chaque jeton ne compte qu’une fois.', more: '… et {k} autre(s)' },
      ignored: { one: '{n} ligne ignorée', many: '{n} lignes ignorées', TOKEN: 'Ligne {line} : jeton invalide', WEIGHT: 'Ligne {line} : poids invalide (entier ≥ 1)' },
      overflow: { title: 'Limite atteinte', text: 'Le registre est limité à {max} électeurs : {n} jeton(s) non ajouté(s).' },
      locked: { title: 'Liste précédente illisible', text: "Elle était chiffrée avec la clé d'une session expirée. Importez-la de nouveau." }
    },
    file: {
      TYPE: 'Format non pris en charge : importez un fichier .txt ou .csv.',
      EMPTY: 'Le fichier est vide.',
      TOO_BIG: 'Le fichier dépasse 1 Mo.',
      UNREADABLE: "Le fichier n'est pas un texte lisible (UTF-8).",
      NO_VALID: 'Un jeton par ligne, de 3 à 64 caractères, sans espace, virgule ni point-virgule.',
      NO_VALID_W: 'Utilisez « jeton;poids » (poids entier ≥ 1, facultatif).'
    },
    toast: {
      added: { one: '{n} électeur ajouté.', many: '{n} électeurs ajoutés.' },
      cleared: 'Liste vidée.',
      saveError: "Le registre n'a pas pu être enregistré.",
      multi: 'Un seul fichier à la fois : « {name} » a été lu.'
    },
    dlg: { title: 'Vider la liste ?', text: 'Les {n} électeurs du registre seront supprimés.', stay: 'Annuler', confirm: 'Vider' },
    net: { online: 'Réseau prêt · 0 pair', offline: 'Hors ligne' }
  },

  en: {
    a11y: { skip: 'Skip to content' },
    nav: { aria: 'Breadcrumb', home: 'Home', organizer: 'Organizer area', registry: 'Voter register' },
    title: 'Voter register',
    lead: 'Load the list of tokens allowed to vote: one token per voter.',
    step: { aria: 'Progress', 1: 'Ballot', 2: 'Register', 3: 'Launch', compact: 'Step 2 of 3 · Register' },
    type: { single: 'Single', multiple: 'Multiple', weighted: 'Weighted' },
    ballot: { label: 'Ballot', choices: '{n} choices' },
    noBallot: { title: 'No ballot defined', text: 'Create the ballot first: the register depends on it.', link: 'Create the ballot' },
    weighted: {
      title: 'Weighted ballot',
      text: "Each voter has a weight (votes, shares…). Add it after the token: token;weight. Without a weight, the ballot's default ({w}) applies."
    },
    import: { title: 'Import a file' },
    drop: {
      title: 'Drag and drop your file here',
      format: '.txt or .csv file · one token per line · 1 MB maximum',
      formatWeighted: '.txt or .csv file · one "token;weight" line each · 1 MB maximum'
    },
    manual: {
      or: 'or',
      label: 'Manual entry (one token per line)',
      labelWeighted: 'Manual entry (one "token;weight" line each)',
      placeholder: 'K7M2QX\nR4T9WB\nZ3N8VC',
      placeholderWeighted: 'K7M2QX;3\nR4T9WB;1\nZ3N8VC;2',
      hint: '3 to 64 characters, no space, comma or semicolon. Ctrl+Enter to add.',
      hintWeighted: 'Whole weight ≥ 1. Without a weight: {w}. Ctrl+Enter to add.'
    },
    actions: { import: 'Import', add: 'Add', clear: 'Clear list', back: 'Back', next: 'Next', loading: 'Saving…' },
    list: { title: 'Authorized voters' },
    count: { one: 'authorized voter', many: 'authorized voters', weight: '{w} votes in total' },
    table: {
      n: 'No.', token: 'Token', weight: 'Weight', action: 'Action',
      delete: 'Delete token no. {n}', weightOf: 'Weight of token no. {n}',
      empty: 'No authorized voters', emptyHint: 'Import a file or type tokens above.'
    },
    vault: {
      saving: 'Encrypting and saving…',
      saved: 'List encrypted (RSA-OAEP) and saved locally',
      error: 'Could not save: local storage unavailable or full.'
    },
    status: {
      noBallot: 'Create the ballot first to continue.',
      empty: 'Add at least one voter to continue.',
      badWeights: 'Fix the invalid weights (whole number ≥ 1).',
      ready: 'Register ready'
    },
    alert: {
      close: 'Close',
      fileInvalid: 'Invalid file',
      noValid: 'No valid token',
      dup: { one: '{n} duplicate found', many: '{n} duplicates found', text: 'Ignored: each token counts only once.', more: '… and {k} more' },
      ignored: { one: '{n} line ignored', many: '{n} lines ignored', TOKEN: 'Line {line}: invalid token', WEIGHT: 'Line {line}: invalid weight (whole number ≥ 1)' },
      overflow: { title: 'Limit reached', text: 'The register is limited to {max} voters: {n} token(s) not added.' },
      locked: { title: 'Previous list unreadable', text: 'It was encrypted with the key of an expired session. Import it again.' }
    },
    file: {
      TYPE: 'Unsupported format: import a .txt or .csv file.',
      EMPTY: 'The file is empty.',
      TOO_BIG: 'The file is larger than 1 MB.',
      UNREADABLE: 'The file is not readable text (UTF-8).',
      NO_VALID: 'One token per line, 3 to 64 characters, no space, comma or semicolon.',
      NO_VALID_W: 'Use "token;weight" (whole weight ≥ 1, optional).'
    },
    toast: {
      added: { one: '{n} voter added.', many: '{n} voters added.' },
      cleared: 'List cleared.',
      saveError: 'The register could not be saved.',
      multi: 'One file at a time: "{name}" was read.'
    },
    dlg: { title: 'Clear the list?', text: 'The {n} voters of the register will be removed.', stay: 'Cancel', confirm: 'Clear' },
    net: { online: 'Network ready · 0 peers', offline: 'Offline' }
  }
};

for (const lang of Object.keys(REGISTRE_I18N)) {
  if (I18N[lang]) I18N[lang].registre = REGISTRE_I18N[lang];
}
