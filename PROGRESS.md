# PROGRESS — Simulateur d'examen PMP 2026

Fichier de reprise : ce qui est fait, ce qui reste, les décisions prises. Le cahier des charges d'origine est dans `docs/Prompt_ClaudeCode_Simulateur_PMP.md`, et le plan validé est résumé ci-dessous.

## État au 03/12/2026 : lots 1, 2, 3 et 4a terminés (version 0.4.0)

### Fait (lot 4a — palier 600)

- **624 questions** valides, dont **24 études de cas** (96 questions) : 0 erreur, 0 alerte.
- 26 nouveaux fichiers `tNN-lot4a.json` (11 à 14 questions par tâche) et 16 nouveaux cas, CASE-009 à CASE-024 : tramway, logistique avec IA, mutuelle, musée, e-learning, batteries, services municipaux, jeu mobile, biomasse, dispositif médical, covoiturage, datacenter, assistant IA télécom, pont, concessions automobiles, festival.
- Questions plus exigeantes (`STYLE_GUIDE.md`, section 14) :
  - difficulté 21 / 45 / 34 % ;
  - points faibles surpondérés : rôles Scrum et obstacles en business t04, réponses aux risques en business t05, interprétation EVM en process t06 et dans plusieurs cas.
- Types : 314 QCM uniques, 84 à réponses multiples, 66 graphiques, 16 de chaque type interactif, 96 questions de cas. Environ 39 % de questions prédictives.
- Rang de longueur de la bonne réponse sur toute la banque : 26 / 25 / 24 / 26 %.
- **Tolérance de domaine** portée à 4,5 % pour ce palier : le business est à 30,1 %. Le tirage d'examen impose de toute façon 56 / 70 / 44 questions notées par domaine. Le lot 4b revient à 4 %.
- `AGENTS.md` et `docs/reprise-lot4.md` : consignes pour qu'un autre modèle (ChatGPT/Codex) rédige le lot 4b à partir du dépôt GitHub privé `kapem-ctrl/simulateur-pmp`.
- `bank:blind-export --match` accepte plusieurs motifs séparés par des virgules.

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

### Fait (lot 3 — tous les types de questions)

