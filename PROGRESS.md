# PROGRESS — Simulateur d'examen PMP 2026

Fichier de reprise : ce qui est fait, ce qui reste, les décisions prises. Le cahier des charges d'origine est dans `docs/Prompt_ClaudeCode_Simulateur_PMP.md`, et le plan validé est résumé ci-dessous.

## État au 29/11/2026 : lot 1 terminé

### Fait (lot 1 — moteur d'examen + 152 questions)

- Projet Electron 45 + React 19 + TypeScript + Vite (`electron-vite`), Zod 4, Vitest 5, Playwright.
- `content/eco.json` : les 3 domaines et 26 tâches (8 + 10 + 8), avec leurs catalyseurs, saisis depuis `docs/ECO_2026.pdf` (version française).
- `content/STYLE_GUIDE.md` : règles de rédaction imposées aux générateurs (originalité, mindset PMI, distracteurs, explications, format JSON, points faibles).
- Schéma strict des questions et des études de cas : `src/shared/schema.ts`. Contrôles sémantiques : `src/shared/bankChecks.ts`.
- Scripts :
  - `npm run bank:validate` : schéma, cohérence, quasi-doublons, quotas du palier, équilibre A/B/C/D, biais de longueur ;
  - `npm run bank:stats` : répartition ;
  - `bank:blind-export` et `bank:blind-check` : relecture à l'aveugle ;
  - `scripts/length-ranks.ts`.
- Logique pure, testée (24 tests Vitest) :
  - `draw.ts` : tirage sous quotas 56/70/44, toutes les tâches couvertes, ~40 % prédictif, mix des types, questions récentes évitées, 10 pretest ;
  - `examEngine.ts` : machine à états (sections, pauses, verrouillage, révision, chrono, fin au temps écoulé) ;
  - `scoring.ts` : tout ou rien, bandes, détail par domaine, tâche, approche, type et difficulté, indicateur « Prêt ».
- Processus principal :
  - SQLite via `node:sqlite` dans `userData/pmp.db` ;
  - import de la banque au démarrage, par hash, avec historique des versions ;
  - IPC typé, exposé par le preload en `window.pmp`.
- Interface :
  - accueil avec reprise d'un examen en cours ;
  - examen blanc complet et mini-examen : accueil, tutoriel, questions, études de cas en deux volets, barre d'outils (marquer, barrer, surligner, calculatrice, taille du texte, chrono masquable), écran de révision filtrable, avertissement de verrouillage, pause avec compte à rebours, enquête facultative ;
  - rapport et correction détaillée ;
  - entraînement ciblé (filtres et correction immédiate) ;
  - historique et réglages (thème clair, sombre ou système ; estimations modifiables ; export des signalements) ;
  - signalement d'une question.
- Sauvegarde à chaque action et toutes les 5 s, plus une sauvegarde synchrone à la fermeture. La reprise retrouve la même question et le même chrono.
- Tests Playwright (`npm run test:e2e`) :
  - examen complet de 180 questions en mode accéléré (sections, pause, verrouillage, révision, rapport, correction) ;
  - fermeture en plein examen puis reprise ;
  - test sur la vraie banque.
- `npm run dist` → `release/Simulateur-PMP-Setup-0.1.0.exe` (NSIS, raccourcis Bureau et menu Démarrer). La version empaquetée a été testée : démarrage hors ligne, banque chargée.

### Banque après le lot 1

- 152 questions validées (0 erreur, 0 alerte), dont 8 études de cas (32 questions).
- Domaines : Humain 49 (32,2 %), Processus 61 (40,1 %), Environnement commercial 42 (27,6 %). Chaque tâche a au moins 5 questions.
- Prédictif ≈ 40 %. Difficulté ≈ 22 / 49 / 29 %.
- Types : QCM unique, réponses multiples et cas. Les autres types arrivent au lot 3.

### Contrôle qualité (relecture à l'aveugle par un modèle distinct, sans corrigé)

