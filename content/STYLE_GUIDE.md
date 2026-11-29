# Guide de rédaction des questions — Simulateur PMP 2026

Ce guide s'impose à **tout agent qui rédige ou corrige une question**. La référence de contenu est `content/eco.json` (26 tâches et catalyseurs de l'ECO juillet 2026). Le schéma technique est `src/shared/schema.ts`. Toute question doit passer `npm run bank:validate`.

## 1. Originalité (non négociable)

- Chaque question est **inventée de zéro**. Ne reproduis pas et ne paraphrase pas de près une question du PMI, du PMBOK, d'un livre de préparation ou d'une banque commerciale (Rita, Andrew Ramdayal, PrepCast, Udemy, etc.).
- Inspire-toi uniquement de l'énoncé de la tâche et de ses catalyseurs dans `eco.json`.
- Les noms d'entreprises, de personnes et de produits sont fictifs. Varie-les (prénoms de cultures variées, entreprises imaginaires).

## 2. Forme d'une question indépendante

- **Scénario réaliste** de 60 à 150 mots, en français : « Vous êtes chef de projet… » ou « Une chef de projet dirige… ».
- Contextes variés : IT, ERP, construction, santé, industrie, secteur public, ONG, startup, énergie, banque, logistique, télécom, pharmaceutique, retail, éducation.
- Le scénario donne **les indices de l'approche** : prédictif (plan de management, références de base (baselines), comité de contrôle des changements (CCB)), agile (Product Owner, backlog, sprints, itérations) ou hybride (mélange explicite, par exemple phases prédictives et développement itératif).
- La question finale porte sur **la meilleure action**, la **prochaine étape**, **la première chose à faire** ou **l'interprétation** d'une situation. Exemples : « Que doit faire le chef de projet en premier ? », « Quelle est la MEILLEURE réponse ? », « Qu'aurait dû faire le chef de projet pour éviter cette situation ? ».
- Les questions négatives (« SAUF ») sont à éviter (au plus une sur 20).
- **Terme anglais officiel** entre parenthèses à la première occurrence d'un terme clé, dans l'énoncé ou l'explication : « registre des risques (risk register) », « définition de terminé (Definition of Done) », « réserve pour aléas (contingency reserve) ».

## 3. Options et distracteurs

