/**
 * npm run bank:stats
 * Affiche la répartition de la banque par domaine, tâche, approche, type, difficulté et thème.
 */
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { loadBank } from '../src/shared/bankLoader'
import { DOMAINS, DOMAIN_IDS } from '../src/shared/eco'

const contentDir = resolve(__dirname, '..', process.env.PMP_CONTENT_DIR ?? 'content')
const config = JSON.parse(readFileSync(resolve(contentDir, 'bank.config.json'), 'utf-8'))
const bank = loadBank(contentDir, { renderableKinds: config.renderableExhibitKinds })
const qs = bank.questions
const n = qs.length || 1

const bar = (count: number, max: number) => '█'.repeat(Math.round((count / Math.max(max, 1)) * 30))
const pct = (c: number) => `${((c / n) * 100).toFixed(1).padStart(5)} %`

function table(title: string, rows: [string, number, string?][]) {
  const max = Math.max(...rows.map((r) => r[1]), 1)
  console.log(`\n${title}`)
  console.log('─'.repeat(title.length))
  for (const [label, count, target] of rows) {
    console.log(`${label.padEnd(58)} ${String(count).padStart(5)}  ${pct(count)}  ${(target ?? '').padEnd(12)} ${bar(count, max)}`)
  }
}

console.log(`Banque : ${qs.length} questions valides, ${bank.cases.length} études de cas (palier visé : ${config.palier})`)
const invalid = bank.issues.filter((i) => i.level === 'error').length
if (invalid) console.log(`⚠ ${invalid} erreur(s) de validation : lancer npm run bank:validate`)

table(
  'Domaines',
  DOMAIN_IDS.map((d) => [`${DOMAINS[d].fr} (${DOMAINS[d].en})`, qs.filter((q) => q.domain === d).length, `cible ${Math.round(DOMAINS[d].weight * 100)} %`])
)

for (const d of DOMAIN_IDS) {
  table(
    `Tâches — ${DOMAINS[d].fr}`,
    DOMAINS[d].tasks.map((t) => [
      `T${t.n} ${t.fr}`.slice(0, 58),
      qs.filter((q) => q.domain === d && q.task === t.n).length,
      `min ${config.targets.minPerTask}`
    ])
  )
}

table('Approches', [
  ['Prédictive', qs.filter((q) => q.approach === 'predictive').length, 'cible 40 %'],
  ['Agile', qs.filter((q) => q.approach === 'agile').length],
  ['Hybride', qs.filter((q) => q.approach === 'hybrid').length],
  ['Agile + hybride', qs.filter((q) => q.approach !== 'predictive').length, 'cible 60 %']
])

const TYPE_LABEL: Record<string, string> = {
  single: 'QCM réponse unique',
  multiple: 'Réponses multiples',
  case: 'Étude de cas',
  graphic: 'Graphique',
  matching: 'Appariement',
  enhanced_matching: 'Appariement amélioré',
  hotspot: 'Pointer-cliquer',
  dropdown: 'Liste déroulante'
}
const TYPE_TARGET: Record<string, string> = { single: 'cible 50 %', multiple: 'cible 15 %', case: 'cible 15 %', graphic: 'cible 10 %' }
table('Types', Object.keys(TYPE_LABEL).map((t) => [TYPE_LABEL[t], qs.filter((q) => q.type === t).length, TYPE_TARGET[t]]))

table('Difficulté', [
  ['1 — facile', qs.filter((q) => q.difficulty === 1).length, 'cible 20 %'],
  ['2 — moyen', qs.filter((q) => q.difficulty === 2).length, 'cible 50 %'],
  ['3 — difficile', qs.filter((q) => q.difficulty === 3).length, 'cible 30 %']
])

const tagCounts = new Map<string, number>()
qs.forEach((q) => q.tags.forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)))
table('Thèmes (tags)', [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).map(([t, c]) => [t, c]))

const singles = qs.filter((q) => q.interaction === 'single' && q.options.length === 4)
table(
  'Position de la bonne réponse (QCM à 4 options)',
  ['a', 'b', 'c', 'd'].map((l) => [l.toUpperCase(), singles.filter((q) => q.interaction === 'single' && q.correct === l).length, 'cible 25 %'])
)
