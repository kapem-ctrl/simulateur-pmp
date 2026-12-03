# Reprise du lot 4 — ce qui reste à rédiger

**État au 3 décembre 2026 (soir).**

- **La rédaction du lot 4a est terminée.** La banque compte 624 questions et 24 études de cas, toutes valides.
- La seule erreur restante de `npm run bank:validate` concerne le domaine business : il est à 30,1 %, pour un maximum de 30 %. Le lot 4b corrige ce point, car il donne moins de questions au business.
- La relecture à l'aveugle du lot 4a, les tests et l'installeur 0.4.0 sont faits par Claude.
- **Prochaine étape pour un autre modèle : le lot 4b**, en bas de ce fichier. Ne touche pas aux fichiers `*-lot4a.json` ni aux cas CASE-009 à CASE-024, que Claude corrige en parallèle.

Avant de commencer, lis `AGENTS.md`, puis `docs/generation-lot4.md` et `content/STYLE_GUIDE.md` en entier.

## Lot 4a (palier 600) — branche `lot4a` — TERMINÉ (rédaction)

La suite de cette section est gardée pour mémoire.

### 1. Compléter 9 fichiers de questions (50 questions)

Chaque fichier existe déjà avec une partie de ses questions.
- Garde les questions existantes telles quelles.
- **Ajoute** les questions manquantes à la suite, avec les ids indiqués.
- La composition finale du fichier doit correspondre à la cible ; la colonne « À ajouter » donne la différence.

**Attention, le tableau date du 3 décembre.** Claude a peut-être complété certains fichiers depuis. Avant d'écrire, compte ce que contient chaque fichier et compare-le à sa **cible finale** :

| Fichier | Dernier id | Cible finale (types) | Cible finale (approches) |
|---|---|---|---|
| people t02, process t10, business t06 | 0311 | 8 s, 2 m, 1 g | 4 p, 5 a, 2 h |
| people t07, process t01, process t03, business t07 | 0311 | 8 s, 2 m, 1 g | 5 p, 4 a, 2 h |
| process t06, business t04 | 0314 | 10 s, 3 m, 1 g | 5 p, 6 a, 3 h |

Un fichier qui a déjà atteint sa cible et passe le validateur est terminé : n'y touche pas. Même chose pour les études de cas : n'écris que celles dont le fichier n'existe pas encore.

« s » = QCM unique (`single`), « m » = réponses multiples (`multiple`), « g » = QCM sur graphique ou tableau (`graphic`). Approches : p = `predictive`, a = `agile`, h = `hybrid`.

| Fichier | Ids à ajouter | À ajouter (types) | À ajouter (approches) |
|---|---|---|---|
| `questions/people/t02-lot4a.json` | PEO-T02-0307 à 0311 | 2 s, 2 m, 1 g | 2 p, 2 a, 1 h |
| `questions/people/t07-lot4a.json` | PEO-T07-0307 à 0311 | 5 s | 3 p, 1 a, 1 h |
| `questions/process/t01-lot4a.json` | PRO-T01-0306 à 0311 | 3 s, 2 m, 1 g | 2 p, 3 a, 1 h |
| `questions/process/t03-lot4a.json` | PRO-T03-0307 à 0311 | 2 s, 2 m, 1 g | 2 p, 2 a, 1 h |
| `questions/process/t06-lot4a.json` | PRO-T06-0308 à 0314 | 4 s, 2 m, 1 g (courbe en S) | 2 p, 2 a, 3 h |
| `questions/process/t10-lot4a.json` | PRO-T10-0307 à 0311 | 2 s, 2 m, 1 g | 2 p, 2 a, 1 h |
| `questions/business/t04-lot4a.json` | BUS-T04-0308 à 0314 | 4 s, 2 m, 1 g | 4 p, 0 a, 3 h |
| `questions/business/t06-lot4a.json` | BUS-T06-0307 à 0311 | 2 s, 2 m, 1 g | 2 p, 2 a, 1 h |
| `questions/business/t07-lot4a.json` | BUS-T07-0307 à 0311 | 4 s, 1 m | 2 p, 2 a, 1 h |

Pour les QCM uniques, la bonne réponse doit être répartie à peu près également entre a, b, c et d **sur l'ensemble du fichier**. Pour la difficulté, vise environ 20 % de niveau 1, 45 % de niveau 2 et 35 % de niveau 3 (voir section 14 du guide).

**Focus par tâche.** Couvre ce qui manque encore dans le fichier.