| Passe | Désaccords ou ambiguïtés | Remarque |
|---|---|---|
| 1 | 1/152 (0,7 %) | Biais détecté ensuite : la bonne réponse était l'option la plus longue dans 58 % des QCM. |
| Correction | — | Longueurs rééquilibrées : rang de longueur de la bonne réponse à 25 / 26 / 25 / 24 %. Contrôle ajouté au validateur (aucun rang au-delà de 40 %). |
| 2 | 1/152 (0,7 %) | PEO-T04-0003 jugée ambiguë (options a et c) : option a reformulée. |

**Point de vigilance :** un taux de désaccord aussi bas signifie que les questions sont sans ambiguïté, mais peut-être plus faciles que le vrai examen. Au lot 4, il faudra durcir les difficiles (deux options défendables, une seule « plus PMI ») et mesurer à nouveau.

## Décisions prises

- **SQLite :** `node:sqlite`, intégré à Electron 45 (Node 24.22), à la place de `better-sqlite3`. Ce dernier n'avait pas de binaire précompilé pour Electron 45, et le PC n'a pas de compilateur C++ : aucun module natif n'est donc nécessaire.
- **Estimations** (non publiées par PMI), modifiables dans Réglages et signalées dans l'interface :
  - disposition par défaut : section 1 = études de cas (~18 questions), puis 2 sections de questions indépendantes. Le PDF ne dit pas que la 1ʳᵉ pause suit les cas ; alternative : 3 × 60 ;
  - bandes : Above Target ≥ 80 %, Target ≥ 70 %, Below Target ≥ 55 % ;
  - mix des types au tirage : 59 % QCM unique, 18 % réponses multiples, 12 % graphiques, 11 % autres types, hors études de cas.
- **Notation :** tout ou rien pour tous les types à réponses multiples.
- **Mini-examen :** 60 questions, 80 min, 2 sections, 1 pause, sans pretest.
- **Examen complet :** il faut au moins 162 questions indépendantes et 10 pretest disponibles par domaine selon les quotas. Avec 152 questions, il est désactivé et l'interface l'explique. Il devient disponible quand la banque grandit (lot 3, puis lot 4).
- **Signalement :** une question signalée sort du tirage d'examen tant que le signalement est ouvert.
- **Titres anglais des tâches** dans `eco.json` : traduction de travail, puisque le PDF fourni est en français. À vérifier avec l'ECO anglais.
- **Raccourcis clavier :** A à E et 1 à 6 pour répondre (F est réservé au marquage), ← et → pour naviguer, R pour la révision, H pour surligner.

## Reste à faire

- **Lot 2 — sauvegarde et statistiques :**
  - copie de sécurité quotidienne (7 conservées), export et import JSON ;
  - tableau de bord (courbe des scores avec la ligne à 75 %, carte de chaleur des 26 tâches, % par approche et par type, vues et restantes, série de jours, temps d'étude, Prêt) ;
  - révision des erreurs en Leitner (table `leitner` déjà créée) ;
  - export du journal d'erreurs en Markdown.
- **Lot 3 — tous les types de questions :**
  - graphiques (burndown, burnup, CFD, courbe en S, matrice P×I, Gantt, Kanban), appariement, appariement amélioré, hotspot, liste déroulante, avec alternatives au clavier ;
  - environ 100 questions de ces types (ce qui ouvre l'examen complet) ;
  - séries EVM, mode Scrum/agile.
- **Lot 4 — extension de la banque :** paliers 600 puis 1 500, au moins 40 questions par tâche, au moins 60 cas. Durcir la difficulté.
- **Passes d'interface :** `/review` et `/polish` (ui-design-review) et a11y-enforcer sur chaque écran, pas encore faites au lot 1.
- **Journal d'erreurs :** `docs/Journal_erreurs_PMP.md` est absent. Le déposer pour affiner la surpondération des points faibles.
- **Bascule FR/EN :** le champ `en` est prévu dans le schéma, mais pas encore de contenu.

## Reprendre dans une nouvelle session

1. Lire ce fichier et `README.md`.
2. Lancer `npm install`, `npm test`, `npm run bank:validate` et `npm run test:e2e` pour vérifier l'état.
3. Enchaîner sur le lot suivant de la liste « Reste à faire ».
