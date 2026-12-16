# P2P-VoteEngine — Module M6

Le module M6 assure le dépouillement, le calcul des résultats, la cohérence par empreinte, les graphiques, l'audit et les exports du procès-verbal.

## Démarrage
```bash
npm install
npm run dev
```
Ouvrir l'adresse locale affichée par Vite, puis `demo-results.html`.

## Démonstration
1. Cliquer sur « Charger fake-ledger.json ».
2. Cliquer sur « Lancer le dépouillement ».
3. Examiner les indicateurs, les graphiques et les deux bulletins en échec.
4. Cliquer sur « Vérifier la chaîne » : le jeu contient volontairement une altération.
5. Exporter le procès-verbal JSON ou HTML. Le HTML permet l'impression et l'enregistrement en PDF.

## Tests
```bash
npm test
```

## Fichiers
- `src/js/results/` : classes POO du module M6.
- `src/css/results/results.css` : styles avec variables du thème, classes réutilisables et responsive.
- `demo-results.html` : écran de démonstration.
- `results.html` : redirection vers l'écran de résultats.
- `public/data/fake-ledger.json` : fixture de 60 blocs fictifs.
- `docs/plan-de-test.md` et `docs/tests/m6.md` : plans de test.

## Compatibilité et limites
JavaScript natif ES modules, Web Crypto API, SVG natif. Aucun framework JS ni bibliothèque de graphiques. Le PDF est généré via l'impression du navigateur. La démo utilise une fixture locale ; le raccordement à la session P2P réelle dépend de l'authentification des messages de clôture/révélation et de la synchronisation finale du Ledger.