- QCM à réponse unique : **4 options** (a, b, c, d). Réponses multiples : **5 options** (6 au plus), `selectCount` = 2 ou 3.
- **Une seule réponse est LA meilleure** selon le mindset PMI. Les autres sont **plausibles** : ce sont des actions légitimes, mais :
  - au mauvais moment ou dans le mauvais ordre (agir avant d'analyser, ou analyser alors qu'il faut agir) ;
  - une **escalade prématurée** (sponsor, direction, RH) alors que le PM peut traiter le sujet ;
  - le **contrôle, le blâme ou la sanction** au lieu de la collaboration ;
  - une **action unilatérale** qui contourne le processus (modifier la baseline sans demande de changement, imposer une tâche à l'équipe agile, ajouter une story au sprint sans le PO) ;
  - le fait d'ignorer le problème ou d'attendre, alors que le PMI attend une action proactive.
- **Longueurs comparables** : la bonne réponse ne doit pas être systématiquement la plus longue ni la plus nuancée. Varie.
- Pas de « toutes les réponses », pas de « aucune des réponses », pas de « A et B ».
- Pas de mot absolu qui trahit la réponse (« toujours », « jamais », « immédiatement » réservé aux mauvaises options).
- **Position de la bonne réponse** : répartis-la entre a, b, c et d. Sur tes questions, chaque lettre doit porter environ un quart des bonnes réponses. L'application mélange de toute façon les options à l'affichage.

## 4. Mindset PMI à appliquer

1. **PM leader-serviteur** (servant leader) : il facilite, supprime les obstacles, protège l'équipe, développe son autonomie. Il ne commande pas et ne micro-manage pas.
2. **Cause racine et proactivité** : comprendre avant d'agir, traiter la cause et non le symptôme, anticiper.
3. **Parler d'abord aux personnes concernées**, en privé si le sujet est sensible, avant toute escalade.
4. **Escalader seulement au-delà de son seuil d'autorité** (tolérances de la gouvernance) ou après avoir épuisé ses leviers.
5. **Prédictif** : toute modification de périmètre, de coût ou de délai suit la **maîtrise intégrée des changements** : analyse d'impact, demande de changement, décision du CCB ou du sponsor, mise à jour des plans et communication.
6. **Agile** : le **Product Owner** décide du quoi et de la priorité (backlog produit) ; les **développeurs (Developers)** décident du comment et de leur capacité (sprint backlog) ; le **Scrum Master** fait respecter le cadre, coache et aide à lever les obstacles. Un changement passe par le backlog produit, pas par une injonction au milieu du sprint.
7. **Valeur** : on optimise la valeur et les bénéfices, pas seulement le triangle coût/délai/périmètre.
8. **Adapter l'approche au contexte** (tailoring) : ni dogme agile ni dogme prédictif.
9. **Éthique** (code de déontologie PMI) : responsabilité, respect, équité, honnêteté. Pas de dissimulation, de pot-de-vin ni de conflit d'intérêts caché.
10. **Documenter et capitaliser** : registres, retours d'expérience (lessons learned), actifs organisationnels (OPA).

## 5. Difficulté

- **1 (facile, 20 %)** : une bonne réponse nette, les distracteurs sont clairement moins bons.
- **2 (moyen, 50 %)** : deux options attirantes, la nuance porte sur l'ordre des actions ou le rôle.
- **3 (difficile, 30 %)** : **deux réponses défendables**, une seule est « la plus PMI ». Le scénario contient le détail qui fait la différence (approche, seuil d'autorité, étape du processus). Le relecteur doit pouvoir trouver la réponse en raisonnant, sans ambiguïté.

## 6. Explications (obligatoires)

- `explanation` (80 à 200 mots) :
  1. la bonne réponse et le **raisonnement selon le mindset PMI** ;
  2. la dernière phrase rattache la question à l'ECO, exactement sous cette forme : « Domaine : Humain (People), tâche 2 : Gérer les conflits. »
- `distractorRationale` : pour **chaque mauvaise option**, une ou deux phrases qui disent pourquoi elle est moins bonne. Les clés sont exactement les ids des mauvaises options.
- `rule` : **une ligne à retenir**, mémorisable. Exemple : « Changement de périmètre en prédictif : analyse d'impact, puis demande de changement au CCB. »

## 7. Thèmes transverses (balise `tags`)

Glisse ces thèmes de façon naturelle dans une partie des questions :
- `ia` : outils d'IA dans le projet, tableaux de bord générés par IA, éthique et biais, confidentialité des données saisies dans un outil d'IA, vérification humaine ;
- `durabilite` : exigences environnementales, ESG, empreinte carbone ;
- `valeur` : bénéfices, MVP, livraison incrémentale ;
- `conformite`, `securite-it`, `changement-org`, `env-externe` (réglementation, géopolitique, marché, technologie), `ethique` ;
- techniques : `scrum-roles`, `risk-responses`, `evm`, `tailoring`, `leadership`, `kanban`, `safe`, `contrats`, `escalade`, `gouvernance`, `backlog`, `estimation`, `metriques-agiles`, `transition`.

Seules ces balises sont acceptées par le validateur.

## 8. Points faibles du candidat (à surpondérer)

- **Rôles Scrum** : PO = quoi et priorité ; Developers = comment et capacité ; SM = processus et obstacles. Le PO n'est pas un testeur QA : il accepte selon les critères d'acceptation, et la qualité est l'affaire de toute l'équipe via la Definition of Done.
- **Réponses aux risques** :
  - menaces : escalader, éviter, transférer, atténuer, accepter (actif = réserve pour aléas ; passif = rien) ;
  - opportunités : escalader, exploiter, partager, améliorer, accepter.

  Rappels : le propriétaire du risque (risk owner) ; la solution de contournement (workaround) pour un risque non identifié qui survient ; un risque qui se produit devient un **point à traiter (issue)** à inscrire au journal des points à traiter (issue log) ; réserve pour aléas (risques connus) contre réserve de management (inconnus inconnus, hors baseline).
- **Interprétation de l'EVM** :
  - CPI = EV/AC et SPI = EV/PV : en dessous de 1, c'est défavorable ;
  - CV = EV − AC, SV = EV − PV ;
  - EAC = BAC/CPI (tendance qui se poursuit), AC + (BAC − EV) (écart ponctuel), AC + ETC ascendant (estimations initiales invalides), AC + (BAC − EV)/(CPI × SPI) (coût et délai pèsent tous deux) ;
  - ETC = EAC − AC, VAC = BAC − EAC, TCPI = (BAC − EV)/(BAC − AC).

  Privilégie l'**interprétation** et l'**action du PM** (« CPI de 0,8 : que faites-vous ? ») plutôt que le calcul pur.

## 9. Repères à jour (2026)

- Scrum Guide 2020 : « développeurs (Developers) », et non plus « équipe de développement ». L'équipe Scrum est **autogérée** (self-managing). Engagements : objectif de produit (Product Goal), objectif de sprint (Sprint Goal), Definition of Done.
- Événements Scrum : Sprint, Sprint Planning, Daily Scrum (15 min, pour les développeurs), Sprint Review, Sprint Retrospective. L'affinage du backlog (backlog refinement) est une activité continue.
- Kanban : limites de WIP, flux, temps de cycle (cycle time), délai de traversée (lead time), diagramme de flux cumulé (CFD).
- Hybride : par exemple, phases et jalons prédictifs avec un développement itératif. Gouvernance de phase (phase gates).
- Contrats : prix forfaitaire (FFP, FPIF, FP-EPA), coût remboursable (CPFF, CPIF, CPAF), temps et matériel (T&M). Le risque se répartit différemment entre acheteur et vendeur selon le type.

## 10. Format JSON — question indépendante

Fichier `content/questions/<people|process|business>/tNN.json` (NN sur 2 chiffres) :

```json
{
  "domain": "business",
  "task": 5,
  "questions": [
    {
      "id": "BUS-T05-0001",
      "version": 1,
      "domain": "business",
      "task": 5,
      "enablers": [6],
      "approach": "predictive",
      "type": "single",
      "interaction": "single",
      "difficulty": 2,
      "stem": "Vous êtes chef de projet pour la construction d'un entrepôt logistique… Que devez-vous faire en PREMIER ?",
      "options": [
        { "id": "a", "text": "…" },
        { "id": "b", "text": "…" },
        { "id": "c", "text": "…" },
        { "id": "d", "text": "…" }
      ],
      "correct": "c",
      "distractorRationale": { "a": "…", "b": "…", "d": "…" },
      "explanation": "… Domaine : Environnement commercial (Business Environment), tâche 5 : Planifier et gérer les risques.",
      "rule": "…",
      "tags": ["risk-responses"]
    }
  ]
}
```

- `id` : `PEO`, `PRO` ou `BUS`, puis `-T` et le numéro de tâche sur 2 chiffres, puis `-` et un numéro sur 4 chiffres. Dans un même fichier, numérote 0001, 0002, etc.
- `enablers` : numéros (à partir de 1) des catalyseurs de la tâche dans `eco.json`.
- Réponses multiples : `"type": "multiple"`, `"interaction": "multiple"`, `"selectCount": 2`, `"correct": ["a", "d"]`, 5 options. Termine l'énoncé par « (Choisissez 2 réponses.) ».
- Tâche ou domaine du fichier et de chaque question : identiques.

## 11. Format JSON — étude de cas

Fichier `content/cases/CASE-NNN.json` :

```json
{
  "id": "CASE-001",
  "version": 1,
  "title": "Déploiement d'un ERP dans un groupe agroalimentaire",
  "approach": "hybrid",
  "scenario": "Paragraphe 1…\n\nParagraphe 2…\n\nParagraphe 3…",
  "exhibits": [
    { "kind": "table", "title": "Registre des risques (extrait)", "columns": ["ID", "Risque", "Probabilité", "Impact", "Réponse prévue"], "rows": [["R1", "…", "Élevée", "Fort", "…"]] }
  ],
  "questions": [
    { "id": "CASE-001-Q1", "caseId": "CASE-001", "type": "case", "interaction": "single", "domain": "process", "task": 9, "enablers": [5], "approach": "hybrid", "difficulty": 2, "version": 1, "stem": "D'après le scénario et le registre, …", "options": [], "correct": "b", "distractorRationale": {}, "explanation": "…", "rule": "…", "tags": [] }
  ]
}
```

- Scénario de 250 à 450 mots, en 3 à 5 paragraphes : entreprise, projet, parties prenantes, contraintes, événements récents. Il contient plusieurs pistes exploitables par 3 à 5 questions.
- Pièces jointes au lot 1 : `table` ou `dashboard` uniquement (tuiles `{label, value, status: ok|warn|bad}`).
- Chaque question du cas porte **son propre** domaine et sa propre tâche, et s'appuie sur des détails précis du scénario. L'énoncé seul (20 à 80 mots) ne doit pas suffire : il faut lire le cas.
- Un cas couvre au moins 2 domaines.

## 12. Auto-contrôle avant de rendre

- [ ] Un expert PMP qui ne voit pas le corrigé trouverait-il **la même réponse** ? Si deux options sont défendables à égalité, réécris.
- [ ] Le distracteur le plus attirant est-il clairement moins bon **pour une raison écrite dans l'explication** ?
- [ ] L'approche (prédictive, agile ou hybride) est-elle reconnaissable dans le scénario ?
- [ ] Les identifiants, catalyseurs, `correct` et `distractorRationale` sont-ils cohérents ?
- [ ] Le JSON est-il valide (UTF-8, guillemets droits, pas de virgule finale) ?
