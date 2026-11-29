import type { Blueprint } from './blueprint'
import { DOMAIN_IDS, DOMAINS, type DomainId } from './eco'
import { largestRemainder, makeRng, shuffle, splitEven, type Rng } from './rng'
import type { QuestionMeta, QuestionType } from './schema'

export interface CaseMeta {
  id: string
  questionIds: string[]
}

export interface DrawInput {
  /** Questions éligibles (actives, non signalées). */
  pool: QuestionMeta[]
  cases: CaseMeta[]
  blueprint: Blueprint
  /** Questions vues dans les 2 derniers examens blancs (évitées si possible). */
  recent?: Set<string>
  seed: number
}

export interface DrawnItem {
  qid: string
  section: number
  pretest: boolean
  caseId?: string
}

export type DrawResult =
  | { ok: true; items: DrawnItem[]; warnings: string[] }
  | { ok: false; reason: string; shortages: string[] }

/** Mix visé des types parmi les questions indépendantes (cible banque hors études de cas, renormalisée). */
const TYPE_TARGET: Partial<Record<QuestionType, number>> = {
  single: 0.59,
  multiple: 0.18,
  graphic: 0.12,
  matching: 0.03,
  enhanced_matching: 0.03,
  hotspot: 0.025,
  dropdown: 0.025
}

interface Counters {
  predictive: number
  total: number
  byType: Map<QuestionType, number>
  byTask: Map<string, number>
}

function bump<K>(m: Map<K, number>, k: K) {
  m.set(k, (m.get(k) ?? 0) + 1)
}

function scoreCandidate(c: QuestionMeta, cnt: Counters, bp: Blueprint, scoredTarget: number, recent: Set<string>, rng: Rng, typesPresent: Set<QuestionType>): number {
  let s = rng() // part aléatoire
  if (recent.has(c.id)) s -= 5
  // ratio prédictif / agile-hybride
  const predWanted = bp.predictiveShare * scoredTarget
  const predDeficit = (predWanted - cnt.predictive) / Math.max(scoredTarget, 1)
  const otherDeficit = (scoredTarget - predWanted - (cnt.total - cnt.predictive)) / Math.max(scoredTarget, 1)
  s += c.approach === 'predictive' ? predDeficit * 12 : otherDeficit * 12
  // mix des types
  const tShare = TYPE_TARGET[c.type]
  if (tShare !== undefined && typesPresent.has(c.type)) {
    const presentSum = [...typesPresent].reduce((acc, t) => acc + (TYPE_TARGET[t] ?? 0), 0) || 1
    const wanted = (tShare / presentSum) * cnt.total
    s += ((wanted - (cnt.byType.get(c.type) ?? 0)) / Math.max(cnt.total, 1)) * 4
  }
  // étaler les tâches
  s -= (cnt.byTask.get(`${c.domain}-${c.task}`) ?? 0) * 0.15
  return s
}

/**
 * Tire un examen en respectant les quotas :
 * - questions notées réparties par domaine selon les poids (33/41/26) ;
 * - au moins une question par tâche de chaque domaine quand la banque le permet ;
 * - ratio ~40 % prédictif ;
 * - mix des types de questions ;
 * - questions récentes évitées si possible ;
 * - pretest tirées en plus, réparties au hasard, jamais dans les études de cas.
 */
