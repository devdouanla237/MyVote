# Plan de test global — P2P-VoteEngine

## Préparation
- Déployer l'application en HTTPS ou la servir sur localhost.
- Préparer six appareils/navigateurs, une session de test et un registre de test.
- Vérifier les versions du navigateur et l'accès PeerJS.
- Utiliser uniquement des données et jetons fictifs.

## Scénario à six appareils
| Étape | Action | Contrôle attendu |
|---|---|---|
| 1 | L'appareil 1 crée un scrutin et ouvre la session | Session créée, paramètres identiques |
| 2 | Les appareils 2 à 6 rejoignent | Liste des pairs et synchronisation du registre |
| 3 | Chaque électeur soumet un bulletin | Un bloc accepté par vote |
| 4 | Un appareil tente de voter une seconde fois | REJECT / doublon, aucun second bloc accepté |
| 5 | Un appareil se déconnecte puis revient | Reconnexion et synchronisation sans duplication |
| 6 | Un électeur rafraîchit la page | Session/rôle restaurés selon les règles de M1/M5 |
| 7 | L'organisateur clôture le scrutin | CLOSE_ELECTION appliqué partout |
| 8 | L'organisateur révèle la clé | KEY_REVEAL reçu après clôture ; dépouillement possible |
| 9 | Chaque nœud calcule le résultat | Empreintes RESULT_HASH identiques après synchronisation |
| 10 | Un bloc est modifié sur un nœud de test | Audit en échec et divergence détectée |

## Critères d'acceptation
- Aucun doublon de jeton dans le registre accepté.
- Les déconnexions n'effacent pas les blocs déjà validés.
- Une erreur de déchiffrement n'interrompt pas le traitement des autres bulletins.
- Le calcul respecte le type single, multiple ou weighted.
- La chaîne altérée est signalée avec l'index du premier bloc invalide.
- Les résultats ont la même empreinte sur les nœuds ayant le même registre et la même clé.
- Les exports JSON et HTML sont lisibles et cohérents.

## Compte rendu de session
Pour chaque répétition, consigner : date, appareils/navigateurs, commit Git, nombre d'électeurs, résultat attendu, résultat observé, anomalies, capture/preuve et lien d'issue GitHub.
