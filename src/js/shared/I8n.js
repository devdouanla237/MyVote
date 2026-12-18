export const I18N = {
    fr: {
        // =========================================
        // REJOINDRE UNE SESSION
        // =========================================
        vote: {
            page:
            {
                title: 'Voter – P2P-VoteEngine'

            },
            header: {
                logoAria: 'P2P-VoteEngine, accueil', languageAria: 'Langue',
                themeAria: 'Thème',
                changeTheme: 'Changer de thème'
            },
            status:
            {
                loading: 'Préparation du scrutin…'

            },
            actions:
            {
                vote: 'Voter', back: "← Retour à l'accueil"

            },
            vote: {

                privacy: 'Votre bulletin est chiffré dans votre navigateur avant tout envoi.'
            },
            receipt: {
                title: 'Vote enregistré',
                text: 'Conservez ce reçu : il permet de retrouver votre bulletin dans le registre, sans révéler votre choix.',
                copy: 'Copier',
                download: 'Télécharger'
            }
        },













        'join-session': {
            page: {
                title: 'Rejoindre une session – P2P-VoteEngine'
            },

            header: {
                logoAria: 'P2P-VoteEngine, accueil',
                languageAria: 'Langue',
                french: 'Français',
                english: 'Anglais',
                themeAria: 'Thème',
                lightTheme: 'Thème clair',
                darkTheme: 'Thème sombre',
                changeTheme: 'Changer de thème'
            },

            step: {
                aria: 'Progression',
                1: 'Connexion',
                2: 'Maillage avec les pairs',
                3: 'Synchronisation du registre',
                compact: 'Étape 1 sur 3 · Connexion'
            },

            title: 'Rejoindre une session',
            intro: "Saisissez le Session ID communiqué par l'organisateur et votre jeton d'accès.",

            session: {
                label: 'Session ID',
                placeholder: 'EX. K7M2Q9XA',
                hint: '8 caractères exactement, majuscules automatiques'
            },

            token: {
                label: "Jeton d'accès",
                placeholder: 'Collez votre jeton',
                hint: "Fourni par l'organisateur, à usage unique",
                show: 'Afficher'
            },

            actions: {
                join: 'Rejoindre',
                retry: 'Réessayer',
                back: "← Retour à l'accueil"
            }
        },

        // =========================================
        // PAGE D'ACCUEIL
        // =========================================
        index: {
            badge: 'Sans serveur central · Chiffrement RSA-OAEP',

            title: 'Votez en toute confiance, directement entre navigateurs.',

            text: 'Plateforme de vote électronique en temps réel : bulletins chiffrés, un jeton = un seul vote, résultats vérifiables par tous. Aucune base de données centrale.',

            orgTag: '1 · Gestion du scrutin',
            orgTitle: 'Je suis organisateur',
            orgText: 'Créez un scrutin, chargez les jetons autorisés, générez les clés RSA et pilotez le vote en direct.',

            orgList: [
                'Créer le scrutin et ses choix',
                'Charger le registre des jetons',
                'Générer les clés et lancer la session'
            ],

            orgBtn: 'Gérer un scrutin',

            voterTag: '2 · Espace électeur',
            voterTitle: 'Je suis électeur',
            voterText: 'Rejoignez une session avec son Session ID et votre jeton, votez en toute confidentialité et conservez votre reçu.',

            voterList: [
                'Saisir le Session ID et votre jeton',
                'Voter : bulletin chiffré dans votre navigateur',
                'Recevoir une empreinte de vérification'
            ],

            voterBtn: 'Rejoindre une session',

            g: [
                ['Anonymat', 'Bulletin chiffré en RSA-OAEP avant tout envoi.'],
                ['Vote unique', 'Un jeton autorisé = un seul vote.'],
                ['Transparence', 'Registre partagé, résultats vérifiables.']
            ],

            footer: 'ISI3195 · Technologies Web et Programmation 1 · Saint Jean Ingénieur',

            net: {
                online: 'Réseau prêt · 0 pair',
                offline: 'Hors ligne'
            }
        },

        // =========================================
        // ESPACE ADMINISTRATEUR
        // =========================================
        admin: {
            // Accessibilité
            a11y: {
                skip: 'Aller au contenu'
            },

            // Thème
            theme: {
                aria: 'Thème',
                light: 'Clair',
                dark: 'Sombre'
            },

            // Réseau
            net: {
                online: 'Connecté · {n} pair',
                onlineMany: 'Connecté · {n} pairs',
                degraded: 'Réseau dégradé',
                offline: 'Déconnecté'
            },

            // Navigation
            nav: {
                aria: 'Fil d’Ariane',
                home: 'Accueil',
                organizer: 'Espace organisateur'
            },

            // En-tête
            title: 'Création du scrutin',
            lead: 'Définissez le scrutin, puis chargez le registre des électeurs autorisés.',

            // Placeholders
            ph: {
                desc: 'Décrivez votre scrutin...',
                title: 'Ex. Élection du délégué de classe'
            },

            // Progression
            step: {
                aria: 'Progression',
                1: 'Scrutin',
                2: 'Registre',
                3: 'Lancement',
                compact: 'Étape 1 sur 3 · Scrutin'
            },

            // Champs
            field: {
                title: 'Titre du scrutin',
                desc: 'Description',
                type: 'Type de scrutin',
                max: 'Nombre maximum de choix',
                date: 'Date de fin',
                time: 'Heure',
                weight: "Poids par défaut d'un électeur"
            },

            optional: '(facultatif)',

            // Types de scrutin
            type: {
                single: 'Unique',
                singleSub: '1 choix',
                multiple: 'Multiple',
                multipleSub: 'Plusieurs',
                weighted: 'Pondéré',
                weightedSub: 'Points'
            },

            // Indications
            hint: {
                single: 'Un seul choix par électeur.',
                multiple: 'Chaque électeur peut cocher plusieurs choix, dans la limite fixée.',
                weighted: 'Chaque choix a un poids ; l’électeur répartit ses points.',
                max: 'Entre 1 et {n}.',
                weightDefault: 'Appliqué aux électeurs dont le registre (étape suivante) ne précise pas de poids.',
                weightedInfo: 'Chaque électeur a un poids (voix, parts…) défini dans le registre : son vote compte autant de fois.'
            },

            unit: {
                weight: 'voix'
            },

            // Choix du scrutin
            choices: {
                label: 'Choix du scrutin',
                count: '{n} choix · min. {min}',
                countWeighted: '{n} choix · total {p} pts',
                add: 'Ajouter un choix',
                dragHint: 'Glissez la poignée pour réordonner les choix.'
            },

            // Choix individuels
            choice: {
                placeholder: 'Choix {n}',
                weight: 'Poids du choix {n}',
                unit: 'pts',
                delete: 'Supprimer le choix {n}',
                move: 'Déplacer le choix {n} (glisser, ou flèches haut et bas)'
            },

            // Actions
            actions: {
                cancel: 'Annuler',
                next: 'Suivant',
                loading: 'Vérification…'
            },

            // Statuts
            status: {
                valid: 'Formulaire valide',
                incomplete: 'Complétez les champs obligatoires (*) pour continuer.',
                saving: 'Enregistrement du scrutin…'
            },

            // Erreurs
            err: {
                title: 'Le titre est obligatoire.',
                dateRequired: 'La date de fin est obligatoire.',
                datePast: 'La date de fin doit être dans le futur.',
                timeRequired: 'L’heure est obligatoire.',
                minChoices: 'Ajoutez au moins {min} choix pour continuer.',
                emptyChoice: 'Remplissez ou supprimez les choix vides.',
                dupChoice: 'Les choix doivent être différents.',
                weight: 'Le poids doit être un entier supérieur ou égal à 1.',
                weightDefault: 'Le poids doit être un nombre entier supérieur ou égal à 1.',
                max: 'Saisissez un nombre entier entre 1 et {n}.'
            },

            // Notifications
            toast: {
                saved: 'Scrutin enregistré. Étape suivante : le registre des électeurs.',
                saveError: 'Impossible d’enregistrer le brouillon sur cet appareil.',
                offline: 'Problème de connexion : vérifiez votre Internet puis réessayez.',
                photoInvalid: "Le fichier choisi n'est pas une image valide.",
                photoTooLarge: 'Image trop lourde (200 Ko maximum).'
            },

            // Résultats
            result: {
                title: 'Résultat · JSON du scrutin',
                copy: 'Copier',
                download: 'Télécharger',
                copied: 'JSON copié dans le presse-papiers.',
                copyError: 'Copie impossible : sélectionnez le texte à la main.'
            },

            // Dialogue de confirmation
            dlg: {
                title: 'Abandonner la création ?',
                text: 'Les informations saisies seront perdues.',
                stay: 'Continuer la saisie',
                leave: 'Quitter'
            }
        },

        // =========================================
        // CRÉATION DU SCRUTIN
        // =========================================
        'create-scrutin': {
            actions: { loading: 'Vérification…' },          // EN : 'Checking…'
            status: { saving: 'Enregistrement du scrutin…' },       // EN : 'Saving the ballot…'
            choice: {
                placeholder: 'Choix {n}', move: 'Déplacer le choix {n} (glisser, ou flèches haut et bas)',
                delete: 'Supprimer le choix {n}'
            },
            toast: {
                saved: 'Scrutin enregistré. Étape suivante : le registre des électeurs.',
                saveError: 'Impossible d’enregistrer le brouillon sur cet appareil.',
                offline: 'Problème de connexion : vérifiez votre Internet puis réessayez.',
                photoInvalid: "Le fichier choisi n'est pas une image valide.",
                photoTooLarge: 'Image trop lourde (200 Ko maximum).'
            },
            errors: { choicesDup: 'Les choix doivent être différents.' },
            page: {
                title: 'Création du scrutin · P2P-VoteEngine',
                legend: 'Création du scrutin'
            },

            header: {
                logoAria: 'P2P-VoteEngine, accueil',
                languageAria: 'Langue',
                french: 'Français',
                english: 'Anglais',
                themeAria: 'Thème',
                lightTheme: 'Thème clair',
                darkTheme: 'Thème sombre',
                changeTheme: 'Changer de thème'
            },

            step: {
                aria: 'Progression',
                1: 'Scrutin',
                2: 'Registre',
                3: 'Lancement',
                compact: 'Étape 1 sur 3 · Scrutin'
            },

            field: {
                title: 'Titre du scrutin',
                desc: 'Description',
                type: 'Type de scrutin',
                max: 'Nombre maximum de choix',
                date: 'Date de fin',
                time: 'Heure',
                weight: "Poids par défaut d'un électeur"
            },

            optional: '(facultatif)',

            ph: {
                title: 'Ex. Élection du délégué de classe',
                desc: 'Précisez l’objet du vote pour les électeurs',
                choice: 'Choix {n}'
            },

            type: {
                single: 'Unique',
                singleSub: '1 choix',
                multiple: 'Multiple',
                multipleSub: 'Plusieurs',
                weighted: 'Pondéré',
                weightedSub: 'Points',
                hintSingle: 'Un seul choix par électeur.',
                hintMultiple: 'Chaque électeur peut cocher plusieurs choix, dans la limite fixée.',
                hintWeighted: 'Chaque choix a un poids ; l’électeur répartit ses points.'
            },

            max: {
                hint: 'Entre 1 et {n}.'
            },

            weight: {
                label: "Poids par défaut d'un électeur",
                unit: 'voix',
                hint: 'Appliqué aux électeurs dont le registre (étape suivante) ne précise pas de poids.'
            },

            choices: {
                label: 'Choix du scrutin',
                count: '{n} choix · min. {min}',
                countWeighted: '{n} choix · total {p} pts',
                add: 'Ajouter un choix',
                delete: 'Supprimer ce choix',
                dragHint: 'Glissez la poignée pour réordonner les choix.'
            },

            status: {
                incomplete: 'Complétez les champs obligatoires (*) pour continuer.',
                valid: 'Formulaire valide'
            },

            actions: {
                cancel: 'Annuler',
                next: 'Suivant'
            },

            dlg: {
                title: 'Abandonner la création ?',
                text: 'Les informations saisies seront perdues.',
                stay: 'Continuer la saisie',
                leave: 'Quitter'
            },

            errors: {
                titleRequired: 'Le titre est obligatoire.',
                titleMax: 'Le titre est trop long.',
                dateRequired: 'La date de fin est obligatoire.',
                dateInvalid: 'La date de fin doit être dans le futur.',
                timeRequired: 'L’heure est obligatoire.',
                choicesMin: 'Ajoutez au moins {min} choix pour continuer.',
                choicesEmpty: 'Remplissez ou supprimez les choix vides.',
                maxRequired: 'Le nombre maximum de choix est obligatoire.',
                maxInvalid: 'Saisissez un nombre entier entre 1 et {n}.',
                weightRequired: 'Le poids est obligatoire.',
                weightInvalid: 'Le poids doit être un nombre entier supérieur ou égal à 1.'
            }
        },

        'salle-attente': {
            net: {
                online: 'Connecté · {n} pair', onlineMany: 'Connecté · {n} pairs',
                degraded: 'Réseau dégradé', offline: 'Hors ligne'
            }
        },
        'join-session': {
            token: { hide: 'Masquer' },
            actions: { joining: 'Connexion…' },
            errors: {
                sessionInvalid: 'Session ID invalide : il doit contenir exactement 8 caractères.',
                tokenRequired: 'Le jeton est obligatoire.'
            },
        },














        lancement: {
            page: { title: 'Lancement de la session · P2P-VoteEngine' },
            header: { logoAria: 'P2P-VoteEngine, accueil', languageAria: 'Langue', themeAria: 'Thème' },
            title: 'Lancement de la session',
            lead: 'Générez les clés, préparez le scrutin et ouvrez la session aux électeurs.',
            step: { aria: 'Progression', 1: 'Scrutin', 2: 'Registre', 3: 'Lancement', compact: 'Étape 3 sur 3 · Lancement' },
            recap: { title: 'Récapitulatif', ballot: 'Scrutin', type: 'Type', end: 'Fin du vote', choices: 'Choix', voters: 'Électeurs autorisés' },
            launch: { title: 'Préparation' },
            task: { keys: 'Générer les clés RSA', election: 'Préparer le scrutin', network: 'Ouvrir la session' },
            status: { ready: 'Prêt à démarrer. La clé privée reste sur cet appareil.' },
            actions: { back: 'Retour', launch: 'Démarrer la session' },
            live: {
                title: 'Session ouverte',
                intro: 'Communiquez le Session ID aux électeurs, avec leur jeton personnel. Gardez cette page ouverte : elle héberge la session.',
                copy: 'Copier',
                peers: 'Électeurs connectés',
                fingerprint: 'Empreinte du scrutin',
                fingerprintHint: "Les électeurs peuvent comparer cette empreinte pour vérifier qu'ils ont le bon scrutin.",
                backup: 'Sauvegarder la clé privée',
                sessions: 'Mes sessions'
            }
        },

    },




































































    // =============================================
    // ANGLAIS
    // =============================================
    en: {
        // =========================================
        // JOIN A SESSION
        // =========================================

        vote: {
            page: {
                title: 'Vote – P2P-VoteEngine'
            },
            header: {
                logoAria: 'P2P-VoteEngine, home',
                languageAria: 'Language',
                themeAria: 'Theme',
                changeTheme: 'Change theme'
            },
            status: {
                loading: 'Preparing the election…'
            },
            actions:
            {
                vote: 'Vote',
                back: '← Back to home'

            },
            vote: {
                privacy: 'Your ballot is encrypted in your browser before being sent.'
            },
            receipt:
            {
                title: 'Vote recorded',
                text: 'Keep this receipt: it lets you find your ballot in the ledger without revealing your choice.',
                copy: 'Copy',
                download: 'Download'
            }
        },
        page: {
            title: 'Join a session – P2P-VoteEngine'
        },

        header: {
            logoAria: 'P2P-VoteEngine, home',
            languageAria: 'Language',
            french: 'French',
            english: 'English',
            themeAria: 'Theme',
            lightTheme: 'Light theme',
            darkTheme: 'Dark theme',
            changeTheme: 'Change theme'
        },

        step: {
            aria: 'Progress',
            1: 'Connection',
            2: 'Peer networking',
            3: 'Ledger synchronization',
            compact: 'Step 1 of 3 · Connection'
        },

        title: 'Join a session',
        intro: 'Enter the Session ID provided by the organizer and your access token.',

        session: {
            label: 'Session ID',
            placeholder: 'E.G. K7M2Q9XA',
            hint: 'Exactly 8 characters, automatically converted to uppercase'
        },

        token: {
            label: 'Access token',
            placeholder: 'Paste your token',
            hint: 'Provided by the organizer, for one-time use',
            show: 'Show'
        },

        actions: {
            join: 'Join',
            retry: 'Retry',
            back: '← Back to home'
        }
        ,

        // =========================================
        // HOME PAGE
        // =========================================
        index: {
            badge: 'No central server · RSA-OAEP encryption',

            title: 'Vote with confidence, directly between browsers.',

            text: 'Real-time electronic voting platform: encrypted ballots, one token = one vote, results verifiable by everyone. No central database.',

            orgTag: '1 · Election management',
            orgTitle: "I'm an organizer",
            orgText: 'Create an election, load the authorized tokens, generate RSA keys and run the vote live.',

            orgList: [
                'Create the election and its choices',
                'Load the token register',
                'Generate keys and start the session'
            ],

            orgBtn: 'Create an election',

            voterTag: '2 · Voter area',
            voterTitle: "I'm a voter",
            voterText: 'Join a session with its Session ID and your token, vote confidentially and keep your receipt.',

            voterList: [
                'Enter the Session ID and your token',
                'Vote: ballot encrypted in your browser',
                'Get a verification fingerprint'
            ],

            voterBtn: 'Join a session',

            g: [
                ['Anonymity', 'Ballot encrypted with RSA-OAEP before sending.'],
                ['One vote', 'One authorized token = one vote.'],
                ['Transparency', 'Shared ledger, verifiable results.']
            ],

            footer: 'ISI3195 · Web Technologies and Programming 1 · Saint Jean Ingénieur',

            net: {
                online: 'Network ready · 0 peers',
                offline: 'Offline'
            }
        },

        // =========================================
        // ADMIN AREA
        // =========================================
        admin: {
            // Accessibility
            a11y: {
                skip: 'Skip to content'
            },

            // Theme
            theme: {
                aria: 'Theme',
                light: 'Light',
                dark: 'Dark'
            },

            // Network
            net: {
                online: 'Connected · {n} peer',
                onlineMany: 'Connected · {n} peers',
                degraded: 'Degraded network',
                offline: 'Disconnected'
            },

            // Navigation
            nav: {
                aria: 'Breadcrumb',
                home: 'Home',
                organizer: 'Organizer area'
            },

            // Header
            title: 'Create the ballot',
            lead: 'Define the ballot, then load the register of authorized voters.',

            // Placeholders
            ph: {
                desc: 'Describe your election...',
                title: 'e.g. Class representative election'
            },

            // Progress
            step: {
                aria: 'Progress',
                1: 'Ballot',
                2: 'Register',
                3: 'Launch',
                compact: 'Step 1 of 3 · Ballot'
            },

            // Fields
            field: {
                title: 'Ballot title',
                desc: 'Description',
                type: 'Ballot type',
                max: 'Maximum number of choices',
                date: 'End date',
                time: 'Time',
                weight: "Voter's default weight"
            },

            optional: '(optional)',

            // Ballot types
            type: {
                single: 'Single',
                singleSub: '1 choice',
                multiple: 'Multiple',
                multipleSub: 'Several',
                weighted: 'Weighted',
                weightedSub: 'Points'
            },

            // Hints
            hint: {
                single: 'One choice per voter.',
                multiple: 'Each voter can tick several choices, up to the set limit.',
                weighted: 'Each choice has a weight; voters spread their points.',
                max: 'Between 1 and {n}.',
                weightDefault: 'Applied to voters whose register entry (next step) has no weight.',
                weightedInfo: 'Each voter has a weight (votes, shares…) set in the register: their vote counts that many times.'
            },

            unit: {
                weight: 'votes'
            },

            // Ballot choices
            choices: {
                label: 'Ballot choices',
                count: '{n} choices · min. {min}',
                countWeighted: '{n} choices · total {p} pts',
                add: 'Add a choice',
                dragHint: 'Drag the handle to reorder the choices.'
            },

            // Individual choices
            choice: {
                placeholder: 'Choice {n}',
                weight: 'Weight of choice {n}',
                unit: 'pts',
                delete: 'Delete choice {n}',
                move: 'Move choice {n} (drag, or up and down arrows)'
            },

            // Actions
            actions: {
                cancel: 'Cancel',
                next: 'Next',
                loading: 'Checking…'
            },

            // Status
            status: {
                valid: 'Form is valid',
                incomplete: 'Fill in the required fields (*) to continue.',
                saving: 'Saving the ballot…'
            },

            // Errors
            err: {
                title: 'The title is required.',
                dateRequired: 'The end date is required.',
                datePast: 'The end date must be in the future.',
                timeRequired: 'The time is required.',
                minChoices: 'Add at least {min} choices to continue.',
                emptyChoice: 'Fill in or remove the empty choices.',
                dupChoice: 'Choices must be different.',
                weight: 'The weight must be a whole number of 1 or more.',
                weightDefault: 'The weight must be a whole number of 1 or more.',
                max: 'Enter a whole number between 1 and {n}.'
            },

            // Notifications
            toast: {
                saved: 'Ballot saved. Next step: the voter register.',
                saveError: 'The draft could not be saved on this device.',
                offline: 'Connection problem: check your Internet and try again.',
                photoInvalid: 'The selected file is not a valid image.',
                photoTooLarge: 'Image too large (200 KB maximum).'
            },

            // Results
            result: {
                title: 'Result · ballot JSON',
                copy: 'Copy',
                download: 'Download',
                copied: 'JSON copied to the clipboard.',
                copyError: 'Copy failed: select the text manually.'
            },

            // Confirmation dialog
            dlg: {
                title: 'Discard this ballot?',
                text: 'The information entered will be lost.',
                stay: 'Keep editing',
                leave: 'Leave'
            }
        },

        // =========================================
        // CREATE BALLOT
        // =========================================
        'create-scrutin': {
            page: {
                title: 'Create a ballot · P2P-VoteEngine',
                legend: 'Create a ballot'
            },

            header: {
                logoAria: 'P2P-VoteEngine, home',
                languageAria: 'Language',
                french: 'French',
                english: 'English',
                themeAria: 'Theme',
                lightTheme: 'Light theme',
                darkTheme: 'Dark theme',
                changeTheme: 'Change theme'
            },

            step: {
                aria: 'Progress',
                1: 'Ballot',
                2: 'Register',
                3: 'Launch',
                compact: 'Step 1 of 3 · Ballot'
            },

            field: {
                title: 'Ballot title',
                desc: 'Description',
                type: 'Ballot type',
                max: 'Maximum number of choices',
                date: 'End date',
                time: 'Time',
                weight: "Voter's default weight"
            },

            optional: '(optional)',

            ph: {
                title: 'e.g. Class representative election',
                desc: 'Explain what the vote is about',
                choice: 'Choice {n}'
            },

            type: {
                single: 'Single',
                singleSub: '1 choice',
                multiple: 'Multiple',
                multipleSub: 'Several',
                weighted: 'Weighted',
                weightedSub: 'Points',
                hintSingle: 'One choice per voter.',
                hintMultiple: 'Each voter can select several choices, up to the defined limit.',
                hintWeighted: 'Each choice has a weight; voters distribute their points.'
            },

            max: {
                hint: 'Between 1 and {n}.'
            },

            weight: {
                label: "Voter's default weight",
                unit: 'votes',
                hint: 'Applied to voters whose register entry (next step) does not specify a weight.'
            },

            choices: {
                label: 'Ballot choices',
                count: '{n} choices · min. {min}',
                countWeighted: '{n} choices · total {p} pts',
                add: 'Add a choice',
                delete: 'Delete this choice',
                dragHint: 'Drag the handle to reorder the choices.'
            },

            status: {
                incomplete: 'Fill in the required fields (*) to continue.',
                valid: 'Form is valid'
            },

            actions: {
                cancel: 'Cancel',
                next: 'Next'
            },

            dlg: {
                title: 'Discard this ballot?',
                text: 'The information entered will be lost.',
                stay: 'Keep editing',
                leave: 'Leave'
            },

            errors: {
                titleRequired: 'The title is required.',
                titleMax: 'The title is too long.',
                dateRequired: 'The end date is required.',
                dateInvalid: 'The end date must be in the future.',
                timeRequired: 'The time is required.',
                choicesMin: 'Add at least {min} choices to continue.',
                choicesEmpty: 'Fill in or remove the empty choices.',
                maxRequired: 'The maximum number of choices is required.',
                maxInvalid: 'Enter a whole number between 1 and {n}.',
                weightRequired: 'The weight is required.',
                weightInvalid: 'The weight must be a whole number of 1 or more.'
            }
        },



        lancement: {
            page: { title: 'Launch the session · P2P-VoteEngine' },
            header: { logoAria: 'P2P-VoteEngine, home', languageAria: 'Language', themeAria: 'Theme' },
            title: 'Launch the session',
            lead: 'Generate the keys, prepare the ballot and open the session to voters.',
            step: { aria: 'Progress', 1: 'Ballot', 2: 'Register', 3: 'Launch', compact: 'Step 3 of 3 · Launch' },
            recap: { title: 'Summary', ballot: 'Ballot', type: 'Type', end: 'Voting ends', choices: 'Choices', voters: 'Authorized voters' },
            launch: { title: 'Preparation' },
            task: { keys: 'Generate the RSA keys', election: 'Prepare the ballot', network: 'Open the session' },
            status: { ready: 'Ready to start. The private key stays on this device.' },
            actions: { back: 'Back', launch: 'Start the session' },
            live: {
                title: 'Session open',
                intro: 'Give voters the Session ID together with their personal token. Keep this page open: it hosts the session.',
                copy: 'Copy',
                peers: 'Connected voters',
                fingerprint: 'Ballot fingerprint',
                fingerprintHint: 'Voters can compare this fingerprint to check they received the right ballot.',
                backup: 'Back up the private key',
                sessions: 'My sessions'
            }
        },
    }
}