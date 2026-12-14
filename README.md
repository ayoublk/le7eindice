# Le Jeu de la Dinde

Le jeu cinéma de Noël du Septième Stream : quatre indices, un film et une seule proposition par joueur à chaque indice. Une ambiance de réveillon, des couleurs sapin, rouge et or, et une dinde en bonnet de Noël.

## Fonctionnement

Le maître du jeu crée un salon et partage son code ou son lien. Les joueurs rejoignent avec un pseudo, sans compte à créer. Les indices sont donnés sur le stream, au rythme du maître du jeu.

Les réponses restent visibles uniquement par leur auteur et le maître du jeu. Celui-ci valide manuellement les bonnes propositions : **4, 3, 2 ou 1 point**, selon l’indice d’envoi. Plusieurs joueurs peuvent gagner les mêmes points, quelle que soit leur vitesse.

Un joueur ayant trouvé attend la manche suivante. Chaque proposition est définitive pour l’indice concerné. Le maître du jeu peut annuler une validation, ajuster les scores avec **+ et −**, revoir les anciennes manches et exporter le classement en CSV.

## Reconnexion

L’identité anonyme est conservée dans ce navigateur et sur ce domaine. Le bouton « Reprendre mon dernier salon » retrouve le rôle et le score après un rechargement. Le maître du jeu doit conserver son navigateur et ses données de site : un autre appareil, la navigation privée ou l’effacement des données ne récupère pas son rôle. Un pseudo seul ne permet pas de récupérer un score.

## Développement

Node.js 22 ou supérieur. Aucune dépendance npm à installer. Renseigner `FIREBASE_WEB_API_KEY` dans l’environnement avant de lancer le serveur ou le build. Cette clé web Firebase est publique dans le navigateur, mais sa valeur n’est pas versionnée dans le dépôt.

```sh
npm run dev
npm test
npm run build
```

Le serveur local est accessible sur http://127.0.0.1:4173. Le build copie les fichiers du site dans `dist/`.

## Hébergement

Le site statique est hébergé sur GitHub Pages et utilise Firebase Authentication et Cloud Firestore pour la connexion anonyme et les mises à jour en temps réel. La configuration web de Firebase est publique par conception ; les autorisations sont contrôlées dans Firebase.

Le workflow `.github/workflows/pages.yml` exécute les tests et publie le site lors des mises à jour de `main` ou `master`. Le secret de déploiement `FIREBASE_WEB_API_KEY` doit être défini dans les paramètres Actions du dépôt ; le build l’insère dans la configuration publique du site. La source GitHub Pages doit être réglée sur **GitHub Actions**. Les invitations utilisent un paramètre `?salon=ABC234` et les chemins relatifs fonctionnent dans un sous-dossier GitHub Pages.

Le jeu utilise une clé dédiée, limitée aux API Authentication et Firestore et aux domaines autorisés. La confidentialité des données repose sur l’authentification et les règles Firestore, pas sur le fait de cacher une clé web Firebase.

Ce dépôt public contient uniquement le site, ses tests et son workflow de publication. Les règles du projet Firebase partagé, leurs sauvegardes et les outils d’administration sont conservés séparément en local. Cloner ce dépôt ne déploie ni ne modifie les règles Firebase.
