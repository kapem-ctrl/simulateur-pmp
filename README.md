# Simulateur PMP 2026

Application de bureau, 100 % hors ligne, pour s'entraîner à l'examen PMP (ECO juillet 2026) : examens blancs au format officiel, entraînement ciblé et suivi de la progression. Toutes les questions sont originales.

## Installer (Windows)

1. Lancer `release\Simulateur-PMP-Setup-0.1.0.exe`. Windows peut afficher « Windows a protégé votre ordinateur », car l'installeur n'est pas signé : cliquer sur « Informations complémentaires », puis « Exécuter quand même ».
2. Suivre l'assistant. Il crée un raccourci **Simulateur PMP** sur le Bureau et dans le menu Démarrer.
3. Ouvrir le raccourci. Aucune connexion Internet n'est nécessaire.

Pour regénérer l'installeur : `npm install`, puis `npm run dist`.

## Développement

```powershell
npm install
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run dev` | Lance l'application en développement |
| `npm test` | Tests Vitest (tirage, chrono, pauses, score) |
| `npm run test:e2e` | Tests Playwright de bout en bout (examen complet accéléré, reprise après fermeture) |
| `npm run typecheck` | Vérification TypeScript |
| `npm run dist` | Construit l'installeur Windows dans `release/` |

Variables utiles pour les tests :
- `PMP_USER_DATA` : autre dossier de données ;
- `PMP_CONTENT_DIR` : autre banque ;
- `PMP_TIME_SCALE=600` : chrono accéléré.

## Banque de questions

- Questions indépendantes : `content/questions/<people|process|business>/tNN.json`.
- Études de cas : `content/cases/CASE-NNN.json`.
- Référentiel : `content/eco.json`. Règles de rédaction : `content/STYLE_GUIDE.md`. Cibles du palier en cours : `content/bank.config.json`.

Mettre à jour la banque :
1. Modifier ou ajouter des fichiers JSON (une question modifiée gagne un `version` incrémenté).
2. Lancer `npm run bank:validate` : il faut 0 erreur.
3. Lancer `npm run bank:stats` pour voir la couverture.
4. Relecture à l'aveugle :
   - `npm run bank:blind-export` produit les questions sans corrigé dans `content/.review/blind/` ;
   - un relecteur distinct y répond dans `content/.review/answers/` ;
   - `npm run bank:blind-check` donne le taux de désaccord.
5. Relancer l'application : elle réimporte automatiquement les questions modifiées. En version installée, reconstruire l'installeur.

Les questions signalées depuis l'application s'exportent dans **Réglages → Exporter les signalements** (fichier JSON à corriger dans la banque).

## Sauvegarde et restauration

- Toutes les données (examens, tentatives, réglages, signalements) sont dans `%APPDATA%\Simulateur PMP\pmp.db`. Le dossier exact s'affiche dans **Réglages → À propos**.
- Pour sauvegarder ou changer de PC à ce stade : fermer l'application, puis copier `pmp.db` (et les fichiers `pmp.db-wal` et `pmp.db-shm` s'ils existent) dans le même dossier sur l'autre PC.
- La copie de sécurité quotidienne automatique (7 conservées) et l'export ou l'import JSON arrivent au lot 2.

## Ce qui est estimé

PMI ne publie ni la note de passage, ni les seuils des bandes, ni la place exacte des études de cas et des pauses. Ces valeurs sont des réglages, signalés comme estimations dans l'application. Le détail est dans `PROGRESS.md`.