- **people t02 — Gérer les conflits :**
  - choix de la technique selon le contexte : collaborer, compromis, accommoder, forcer en cas d'urgence de sécurité, éviter temporairement ;
  - conflits avec des parties prenantes externes ;
  - conflits culturels ou à distance ;
  - violation des règles de base ;
  - conflit entre le PO et l'équipe.
- **people t07 — Assurer le transfert des connaissances :**
  - registre des retours d'expérience ;
  - binômage et mentorat ;
  - communautés de pratique ;
  - transfert vers un sous-traitant ou vers les opérations ;
  - connaissances tacites d'un expert qui part ;
  - base de connaissances avec IA (vérification humaine, confidentialité).
- **process t01 — Plan de management intégré et planification de la livraison :**
  - tailoring selon l'incertitude et la réglementation ;
  - plans subsidiaires ;
  - référence de base intégrée ;
  - exigences de durabilité ;
  - estimation de l'effort ;
  - dépendances et lacunes entre plans ;
  - décisions fondées sur les données ;
  - mise à jour du plan intégré.
- **process t03 — Livraison axée sur la valeur :**
  - plan de gestion des bénéfices et propriétaire des bénéfices ;
  - valeur après la clôture ;
  - priorisation (MoSCoW, Kano, coût du retard) ;
  - livraison incrémentale en prédictif ;
  - arrêt d'un projet dont la valeur disparaît ;
  - hypothèses de valeur à tester.
- **process t06 — Finances.** **Point faible du candidat.** Le fichier complet doit contenir au moins 7 questions d'interprétation EVM exigeantes :
  - CPI et SPI combinés ;
  - choix de la formule d'EAC selon la cause de l'écart ;
  - TCPI supérieur à 1,1 et ce qu'il implique ;
  - VAC ;
  - prévision et action du PM.

  Vérifie chaque calcul deux fois. Le fichier couvre aussi :
  - réserve pour aléas et réserve de management ;
  - référence de base des coûts ;
  - limites de financement ;
  - coût d'un sprint en agile.
- **process t10 — Clôture :**
  - clôture de phase et clôture de projet ;
  - projet annulé ;
  - acceptation formelle refusée ;
  - points ouverts et garantie ;
  - transfert aux opérations (préparation, formation, support) ;
  - clôture des contrats et audits ;
  - archivage ;
  - retours d'expérience ;
  - célébration et libération de l'équipe.
- **business t04 — Obstacles et points à traiter.** **Point faible du candidat.** Le fichier complet doit contenir au moins 5 questions sur deux points :
  - qui lève quel obstacle : Scrum Master, Product Owner, Developers, PM, management ;
  - ce que le Scrum Master ne doit pas faire à la place de l'équipe.

  Le fichier couvre aussi :
  - journal des points à traiter et son propriétaire ;
  - risque devenu point à traiter ;
  - solution de contournement ;
  - priorisation des obstacles ;
  - escalade justifiée.

  Les 7 questions existantes sont presque toutes agiles : les ajouts sont prédictifs ou hybrides.
- **business t06 — Amélioration continue :**
  - rétrospective inefficace ;
  - actions d'amélioration non suivies ;
  - PDCA ;
  - Lean et gaspillages ;
  - cartographie de la chaîne de valeur ;
  - mise à jour des OPA et partage avec les autres projets ;
  - amélioration en prédictif entre deux phases.
- **business t07 — Changement organisationnel :**
  - fusion ou réorganisation pendant le projet ;
  - transformation agile d'une organisation prédictive ;
  - réseau d'ambassadeurs du changement ;
  - mesure de l'adoption ;
  - culture de l'erreur ;
  - adoption d'outils d'IA et craintes des équipes ;
  - changement de sponsor.

### 2. Écrire 6 études de cas manquantes (24 questions)

Écris un fichier par cas dans `content/cases/` : **CASE-012, 015, 016, 020, 023 et 024**. Pour le format, prends `content/cases/CASE-001.json` et `CASE-009.json`. Valide chaque fichier avec `npx tsx scripts/bank-validate.ts --file cases/CASE-0NN.json`.

| Cas | Approche | Contexte |
|---|---|---|
| CASE-012 | predictive | rénovation d'un musée classé |
| CASE-015 | hybrid | dématérialisation de services publics municipaux |
| CASE-016 | agile | jeu vidéo mobile |
| CASE-020 | predictive | déménagement d'un datacenter bancaire |
| CASE-023 | hybrid | fusion de deux réseaux de concessions automobiles |
| CASE-024 | agile | refonte du site d'un festival |

