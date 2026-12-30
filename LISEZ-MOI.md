# Langues

Suivi personnel d'anglais (TOEFL ITP) et d'espagnol. Tout est stocké sur l'appareil.

## Lancer sur le PC
Double-clique sur `Lancer Langues.cmd`. L'app s'ouvre sur http://localhost:4173. Laisse la fenêtre noire ouverte. Après une mise à jour, relance le même fichier : pas besoin de fermer la fenêtre.

## Recevoir des rappels
Réglages, Mes séances : choisis tes jours et tes heures, puis « Mettre les rappels dans mon calendrier ». Ouvre le fichier avec ton calendrier.

## Entendre les textes
L'app utilise la voix de l'appareil. Si rien ne sort sur le téléphone : réglages, « Synthèse vocale », installe l'anglais (États-Unis) et l'espagnol (Espagne). Sur Windows : Paramètres, Heure et langue, Voix, Ajouter des voix, Espagnol.

## Changer d'appareil
Réglages, Exporter, puis Importer sur l'autre appareil. Les données de l'un ne vont pas toutes seules sur l'autre.

## Ajouter du contenu
- Questions Written Expression : `src/data/written-expression.json` (le mode d'emploi est en haut du fichier).
- Séances d'anglais : `src/data/seances-anglais.json` (exercices : `structure.json`, `ecoute.json`, `exposes.json`, `lectures.json`).
- Leçons d'espagnol : `src/data/espagnol.json`, textes et vocabulaire dans `src/data/espagnol-suite.json`.
- Programme TOEFL : `src/data/plan-toefl.json`.

Relance ensuite `Lancer Langues.cmd`.

## Pour développer
`npm run dev` lance l'app en développement, `npm test` lance les tests, `npm run build` construit `docs/`, le dossier servi par GitHub Pages.

## Mettre à jour la version en ligne
1. Double-clique sur `Lancer Langues.cmd` : l'app est reconstruite dans `docs/`.
2. Dans GitHub Desktop : écris un résumé, « Commit to main », puis « Push origin ».
3. Une à deux minutes plus tard, ferme puis rouvre l'app sur le téléphone, deux fois si besoin.
