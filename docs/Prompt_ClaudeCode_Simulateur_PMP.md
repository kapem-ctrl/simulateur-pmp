# Prompt Claude Code — Simulateur d'examen PMP 2026 (application de bureau)

> **Avant de lancer :** crée un dossier vide (ex. `C:\Users\<toi>\Projets\simulateur-pmp`), mets dedans un sous-dossier `docs/` avec :
> - `docs/ECO_2026.pdf` → le PDF « NewPMPExaminationContentOutline2026 »
> - `docs/Journal_erreurs_PMP.md` → ton journal d'erreurs
>
> Ouvre Claude Code dans ce dossier, puis colle tout ce qui suit la ligne ci-dessous.

---

## Contexte et objectif

Je prépare la certification **PMP**, nouvelle version de l'examen (ECO juillet 2026, aligné PMBOK 8). Mon objectif est d'obtenir **au moins 75 % de manière régulière en examen blanc** avant de passer l'examen.

Construis-moi une **application de bureau** (icône sur le bureau de mon PC) qui :
1. contient une **très grande banque de questions originales**, alignée sur l'ECO 2026 ;
2. **reproduit l'examen officiel** au plus près : format, timing, pauses, types de questions, ergonomie de l'interface ;
3. **sauvegarde toute ma progression** en local et me permet de reprendre une session interrompue ;
4. m'aide à progresser : corrections détaillées selon le mindset PMI, répétition espacée sur mes erreurs, statistiques par domaine et par tâche.

La source de vérité est `docs/ECO_2026.pdf`. **Lis-le en entier avant de concevoir quoi que ce soit.** Lis aussi `docs/Journal_erreurs_PMP.md` pour repérer mes points faibles.

## Méthode de travail (obligatoire)

- Commence par le **Plan Mode** : propose une architecture, un modèle de données et un découpage en lots. **Attends ma validation** avant de coder.
- Livre de manière **incrémentale**. Chaque lot se termine par quelque chose qui fonctionne et que je peux tester.
  - **Lot 1** : moteur d'examen avec ~100 questions.
  - **Lot 2** : sauvegarde et statistiques.
  - **Lot 3** : tous les types de questions.
  - **Lot 4** : extension de la banque.