Règles :
- Le scénario fait 300 à 450 mots.
- Ajoute 1 ou 2 pièces jointes, indispensables pour répondre : table, dashboard ou graphique SVG (burndown, scurve, gantt, kanban, pi_matrix…).
- Chaque cas a 4 questions, ids `CASE-0NN-Q1` à `Q4` :
  - Q1 à Q3 en `single`, Q4 en `multiple` ;
  - difficultés 1, 2, 3 et 3.
- Chaque question porte son propre domaine et sa propre tâche. Sur les 24 questions, vise 8 people, 10 process et 6 business. Privilégie les tâches les moins couvertes par les cas existants.
- Répartis les bonnes réponses des QCM sur des lettres différentes.

### 3. Vérification de fin de lot 4a

`npm run bank:validate` doit afficher 0 erreur, avec au moins 600 questions et 24 cas. Ensuite :
- relecture à l'aveugle par un autre modèle ;
- tests ;
- version 0.4.0 et installeur.

Claude s'en charge.

## Lot 4b (palier 1 500) — branche `lot4b`, créée à partir de `lot4a`

Objectif : environ **900 questions de plus**, soit au moins 40 questions par tâche et au moins 60 études de cas. Respecte aussi les parts des domaines : Humain 33 %, Processus 41 %, Environnement commercial 26 %. L'Environnement commercial est déjà à 29 %, la tolérance maximale est de 30 %, il reçoit donc moins de questions.

**Configuration.** Au début du lot, passe `content/bank.config.json` aux valeurs suivantes :
- `palier` 1500, `targets.total` 1500, `minPerTask` 40, `minCases` 60, `domainTolerance` 0.04 ;
- `typeMin` : graphic 140, matching 40, enhanced_matching 40, hotspot 40, dropdown 40, multiple 175, case 230.

**Questions par tâche.** Crée un nouveau fichier `content/questions/<domaine>/tNN-lot4b.json` pour chacune des 26 tâches, avec les ids `XXX-TNN-0401` et suivants.

Chaque fichier contient **1 question de chacun des 4 types interactifs** : `matching`, `dropdown`, `hotspot` et `enhanced_matching`. Le reste dépend du domaine :

| Tâches | Questions par fichier | Autres types | Approches |
|---|---|---|---|
| people t01 à t08 | 32 | 18 s, 6 m, 4 g | 13 p, 12 a, 7 h |
| process t01 à t10, sauf t06 | 32 | 18 s, 6 m, 4 g | 13 p, 12 a, 7 h |
| **process t06** (EVM, point faible) | 36 | 21 s, 7 m, 4 g | 14 p, 14 a, 8 h |
| business t01 à t03 et t06 à t08 | 22 | 12 s, 4 m, 2 g | 9 p, 8 a, 5 h |
| **business t04** (rôles Scrum et obstacles, point faible) et **business t05** (réponses aux risques, point faible) | 24 | 14 s, 4 m, 2 g | 10 p, 9 a, 5 h |
- **Types interactifs** (hotspot, appariement amélioré, liste déroulante, appariement) : suis la section 13 du guide et copie la structure des exemples de `content/examples/types-lot3.json`. Les zones d'un graphique se décrivent par un `ref` sémantique (plage d'abscisses, cellule de matrice, tâche de Gantt, colonne de Kanban), jamais en pixels.
- Ne répète ni les situations ni les angles des fichiers `tNN.json`, `tNN-lot3.json` et `tNN-lot4a.json` de la même tâche.

**Études de cas.** Ajoute 36 cas, **CASE-025 à CASE-060**, avec les mêmes règles qu'au lot 4a. Environ 40 % sont prédictifs, le reste agile ou hybride. Les 144 questions de cas se répartissent en environ 48 people, 59 process et 37 business.

Les secteurs suivants sont **déjà pris** :
- hôpital, SaaS de recrutement, ERP agroalimentaire, eau potable, banque mobile ;
- parc solaire, pharmaceutique, ONG, tramway, logistique du dernier kilomètre ;
- mutuelle, musée, e-learning, batteries, services municipaux, jeu vidéo ;
- biomasse, dispositif médical, covoiturage, datacenter ;
- assistant IA télécom, pont, concessions automobiles, festival.

**Rythme conseillé.** Fais une PR par domaine et par tranche de 4 à 6 fichiers. Lance `npm run bank:validate` à la fin de chaque PR : seules les erreurs de quota sont admises tant que le palier n'est pas atteint.
