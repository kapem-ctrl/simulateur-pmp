# Relecture à l'aveugle par ChatGPT (questions écrites par Claude)

Ce guide sert à faire relire les questions du lot 4b par ChatGPT. Les questions sont écrites par Claude : la relecture par un autre modèle repère mieux les ambiguïtés, et elle économise les crédits Claude.

**Important :** utilise une conversation ChatGPT **normale**, en joignant un fichier. N'utilise pas Codex sur le dépôt : Codex verrait les corrigés et la relecture ne serait plus à l'aveugle.

## 1. Préparer les fichiers sur le PC (PowerShell)

```powershell
cd C:\Users\emrec\Downloads\PMP
```
```powershell
$m = "lot4b," + ((25..60 | ForEach-Object { "CASE-0$_" }) -join ",")
```
```powershell
npx tsx scripts/bank-blind-export.ts --match $m --chunk 40
```

Le script écrit des fichiers d'au plus 40 questions dans `content\.review\blind\` (`people-1.json`, `people-2.json`…, `cases-1.json`…). Il écrit aussi `content\.review\blind-keymap.json` : **ne donne jamais ce fichier à ChatGPT**, il contient la correspondance avec les corrigés.

## 2. Faire répondre ChatGPT, un fichier par conversation

Joins un fichier de `content\.review\blind\` et colle ce message :

> Tu es un chef de projet certifié PMP qui répond à des questions d'entraînement à l'examen PMP 2026, avec le mindset PMI : servant leadership, valeur, collaboration, proactivité, analyser avant d'agir, escalader seulement quand c'est justifié ; approches prédictive, agile et hybride. Le fichier joint contient des questions sans corrigé.
>
> Pour chaque question, lis l'énoncé, ainsi que la pièce jointe (« exhibit ») ou le scénario du cas s'il y en a. Refais les calculs. Réponds au format indiqué dans « answerFormat », avec les numéros d'options.
>
> Mets « ambiguous »: true seulement dans trois cas : deux options sont aussi défendables l'une que l'autre, aucune n'est correcte, ou un calcul ne tombe sur aucune option. Explique alors en une phrase dans « note ».
>
> Rends uniquement un tableau JSON, une entrée par question, dans l'ordre du fichier : [{"id": "...", "answer": <réponse>, "ambiguous": false, "note": ""}, ...]

Enregistre la réponse JSON dans `content\.review\answers\` **sous le même nom** que le fichier joint, par exemple `people-1.json`. Crée le dossier `answers` s'il n'existe pas.

## 3. Comparer au corrigé

```powershell
npm run bank:blind-check
```

Le script affiche le taux de désaccord par fichier. Le détail est dans `content\.review\disagreements.json`. Donne ce fichier à Claude, ou demande à Codex de corriger les questions listées. Une question en désaccord n'est pas forcément fausse : on la relit, puis on la reformule ou on garde le corrigé en expliquant pourquoi.