export function drawExam(input: DrawInput): DrawResult {
  const { pool, cases, blueprint: bp } = input
  const recent = input.recent ?? new Set<string>()
  const rng = makeRng(input.seed)
  const warnings: string[] = []
  const scoredTarget = bp.totalQuestions - bp.pretestCount
  const domainTarget = largestRemainder(scoredTarget, bp.domainWeights)

  const byId = new Map(pool.map((q) => [q.id, q]))
  const caseQuestionIds = new Set(cases.flatMap((c) => c.questionIds))

  // 1. Études de cas
  const usableCases = cases.filter((c) => c.questionIds.length > 0 && c.questionIds.every((id) => byId.has(id)))
  const caseOrder = shuffle(usableCases, rng).sort(
    (a, b) => a.questionIds.filter((id) => recent.has(id)).length - b.questionIds.filter((id) => recent.has(id)).length
  )
  const chosenCases: CaseMeta[] = []
  const caseDomainCount: Record<DomainId, number> = { people: 0, process: 0, business: 0 }
  let caseTotal = 0
  for (const c of caseOrder) {
    if (caseTotal >= bp.casesTarget - 1) break
    if (caseTotal + c.questionIds.length > bp.casesTarget + 2) continue
    const add: Record<DomainId, number> = { people: 0, process: 0, business: 0 }
    c.questionIds.forEach((id) => add[byId.get(id)!.domain]++)
    if (DOMAIN_IDS.some((d) => caseDomainCount[d] + add[d] > domainTarget[d])) continue
    chosenCases.push(c)
    caseTotal += c.questionIds.length
    DOMAIN_IDS.forEach((d) => (caseDomainCount[d] += add[d]))
  }
  if (bp.casesTarget > 0 && caseTotal === 0) warnings.push('Aucune étude de cas disponible : examen sans section de cas.')
  else if (caseTotal < bp.casesTarget - 2) warnings.push(`Seulement ${caseTotal} questions d'études de cas (cible ${bp.casesTarget}).`)

  // 2. Questions indépendantes notées
  const independent = pool.filter((q) => !caseQuestionIds.has(q.id) && q.type !== 'case')
  const typesPresent = new Set(independent.map((q) => q.type))
  const need: Record<DomainId, number> = {
    people: domainTarget.people - caseDomainCount.people,
    process: domainTarget.process - caseDomainCount.process,
    business: domainTarget.business - caseDomainCount.business
  }
  const domainPretest = largestRemainder(bp.pretestCount, bp.domainWeights)
  const shortages: string[] = []
  for (const d of DOMAIN_IDS) {
    const available = independent.filter((q) => q.domain === d).length
    if (available < need[d] + domainPretest[d]) {
      shortages.push(`${DOMAINS[d].fr} : ${available} questions disponibles, ${need[d] + domainPretest[d]} nécessaires`)
    }
  }
  if (shortages.length) {
    return { ok: false, reason: 'Banque insuffisante pour ce format d\'examen.', shortages }
  }

  const cnt: Counters = { predictive: 0, total: 0, byType: new Map(), byTask: new Map() }
  for (const c of chosenCases) {
    for (const id of c.questionIds) {
      const q = byId.get(id)!
      cnt.total++
      if (q.approach === 'predictive') cnt.predictive++
      bump(cnt.byTask, `${q.domain}-${q.task}`)
    }
  }

  const remaining = new Map<DomainId, QuestionMeta[]>(DOMAIN_IDS.map((d) => [d, shuffle(independent.filter((q) => q.domain === d), rng)]))
  const selected: QuestionMeta[] = []
  const take = (d: DomainId, q: QuestionMeta) => {
    const list = remaining.get(d)!
    list.splice(list.indexOf(q), 1)
    selected.push(q)
    cnt.total++
    if (q.approach === 'predictive') cnt.predictive++
    bump(cnt.byType, q.type)
    bump(cnt.byTask, `${q.domain}-${q.task}`)
    need[d]--
  }
  const best = (cands: QuestionMeta[]) => {
    let top: QuestionMeta | undefined
    let topScore = -Infinity
    for (const c of cands) {
      const s = scoreCandidate(c, cnt, bp, scoredTarget, recent, rng, typesPresent)
      if (s > topScore) {
        topScore = s
        top = c
      }
    }
    return top
  }

  // 2a. Couverture : une question par tâche non encore couverte
  for (const d of DOMAIN_IDS) {
    for (const t of shuffle(DOMAINS[d].tasks, rng)) {
      if (need[d] <= 0) break
      if ((cnt.byTask.get(`${d}-${t.n}`) ?? 0) > 0) continue
      const q = best(remaining.get(d)!.filter((c) => c.task === t.n))
      if (q) take(d, q)
    }
  }

  // 2b. Remplissage entrelacé des domaines
  const slots: DomainId[] = shuffle(DOMAIN_IDS.flatMap((d) => Array(Math.max(need[d], 0)).fill(d) as DomainId[]), rng)
  for (const d of slots) {
    const q = best(remaining.get(d)!)
    if (q) take(d, q)
  }

  // Couverture finale des tâches
  const uncovered = DOMAIN_IDS.flatMap((d) => DOMAINS[d].tasks.filter((t) => (cnt.byTask.get(`${d}-${t.n}`) ?? 0) === 0).map((t) => `${d}-${t.n}`))
  if (uncovered.length) warnings.push(`Tâches sans question dans cet examen : ${uncovered.join(', ')}`)

  // 3. Pretest
  const pretest: QuestionMeta[] = []
  for (const d of DOMAIN_IDS) {
    const list = remaining.get(d)!.sort((a, b) => Number(recent.has(a.id)) - Number(recent.has(b.id)))
    pretest.push(...list.slice(0, domainPretest[d]))
  }

  // 4. Assemblage des sections
  const indepItems: DrawnItem[] = shuffle(
    [...selected.map((q) => ({ qid: q.id, pretest: false })), ...pretest.map((q) => ({ qid: q.id, pretest: true }))],
    rng
  ).map((x) => ({ ...x, section: 0 }))
  const caseBlocks: DrawnItem[][] = chosenCases.map((c) => c.questionIds.map((qid) => ({ qid, section: 0, pretest: false, caseId: c.id })))

  const items: DrawnItem[] = []
  const layout = caseTotal === 0 ? 'even' : bp.layout
  if (layout === 'cases-first') {
    caseBlocks.flat().forEach((it) => items.push({ ...it, section: 0 }))
    const sizes = splitEven(indepItems.length, bp.sectionCount - 1)
    let k = 0
    sizes.forEach((size, s) => {
      for (let i = 0; i < size; i++) items.push({ ...indepItems[k++], section: s + 1 })
    })
  } else {
    const sizes = splitEven(bp.totalQuestions, bp.sectionCount)
    const perSection: DrawnItem[][] = sizes.map(() => [])
    // Chaque étude de cas va dans la section qui a le plus de place restante
    for (const block of caseBlocks) {
      let target = 0
      sizes.forEach((size, s) => {
        if (size - perSection[s].length > sizes[target] - perSection[target].length) target = s
      })
      perSection[target].push(...block)
    }
    let k = 0
    sizes.forEach((size, s) => {
      while (perSection[s].length < size && k < indepItems.length) perSection[s].push(indepItems[k++])
    })
    while (k < indepItems.length) perSection[bp.sectionCount - 1].push(indepItems[k++])
    perSection.forEach((list, s) => list.forEach((it) => items.push({ ...it, section: s })))
  }

  return { ok: true, items, warnings }
}
