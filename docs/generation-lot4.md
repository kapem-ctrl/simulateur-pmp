# Consignes de rédaction — lot 4 (palier 600)

Tu rédiges des questions originales pour un simulateur d'examen PMP 2026 (ECO juillet 2026), en français. Projet : la racine de ce dépôt. Les chemins ci-dessous sont relatifs à cette racine.

## Étapes

1. Lis en entier `content\STYLE_GUIDE.md`. Ses règles sont obligatoires, en particulier la **section 14** (questions plus exigeantes).
2. Lis dans `content\eco.json` la tâche indiquée et ses catalyseurs (numérotés à partir de 1).
3. Lis les questions existantes de la tâche : `content\questions\<domaine>\tNN.json`, `tNN-lot3.json` et `tNN-lot4a.json`. Ne répète ni leurs situations ni leurs angles.
4. Crée le **nouveau** fichier indiqué dans ta tâche (`tNN-lot4a.json` ou `tNN-lot4b.json`), au format `{ "domain", "task", "questions": [...] }`, avec les ids indiqués.
   - Écris-le **par tranches** : la moitié au lot 4a, 8 questions à la fois au lot 4b.
   - Après chaque tranche, réécris le fichier complet et valide-le. Ainsi, un arrêt en cours de route ne fait rien perdre.
5. Depuis la racine du dépôt, lance `npx tsx scripts/bank-validate.ts --file questions/<domaine>/<ton fichier>` jusqu'à **0 erreur et 0 alerte**. Lance aussi `npx tsx scripts/length-ranks.ts questions/<domaine>/<ton fichier>` : la bonne réponse des QCM doit avoir des rangs de longueur variés (0 à 3), jamais toujours le même.
6. Relis chaque question comme un candidat qui ne voit pas le corrigé : une seule meilleure réponse, défendable par un détail de l'énoncé.

Ne modifie aucun autre fichier. Ne lance pas l'application. Si les dépendances manquent, `npm ci --ignore-scripts` suffit pour les validateurs.

## Composition (sauf indication contraire dans ta tâche)

- **Types** :
  - QCM à réponse unique (`"type": "single"`, 4 options) ;
  - réponses multiples (`"type": "multiple"`, 5 options et `selectCount` 2, ou 6 options et `selectCount` 3) ;
  - 1 question `"graphic"` (QCM sur un graphique ou un tableau ; voir section 13 du guide).
- **Bonne réponse des QCM uniques** : répartie équitablement entre a, b, c et d.
- **Difficulté** : environ 20 % en 1, 45 % en 2, 35 % en 3.
- **Catalyseurs** : couvre-les tous au fil des questions.
- **Contextes** : secteurs variés (IT, construction, santé, industrie, public, ONG, énergie, banque, logistique, pharma, retail, éducation…), sans en répéter un plus de deux fois.
- **Thèmes transverses** : glisse-en au moins deux (IA, durabilité, conformité, sécurité IT, changement organisationnel, environnement externe).

## Réponse finale (3 lignes maximum)

Le fichier, le nombre de questions par type, et le résultat du validateur.
