# Architecture M6

- `TallyEngine` : déchiffre chaque bulletin individuellement et conserve les erreurs par index.
- `ResultsCalculator` : calcule les totaux, pourcentages, exprimés, abstentions et participation selon le type de scrutin.
- `BlockIntegrity` : vérifie le format, l'unicité des jetons et le chaînage SHA-256.
- `ResultConsensus` : calcule une empreinte déterministe des résultats, compare les empreintes distantes et peut diffuser `RESULT_HASH` via le routeur.
- `ChartRenderer` : dessine camembert et histogramme en SVG natif.
- `AuditManager` : prépare la vue d'audit du registre.
- `MinutesExporter` : produit un procès-verbal JSON et une page HTML imprimable (PDF via la boîte d'impression du navigateur).
- `ResultsPage` : contrôleur de l'écran de démonstration.

## Hypothèses de format
Les bulletins déchiffrés peuvent être une chaîne contenant un JSON `{choiceId, weight}` ou `{choices, weight}`, ou une ancienne chaîne représentant directement un identifiant de choix. Pour les scrutins pondérés, le poids peut provenir de `weight`, `voterWeight` ou du `defaultWeight` du scrutin.

## Sécurité et limites
La vérification d'une chaîne locale ne prouve pas qu'elle est la chaîne majoritaire du réseau. L'authenticité de `KEY_REVEAL` et de `CLOSE_ELECTION`, la complétude de la synchronisation et la résolution de forks doivent être assurées par M1/M3/M4. La clé privée révélée par l'organisateur constitue une limite de confiance connue du projet.
