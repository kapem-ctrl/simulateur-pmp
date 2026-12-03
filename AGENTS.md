# Consignes pour les agents (ChatGPT, Codex, Claude…)

Simulateur d'examen PMP 2026 (ECO juillet 2026), application de bureau Windows hors ligne : Electron, React 19, TypeScript. Tout le contenu et l'interface sont **en français**.

## Ton rôle par défaut : rédiger la banque de questions

- Tu travailles dans `content/` uniquement.
- Ne modifie ni `src/`, ni `scripts/`, ni `tests/`, ni la configuration, sauf demande explicite.
- Ce qui reste à rédiger, fichier par fichier : **`docs/reprise-lot4.md`**.
- Méthode pour un fichier de questions : `docs/generation-lot4.md`.
- Règles de rédaction, obligatoires : `content/STYLE_GUIDE.md`, surtout les sections 13 (graphiques et types interactifs) et 14 (questions plus exigeantes).
- Le référentiel des tâches et catalyseurs est dans `content/eco.json`.
- Exemples valides de chaque type de question : `content/examples/types-lot3.json` et les fichiers `content/questions/*/tNN-lot3.json`.

**Questions originales uniquement.** Ne copie rien d'un livre, d'un simulateur, d'un site ni du PMBOK. N'emploie aucune marque PMI ou Pearson dans l'interface.

## Installation et commandes

Il faut Node 24, ou au moins 22.5 pour `node:sqlite`. Pour travailler sur le contenu :

```bash
npm ci --ignore-scripts                     # évite le téléchargement d'Electron
npx tsx scripts/bank-validate.ts --file questions/process/t06-lot4a.json   # un fichier : 0 erreur, 0 alerte
npx tsx scripts/bank-validate.ts --file cases/CASE-012.json                # une étude de cas
npx tsx scripts/length-ranks.ts questions/process/t06-lot4a.json           # rangs de longueur des bonnes réponses
npm run bank:validate                       # banque entière, quotas du palier (content/bank.config.json)
npm run bank:stats                          # couverture par tâche, type et approche
npm test                                    # tests unitaires (Vitest)
```

L'application elle-même (`npm run dev`, `npm run test:e2e`, `npm run dist`) se lance sous Windows avec `npm install` complet.

## Critères pour qu'un fichier soit accepté

1. `bank-validate --file` affiche **0 erreur et 0 alerte**. Cela couvre le schéma, les doublons et quasi-doublons avec toute la banque, les zones des graphiques et la longueur des options.
2. Sur les QCM à réponse unique, la bonne réponse est répartie entre a, b, c et d. Son **rang de longueur** varie de 0 à 3 : la bonne réponse ne doit pas être systématiquement la plus longue.
3. Chaque question a une seule meilleure réponse, défendable par un détail de l'énoncé. Relis comme un candidat qui ne voit pas le corrigé.
4. Les ids suivent la plage indiquée dans `docs/reprise-lot4.md`. Ne renumérote jamais une question existante.

## Livraison

- Travaille sur la branche indiquée dans `docs/reprise-lot4.md` (`lot4a`, puis `lot4b`).
- Ouvre une PR par petit lot de fichiers (3 à 6). Dans la description, mets :
  - les fichiers touchés ;
  - le nombre de questions par type ;
  - la sortie du validateur pour chaque fichier.
- Ne commite rien dans `content/.review/` (ignoré par git).
- La **relecture à l'aveugle** est faite ensuite par un modèle différent du rédacteur, avec `bank:blind-export`, puis `bank:blind-check`. Ne la fais pas toi-même sur tes propres questions.
