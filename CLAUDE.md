# Appli calories : contexte du projet

Appli perso de suivi des calories : apports saisis repas par repas, dépense récupérée depuis une montre Garmin. Utilisée sur iPhone, par 2 personnes au maximum, chacune sur son propre téléphone avec ses propres données. Réponds-moi en français.

## Choix techniques (ne pas changer sans me demander)
- PWA installée sur l'écran d'accueil de l'iPhone, en HTML, CSS et JavaScript simples. Pas de framework, pas d'étape de build, pas de npm sauf nécessité.
- Hébergement gratuit sur GitHub Pages. Seul le code est en ligne.
- Toutes les données restent dans le téléphone (localStorage, derrière un petit module `storage.js` pour pouvoir changer plus tard). Aucun serveur, aucun compte, aucune API payante. Budget : 0 €.
- Fonctionne hors connexion grâce à un service worker.
- Pas de notifications ni de rappels.

## Comment les données entrent dans l'appli
L'appli ne calcule pas les calories des aliments. Les données arrivent en lignes de texte collées depuis le presse-papiers, avec un seul bouton « Coller ». Une saisie peut contenir plusieurs lignes, et chaque ligne commence par un préfixe.

Repas : ligne produite par un projet Claude séparé, à partir d'une dictée vocale.
```
#REPAS {"v":1,"date":"2026-12-04","repas":"dejeuner","titre":"Steak carottes","pct":40,"items":[{"nom":"Tomate crue","qte":"2 pièces (240 g)","kcal":43,"prot":1.9,"gluc":6.7,"fib":2.9,"alcool":false}]}
```
- Les valeurs des `items` correspondent à la recette entière. La portion mangée vaut le total multiplié par `pct` ÷ 100, et c'est l'appli qui fait ce calcul.
- `repas` vaut `petit-dejeuner`, `dejeuner`, `diner` ou `autre`. `date` est facultative : par défaut, aujourd'hui.
- Avant d'enregistrer, l'appli affiche un aperçu où l'on peut corriger le pourcentage, le type de repas et la date.

Dépense Garmin : ligne produite par un raccourci iOS (app Raccourcis) qui lit Apple Santé, où Garmin Connect se synchronise.
```
#GARMIN {"v":1,"date":"2026-12-03","actives":650,"repos":1720}
```
- Attention : sur iOS, une PWA installée a un stockage séparé de Safari. Ne pas transmettre les données par l'URL, toujours passer par le presse-papiers.

## Règles métier
- Nutriments suivis : calories, protéines, glucides, fibres. L'alcool compte dans les calories (on le repère avec `alcool:true`).
- Dépense : au repos (passive), active, totale. Garmin est la seule source qui fait foi.
- Jour sans données Garmin : estimation par Mifflin-St Jeor multipliée par le coefficient d'activité du profil, affichée comme une estimation.
- Pas d'ajout manuel d'activité.
- Objectif du jour, règle de maintien : objectif de J = dépense totale de J-1. Les autres objectifs (perte, prise de masse, performance) ajoutent un écart réglable au niveau du plan.
- Solde du jour affiché de deux façons : apports moins dépense totale, et apports moins objectif.
- Profil : âge, sexe, taille, poids, niveau d'activité, objectif. Poids saisi à la main, au second plan.
- Moyennes de dépense quotidienne sur les 4 dernières semaines et les 6 derniers mois. Pas d'import d'historique : elles se remplissent au fil de l'utilisation.
- Les repas doivent pouvoir être dupliqués, modifiés et supprimés, y compris dans le passé.

## Style
Sobre mais coloré, formes arrondies, pensé pour le pouce (gros boutons, lisible en un coup d'œil). Interface en français.

## Façon de travailler
- Avance version par version. Ne code pas les fonctionnalités d'une version suivante sans me le demander.
- Fais des modifications ciblées. Ne réécris pas un fichier entier pour un petit changement.
- Après chaque étape, résume en 3 lignes ce qui a changé et comment je le teste sur mon iPhone.
- Toujours garder une sauvegarde et une restauration des données (fichier JSON), puisque tout est stocké dans le téléphone.

## Feuille de route
- V1 : profil, bouton « Coller » (REPAS et GARMIN), aperçu avant enregistrement, liste des repas du jour (dupliquer, modifier, supprimer), saisie manuelle de la dépense en secours, écran d'accueil (solde, apports contre dépense, jauge d'objectif), sauvegarde et restauration JSON, PWA hors connexion, mise en ligne sur GitHub Pages.
- V2 : guide pas à pas du raccourci iOS qui produit la ligne #GARMIN, estimation par formule les jours sans montre.
- V3 : plans d'entraînement sauvegardés, graphiques (7 et 30 jours, répartition par repas, macros, poids), historiques jour, semaine, mois et année, moyennes et tendances, export Excel.