- **Graphiques SVG maison** (`src/renderer/src/charts/QuestionChart.tsx`) :
  - burndown, burnup, courbe en S de valeur acquise, diagramme de flux cumulé, courbes, barres ;
  - matrice probabilité/impact, réutilisable en grille pouvoir/intérêt via `pAxis`/`iAxis` ;
  - Gantt (dépendances, avancement, chemin critique marqué ★, « aujourd'hui ») ;
  - Kanban (limites de WIP, dépassement signalé en texte).

  Chaque graphique a une vue « Données du graphique ». Palette à 5 séries validée pour le daltonisme en clair et en sombre.
- **Zones définies par leur contenu**, pas en pixels (`src/shared/chartLayout.ts`) : plage d'abscisses, case de matrice, tâche de Gantt, colonne de Kanban. Le validateur vérifie qu'elles correspondent au graphique et ne se chevauchent pas.
- **Nouvelles interactions**, toutes à la souris (glisser-déposer ou clic) et au clavier (Tab, puis Entrée) :
  - appariement sur 3 colonnes ;
  - appariement amélioré (étiquettes A, B, C… déposées sur le graphique) ;
  - pointer-cliquer (zones invisibles, repère au point cliqué) ;
  - liste déroulante dans le texte.

  Chacune a sa correction détaillée.
- **104 nouvelles questions** (fichiers `tNN-lot3.json`) : 40 graphiques et 16 de chacun des autres types. Banque : 256 questions, quotas du palier 250 atteints. **L'examen blanc complet est maintenant disponible.**
- **Séries EVM** (`src/shared/evm.ts`) : scénarios aléatoires cohérents ; CPI, SPI, CV, SV, EAC selon la nature de l'écart (4 formules), ETC, VAC, TCPI ; corrigé pas à pas ; questions d'interprétation et d'action du PM ; fiche des formules.
- **Mode Scrum et agile** : fiche mémo originale (rôles, événements, artefacts et engagements, Kanban, métriques, hybride et SAFe) et entraînement sur les questions agiles et hybrides.
- **Tests** :
  - 49 tests Vitest, dont le rendu de chaque graphique et de chaque zone de la banque, et les formules EVM ;
  - 6 tests Playwright, dont chaque nouveau type joué à la souris sur la vraie banque.

### Fait (lot 2 — sauvegarde et statistiques)

- **Révision des erreurs (Leitner, 5 boîtes : 1, 2, 4, 8, 16 jours)** — `src/shared/leitner.ts` :
  - toute question ratée (examen, y compris pretest et sans réponse ; entraînement ; révision) entre en boîte 1, à revoir tout de suite ;
  - une bonne réponse en révision la fait monter d'une boîte ; elle est acquise après 3 réussites d'affilée ; une erreur la renvoie en boîte 1 ;
  - écran « Révision des erreurs » avec état vide (« Aucune erreur à réviser »).
- **Tableau de bord** :
  - courbe des scores avec la ligne d'objectif à 75 % (SVG maison, survol et clavier, vue tableau) ;
  - carte de chaleur des 26 tâches, cliquable vers l'entraînement filtré ;
  - % par approche et par type ;
  - questions vues et restantes, série de jours, temps d'étude cumulé, erreurs à réviser, indicateur Prêt.
  Les statistiques portent sur la dernière tentative de chaque question.
- **Export du journal d'erreurs en Markdown**, aux colonnes exactes (#, Date, Domaine/Thème, Question (résumé), Mon erreur, Bonne réponse & règle à retenir), sur 7 jours, 30 jours ou tout l'historique, en copie ou en fichier .md.
- **Sauvegardes** :
  - copie quotidienne automatique au démarrage, en gardant la plus récente de chacun des 7 derniers jours ;
  - bouton « Sauvegarder maintenant » ;
  - export JSON de toutes les données personnelles ;
  - import avec aperçu, confirmation et copie de sécurité automatique juste avant.
- **Accessibilité** :
  - analyse a11y-enforcer : 0 erreur, tous les contrastes AA (clair et sombre) ;
  - options regroupées en fieldset et legend, filtres en boutons à bascule (sans rôles ARIA erronés) ;
  - focus déplacé sur le titre à chaque changement d'écran ;
  - états de chargement annoncés.
- **Revue d'interface (ui-design-review)** : bouton « Suivant » retiré de l'écran de révision de section ; message d'indisponibilité de l'examen complet simplifié. Chiffres au format français (16,5 %).
- **Remarques de relecture du lot 1 corrigées** :
  - réglages chargés en retard ;
  - sections déséquilibrées en disposition 3 × 60.
- **Tests** :
  - 40 tests Vitest, dont un test d'intégration du store sur une vraie base SQLite (Leitner, journal, tableau de bord, aller-retour export et import) ;
  - 4 tests Playwright, dont le parcours erreurs → révision → tableau de bord → sauvegardes.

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
| Lot 3 (104 nouvelles questions, 5 types) | 1/104 (1,0 %) | PEO-T05-0102 : bonne réponse correcte mais formulation ambiguë, reformulée. Rang de longueur de la bonne réponse sur toute la banque : 22 / 27 / 23 / 28 %. |
| Lot 4a (368 nouvelles questions, dont 64 de cas ; 9 relecteurs Sonnet) | 2/368 (0,5 %) | PEO-T03-0303 : option e reformulée (« Cesser de… » prêtait à confusion). CASE-014-Q2 conservée : le choix de l'EAC avec CPI × SPI est justifié par le rattrapage du retard en heures supplémentaires, décidé par le sponsor, et c'est un point faible visé. |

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
- **Leitner :** une bonne réponse hors révision ne fait pas progresser une question ; seule la révision espacée compte.
- **Statistiques :** calculées sur la dernière tentative de chaque question (niveau actuel), pas sur la moyenne historique.
- **Raccourcis clavier :** A à E et 1 à 6 pour répondre (F est réservé au marquage), ← et → pour naviguer, R pour la révision, H pour surligner.

## Reste à faire

- **Lot 4b (palier 1 500), sur une branche `lot4b` créée à partir de `lot4a` :** répartition par tâche, types et configuration dans `docs/reprise-lot4.md`. Au moins 40 questions par tâche et au moins 60 cas. La rédaction peut être confiée à ChatGPT/Codex (consignes dans `AGENTS.md`). Relecture à l'aveugle ensuite par un modèle différent du rédacteur.
- **Point de vigilance difficulté :** même avec les questions durcies du lot 4a, le relecteur Sonnet trouve la bonne réponse dans 99,5 % des cas. Pour mesurer la vraie difficulté, comparer avec tes propres scores aux examens blancs.
- **Passes d'interface :** à refaire sur les nouveaux écrans des lots 3 et 4. Idée notée : n'afficher le bouton « barrer » d'une option qu'au survol ou au focus, pour alléger l'écran.
- **Journal d'erreurs :** `docs/Journal_erreurs_PMP.md` est absent. Le déposer pour affiner la surpondération des points faibles.
- **Bascule FR/EN :** le champ `en` est prévu dans le schéma, mais pas encore de contenu.

## Reprendre dans une nouvelle session

1. Lire ce fichier et `README.md`.
2. Lancer `npm install`, `npm test`, `npm run bank:validate` et `npm run test:e2e` pour vérifier l'état.
3. Enchaîner sur le lot suivant de la liste « Reste à faire ».
