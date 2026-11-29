/**
 * npm run bank:validate [-- --file questions/process/t05.json] [--no-warnings]
 *
 * Vérifie le schéma, la cohérence de chaque question, les doublons et quasi-doublons,
 * l'équilibre des positions de bonne réponse et les quotas du palier (content/bank.config.json).
 * Code de sortie 1 s'il y a au moins une erreur.
 */
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { loadBank } from '../src/shared/bankLoader'
import { jaccard, shingles, NEAR_DUP_ERROR, NEAR_DUP_WARNING, type Issue } from '../src/shared/bankChecks'
import { DOMAIN_IDS, ECO, taskKey, allTaskKeys } from '../src/shared/eco'

const args = process.argv.slice(2)
const fileFilter = args.includes('--file') ? args[args.indexOf('--file') + 1]?.replace(/\\/g, '/') : undefined
const showWarnings = !args.includes('--no-warnings')
const contentDir = resolve(__dirname, '..', process.env.PMP_CONTENT_DIR ?? 'content')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const T = config.targets

const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const issues: Issue[] = [...bank.issues]
const pct = (x: number) => `${(x * 100).toFixed(1)} %`

// --- Quasi-doublons ---------------------------------------------------
const sh = bank.questions.map((q) => ({ q, s: shingles(q.stem + ' ' + ('options' in q ? q.options.map((o) => o.text).join(' ') : '')) }))
for (let i = 0; i < sh.length; i++) {
  for (let j = i + 1; j < sh.length; j++) {
    const sim = jaccard(sh[i].s, sh[j].s)
    if (sim >= NEAR_DUP_WARNING) {
      issues.push({
        level: sim >= NEAR_DUP_ERROR ? 'error' : 'warning',
        id: sh[j].q.id,
        file: bank.sourceOf[sh[j].q.id],
        message: `quasi-doublon de ${sh[i].q.id} (similarité ${sim.toFixed(2)})`
      })
    }
  }
}

// --- Contrôles globaux (uniquement sur la banque entière) -------------
if (!fileFilter) {
  const qs = bank.questions
  const n = qs.length
  const global = (level: Issue['level'], message: string) => issues.push({ level, message: `[banque] ${message}` })

  if (n < T.total) global('error', `${n} questions valides, ${T.total} attendues pour le palier ${config.palier}`)

  for (const d of DOMAIN_IDS) {
    const share = qs.filter((q) => q.domain === d).length / Math.max(n, 1)
    const target = T.domainShare[d]
    if (Math.abs(share - target) > T.domainTolerance) {
      global('error', `domaine ${d} : ${pct(share)} (cible ${pct(target)} ± ${pct(T.domainTolerance)})`)
    }
  }

  const pred = qs.filter((q) => q.approach === 'predictive').length / Math.max(n, 1)
  if (Math.abs(pred - T.predictiveShare) > T.predictiveTolerance) {
    global('error', `prédictif : ${pct(pred)} (cible ${pct(T.predictiveShare)} ± ${pct(T.predictiveTolerance)})`)
  }

  for (const [lvl, target] of Object.entries(T.difficultyShare) as [string, number][]) {
    const share = qs.filter((q) => String(q.difficulty) === lvl).length / Math.max(n, 1)
    if (Math.abs(share - target) > T.difficultyTolerance) {
      global('error', `difficulté ${lvl} : ${pct(share)} (cible ${pct(target)} ± ${pct(T.difficultyTolerance)})`)
    }
  }

  const perTask = new Map<string, number>(allTaskKeys().map((k) => [k, 0]))
  qs.forEach((q) => perTask.set(taskKey(q.domain, q.task), (perTask.get(taskKey(q.domain, q.task)) ?? 0) + 1))
  for (const [k, c] of perTask) {
    if (c < T.minPerTask) global('error', `tâche ${k} : ${c} question(s), minimum ${T.minPerTask}`)
  }

  for (const [type, min] of Object.entries((T.typeMin ?? {}) as Record<string, number>)) {
    const c = qs.filter((q) => q.type === type).length
    if (c < min) global('error', `type ${type} : ${c} question(s), minimum ${min}`)
  }

  if (bank.cases.length < T.minCases) global('error', `${bank.cases.length} études de cas, minimum ${T.minCases}`)

  // Équilibre des positions (QCM unique à 4 options)
  const singles = qs.filter((q) => q.interaction === 'single' && q.options.length === 4)
  // Biais de longueur : rang de la bonne réponse parmi les options triées par longueur (0 = la plus longue)
  const ranked = qs.filter((q) => q.interaction === 'single' && q.options.length === 4)
  if (ranked.length >= 40) {
    const counts = [0, 0, 0, 0]
    for (const q of ranked) {
      if (q.interaction !== 'single') continue
      const sorted = [...q.options].sort((x, y) => y.text.length - x.text.length)
      counts[sorted.findIndex((o) => o.id === q.correct)]++
    }
    const labels = ['la plus longue', 'la 2e plus longue', 'la 3e plus longue', 'la plus courte']
    counts.forEach((c, r) => {
      const share = c / ranked.length
      if (share > T.lengthRankMax) {
        global('error', `bonne réponse = ${labels[r]} dans ${pct(share)} des QCM (maximum ${pct(T.lengthRankMax)}, hasard ≈ 25 %)`)
      }
    })
  }

  if (singles.length >= 40) {
    for (const letter of ['a', 'b', 'c', 'd']) {
      const share = singles.filter((q) => q.interaction === 'single' && q.correct === letter).length / singles.length
      if (Math.abs(share - 0.25) > T.answerPositionTolerance) {
        global('error', `bonne réponse en « ${letter} » : ${pct(share)} des QCM (25 % ± ${pct(T.answerPositionTolerance)})`)
      }
    }
  }
}

// --- Affichage --------------------------------------------------------
const shown = issues.filter((i) => (!fileFilter || i.file?.replace(/\\/g, '/') === fileFilter) && (showWarnings || i.level === 'error'))
const errors = shown.filter((i) => i.level === 'error')
const warnings = shown.filter((i) => i.level === 'warning')

for (const i of [...errors, ...warnings]) {
  const tag = i.level === 'error' ? 'ERREUR ' : 'alerte '
  console.log(`${tag} ${i.file ?? ''}${i.id ? ` ${i.id}` : ''} — ${i.message}`)
}

const scope = fileFilter ? `fichier ${fileFilter}` : `banque (${bank.questions.length} questions valides, ${bank.cases.length} cas, ECO ${ECO.domains.length} domaines)`
console.log(`\n${scope} : ${errors.length} erreur(s), ${warnings.length} alerte(s).`)
process.exit(errors.length > 0 ? 1 : 0)