- Tiens un `PROGRESS.md` à jour (ce qui est fait, ce qui reste, les décisions prises) pour pouvoir reprendre dans une nouvelle session.
- Utilise des **sous-agents** pour générer les questions en parallèle (un sous-agent par tâche de l'ECO). Fais relire chaque lot par un **sous-agent relecteur distinct** (voir « Contrôle qualité des questions »).
- Utilise les plugins installés quand ils sont pertinents :
  - `frontend-design` pour la conception de l'interface ;
  - `ui-design-review` (`/review`, puis `/polish`) sur chaque écran terminé ;
  - `a11y-enforcer` pour l'accessibilité (contrastes, navigation au clavier) ;
  - `playwright` pour les tests de bout en bout ;
  - `code-review` avant chaque fin de lot.

## Stack technique (à confirmer dans ton plan)

- **Electron + React + TypeScript + Vite**. Stockage en **SQLite** (`better-sqlite3`) dans le dossier de données utilisateur (`app.getPath('userData')`).
- Packaging avec **electron-builder** : installeur Windows (NSIS) qui crée un **raccourci sur le bureau** et dans le menu Démarrer. Détecte mon OS et adapte si je ne suis pas sous Windows.
- Fonctionnement **100 % hors ligne**. Aucune donnée n'est envoyée en ligne.
- Tests : **Vitest** (logique : scoring, timer, répétition espacée, validation de la banque) et **Playwright** (parcours complet d'un examen blanc).
- Graphiques des questions et des statistiques : rendu **SVG** à partir de données (Recharts ou équivalent). **Aucune image externe.**
- À la fin : la commande `npm run dist` produit l'installeur. Explique-moi en 3 lignes comment l'installer.

## Format officiel à reproduire (extrait de l'ECO 2026, à vérifier dans le PDF)

| Élément | Valeur |
|---|---|
| Nombre de questions | **180** = 170 notées + **10 pretest non notées**, placées au hasard et non identifiables pendant l'examen |
| Durée | **240 minutes** |
| Pauses | **2 pauses de 10 min**. La 1ʳᵉ suit la **section des études de cas**, la 2ᵉ tombe à peu près **au milieu de la partie des questions indépendantes** |
| Verrouillage | Après avoir revu ses réponses et lancé une pause, **on ne peut plus revenir** sur la section précédente |
| Domaines | **People 33 %**, **Process 41 %**, **Business Environment 26 %** (26 tâches : 8 + 10 + 8) |
| Approches | ~**40 % prédictif**, ~**60 % agile/adaptatif + hybride**, réparties dans les 3 domaines |
| Avant et après | Tutoriel optionnel avant l'examen, enquête optionnelle après, **hors chrono** |

**Types de questions à implémenter (les 8 de l'ECO) :**
1. **Case / Scenario** (nouveau) : un scénario détaillé, éventuellement avec graphiques ou documents, suivi d'une **série de 3 à 5 questions** liées.
2. **Graphic-based** (nouveau) : interprétation d'un graphique, d'un diagramme ou d'un tableau (burndown, burnup, CFD, courbe en S EVM, matrice probabilité/impact, Gantt, tableau de bord, Kanban…).
3. **QCM à réponse unique** (4 options).
4. **Réponses multiples** : « Choisissez 2 (ou 3) réponses ». Notation **tout ou rien**.
5. **Matching** : glisser des éléments de la colonne 1 vers la colonne 2, en correspondance avec la colonne 3.
6. **Enhanced matching** : drag-and-drop sur un schéma ou un graphique.
7. **Point and click (hotspot)** : cliquer sur la bonne zone d'un schéma SVG, avec des zones invisibles définies dans les données.
8. **Liste déroulante** : choisir la bonne réponse dans un menu déroulant intégré à une phrase ou à un tableau.

**Points à paramétrer (non publiés par PMI) :** le nombre de questions de la section études de cas. Mets une valeur par défaut configurable (par exemple 4 cas × 4 à 5 questions ≈ 18 questions), signale-la comme estimation dans l'interface et dans `PROGRESS.md`. Même chose pour la répartition exacte des types de questions.

## Mode « Examen blanc officiel » (la fonctionnalité la plus importante)

- Écran d'accueil, puis tutoriel optionnel, puis examen chronométré de 240 min. Le chrono affiche le temps restant en continu et peut être masqué.
- **Barre d'outils façon centre d'examen**, sobre, sans logo ni marque PMI ou Pearson :
  - marquer pour révision (drapeau) ;
  - barrer une option (clic droit ou bouton) ;
  - surligner du texte dans l'énoncé ;
  - calculatrice ;
  - navigation Précédent / Suivant ;
  - **écran de révision de section** (répondues, non répondues, marquées), avec filtres.
- **Écran de pause** avec compte à rebours de 10 min, et possibilité de reprendre plus tôt ou de sauter la pause. Avant la pause, un avertissement explicite : on ne pourra plus revenir en arrière.
- Les 10 questions pretest sont tirées au hasard et exclues du score, puis révélées dans le rapport final.
- **Tirage respectant les quotas** : % par domaine, couverture de **toutes les tâches** de chaque domaine (exigence de l'ECO), ratio 40/60 prédictif/agile-hybride, mix des types de questions. Pas de question déjà vue dans les 2 derniers examens blancs si la banque le permet.
- **Sauvegarde automatique à chaque réponse.** Si je ferme l'application ou si le PC plante, je reprends exactement où j'étais, chrono compris (le temps écoulé hors application n'est pas décompté).
- **Rapport de résultats inspiré du rapport officiel** :
  - niveau par domaine sur 4 bandes : *Above Target / Target / Below Target / Needs Improvement* (seuils internes à afficher comme estimation, car PMI ne publie pas de note de passage) ;
  - en plus, mon **% global** et mon **% par domaine, par tâche, par approche et par type de question** ;
  - le temps moyen par question et les questions sur lesquelles j'ai dépassé ~1 min 20 (240 min / 180 questions) ;
  - un indicateur **« Prêt pour l'examen »** : ≥ 75 % sur au moins 2 examens blancs complets consécutifs, et aucun domaine en *Below Target*.
- Ensuite, un mode correction : chaque question avec ma réponse, la bonne réponse et l'explication complète.

## Autres modes

- **Mini-examen** : 60 questions en 80 min (même ratio), avec 1 pause. Pour les jours où j'ai moins de temps.
- **Entraînement ciblé** : filtres par domaine, tâche ECO, approche, type de question, difficulté, et « jamais vues » / « ratées » / « marquées ». La correction s'affiche **immédiatement** après chaque réponse.
- **Révision des erreurs** en **répétition espacée** (Leitner ou SM-2) : chaque question ratée revient jusqu'à ce que je la réussisse plusieurs fois d'affilée.
- **Séries de calculs EVM** : CPI, SPI, CV, SV, EAC (4 variantes et quand utiliser chacune), ETC, VAC, TCPI, EMV. Les valeurs sont générées aléatoirement à chaque série, avec le corrigé pas à pas. *(La nouvelle version de l'examen contient peu de calculs et privilégie l'interprétation : fais donc aussi des questions « que signifie ce CPI de 0,8 et que fait le PM ? ».)*
- **Mode Scrum/agile** : rôles, événements, artefacts, engagements (Product Goal, Sprint Goal, DoD), Kanban, métriques agiles, SAFe/hybride de base.

## Banque de questions

**Volume visé :** **1 500 questions au minimum**, construites par paliers : 150 au lot 1, puis 600, puis 1 500 et plus. Ajoute un script `npm run bank:stats` qui affiche la répartition actuelle par domaine, tâche, approche, type et difficulté, pour que je voie la couverture.

**Répartition cible :**
- **Domaines :** 33 / 41 / 26 %. Chacune des **26 tâches** doit avoir au moins 40 questions.
- **Approches :** 40 % prédictif, 60 % agile + hybride.
- **Types :** environ 50 % QCM unique, 15 % réponses multiples, 10 % graphiques, 15 % questions rattachées à des études de cas (**au moins 60 études de cas**), 10 % matching / enhanced matching / hotspot / liste déroulante.
- **Difficulté :** 20 % facile, 50 % moyen, 30 % difficile. Les difficiles ont deux bonnes réponses plausibles et une seule qui est la plus PMI.
- **Thèmes transverses de l'ECO 2026 à intégrer :** **IA** (outils d'IA dans le projet, tableaux de bord générés par IA, éthique et biais), **durabilité**, **valeur et bénéfices**, conformité, sécurité IT, changement organisationnel, environnement externe (réglementation, géopolitique, marché).
- **Surpondère mes points faibles**, d'après le journal d'erreurs :
  - les rôles Scrum : PO = quoi/priorité, équipe = comment/capacité, SM = processus/obstacles, différence entre PO et QA ;
  - les stratégies de réponse aux risques, menaces et opportunités (transférer, atténuer, éviter, accepter, exploiter, améliorer, partager, escalader) ;
  - l'interprétation de l'EVM.

**Règles de rédaction (style examen 2026) :**
- **Toutes les questions sont originales.** Ne reproduis et ne paraphrase de près **aucune** question de PMI, du PMBOK ou de banques commerciales. Inspire-toi seulement des tâches et enablers de l'ECO.
- Questions à **scénario réaliste** (« Vous êtes chef de projet… »), 60 à 150 mots, avec un contexte métier varié : IT, ERP, construction, santé, industrie, public, ONG, startup.
- Une seule réponse **la meilleure**. Des distracteurs **plausibles** : actions légitimes mais mal ordonnées, escalade prématurée, contrôle ou blâme, action unilatérale.
- Mindset PMI appliqué :
  - PM leader-serviteur ;
  - traiter la cause racine et agir de façon proactive ;
  - parler d'abord aux personnes concernées ;
  - escalader seulement au-delà de son seuil d'autorité ;
  - suivre le processus de contrôle des changements en prédictif, le backlog et le PO en agile ;
  - viser la valeur ;
  - adapter l'approche au contexte (tailoring).
- **Langue :** français, avec le terme anglais officiel entre parenthèses à la première occurrence des termes clés (ex. « registre des risques (risk register) »). Prévois dans le schéma un champ `en` optionnel pour une version anglaise ultérieure, avec un bouton bascule FR/EN comme à l'examen.
- **Chaque question doit avoir une explication** contenant :
  1. la bonne réponse et le raisonnement selon le mindset PMI ;
  2. **pourquoi chaque distracteur est faux** ;
  3. le **domaine et la tâche ECO** (ex. « Business Environment, tâche 5 : Plan and manage risk ») ;
  4. une règle à retenir en une ligne.

**Format de stockage :**
- Fichiers JSON dans `content/questions/<domaine>/<tache>.json` et `content/cases/*.json`, versionnés, importés dans SQLite au démarrage.
- **Schéma JSON strict**, validé par Zod, avec : `id`, `domain`, `task`, `enablers`, `approach`, `type`, `difficulty`, `stem`, `options`/`pairs`/`hotspots`/`dropdowns`, `correct`, `explanation`, `distractorRationale`, `rule`, `tags`, `caseId?`, `chart?` (données du graphique), `version`.

## Contrôle qualité des questions (obligatoire)

1. Script `npm run bank:validate` qui vérifie :
   - la conformité au schéma ;
   - l'absence de doublons et de quasi-doublons (similarité de texte) ;
   - le respect des quotas ;
   - qu'il y a exactement 1 bonne réponse en QCM unique, et autant que demandé en réponses multiples ;
   - que les zones de hotspot sont valides ;
   - que les graphiques s'affichent.
2. **Relecture par un sous-agent distinct de celui qui a rédigé la question.** Il répond à chaque question **sans voir le corrigé**. Si sa réponse diffère, ou si deux options sont défendables, la question est réécrite ou supprimée. Consigne le taux de désaccord par lot dans `PROGRESS.md`.
3. La position de la bonne réponse est répartie au hasard (A/B/C/D équilibrés) et les options sont **mélangées à l'affichage**.
4. Bouton **« Signaler cette question »** dans l'application : je peux noter une question douteuse, avec un commentaire. Elle sort du tirage d'examen jusqu'à révision. Un export de ces signalements est disponible pour que tu les corriges.

## Sauvegarde et suivi de progression

- Tout est enregistré en SQLite :
  - chaque tentative (question, réponse, juste/faux, temps passé, marquée ou non, mode) ;
  - chaque examen blanc (score, détail, durée) ;
  - l'état de la répétition espacée ;
  - les signalements ;
  - les réglages.
- **Sauvegarde automatique à chaque action**, plus une **copie de sécurité quotidienne** (7 dernières conservées) et un **export/import** JSON manuel, pour changer de PC.
- **Tableau de bord** :
  - courbe de mes scores aux examens blancs avec la ligne d'objectif à 75 % ;
  - carte de chaleur par tâche ECO (26 cases) ;
  - % par approche et par type de question ;
  - questions vues / restantes ;
  - série de jours d'étude ;
  - temps d'étude cumulé ;
  - indicateur « Prêt / Pas encore prêt » avec la raison.
- **Export de mon journal d'erreurs** au format Markdown, avec exactement les colonnes de `docs/Journal_erreurs_PMP.md` (#, Date, Domaine/Thème, Question (résumé), Mon erreur, Bonne réponse & règle à retenir), pour que je puisse le coller dans mon projet Claude.

## Interface

- Sobre et professionnelle, **lisible pendant 4 heures** :
  - texte de 16 px minimum, réglable ;
  - **thème clair et thème sombre** ;
  - contraste conforme WCAG AA ;
  - **toute l'application est utilisable au clavier** (A/B/C/D pour répondre, F pour marquer, flèches pour naviguer).
- En mode examen : rien qui distrait. Pas de correction, pas de score avant la fin.
- États prévus partout : chargement, vide (« aucune erreur à réviser »), erreur.
- Passe `/review` puis `/polish` (ui-design-review) et `a11y-enforcer` sur chaque écran avant de le déclarer terminé.

## Définition de « terminé »

- [ ] `npm run dist` produit un installeur qui crée le raccourci sur le bureau. L'application démarre hors ligne.
- [ ] Un examen blanc complet de 180 questions est faisable de bout en bout : sections, 2 pauses, verrouillage, révision, rapport par domaine. Un test Playwright couvre ce parcours en mode accéléré.
- [ ] Fermer l'application en plein examen, puis la rouvrir, reprend au bon endroit.
- [ ] Les 8 types de questions fonctionnent (souris + clavier).
- [ ] `bank:validate` passe sans erreur. `bank:stats` montre que les quotas sont respectés et que chaque tâche a au moins 40 questions.
- [ ] Tests Vitest au vert : scoring, quotas de tirage, timer et pauses, répétition espacée.
- [ ] `PROGRESS.md` et un `README.md` (installation, mise à jour de la banque, sauvegarde/restauration) sont à jour.

Commence par lire les deux documents de `docs/`, puis présente-moi ton plan.
