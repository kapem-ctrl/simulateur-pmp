import { slowThresholdMs } from './blueprint'
import { DOMAIN_IDS, type DomainId } from './eco'
import type { ExamItem, ItemState } from './examEngine'
import type { Approach, Question, Response } from './schema'

/* ------------------------------------------------------------------ */
/* Correction d'une réponse (tout ou rien)                             */
/* ------------------------------------------------------------------ */

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

const sameRecord = (a: Record<string, string | number>, b: Record<string, string | number>) => {
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  return ka.length === kb.length && ka.every((k) => a[k] === b[k])
}

export function isCorrect(q: Question, r: Response | undefined): boolean {
  if (!r) return false
  switch (q.interaction) {
    case 'single':
      return r.kind === 'single' && r.choice === q.correct
    case 'multiple':
      return r.kind === 'multiple' && sameSet(r.choices, q.correct)
    case 'matching':
      return r.kind === 'matching' && sameRecord(r.pairs, q.correct)
    case 'hotspot':
      return r.kind === 'hotspot' && sameSet(r.zones, q.correct)
    case 'enhanced_matching':
      return r.kind === 'enhanced_matching' && sameRecord(r.placements, q.correct)
    case 'dropdown':
      return r.kind === 'dropdown' && q.blanks.every((b) => r.values[b.id] === b.correct)
  }
}

/* ------------------------------------------------------------------ */
/* Bandes de performance (estimations : PMI ne publie pas ses seuils)  */
/* ------------------------------------------------------------------ */

export type Band = 'above' | 'target' | 'below' | 'needs'

export const BAND_LABEL: Record<Band, string> = {
  above: 'Above Target',
  target: 'Target',
  below: 'Below Target',
  needs: 'Needs Improvement'
}

export interface BandThresholds {
  /** % minimum pour Above Target. */
  above: number
  /** % minimum pour Target. */
  target: number
  /** % minimum pour Below Target (en dessous : Needs Improvement). */
  below: number
}

export const DEFAULT_BANDS: BandThresholds = { above: 80, target: 70, below: 55 }

export function bandFor(pct: number, t: BandThresholds = DEFAULT_BANDS): Band {
  if (pct >= t.above) return 'above'
  if (pct >= t.target) return 'target'
  if (pct >= t.below) return 'below'
  return 'needs'
}

/* ------------------------------------------------------------------ */
/* Score d'un examen                                                   */
/* ------------------------------------------------------------------ */

export interface ScoreLine {
  total: number
  correct: number
  pct: number
}

const line = (): ScoreLine => ({ total: 0, correct: 0, pct: 0 })
const add = (l: ScoreLine, ok: boolean) => {
  l.total++
  if (ok) l.correct++
}
const finalize = (l: ScoreLine) => {
  l.pct = l.total ? Math.round((l.correct / l.total) * 1000) / 10 : 0
}

export interface ItemResult {
  index: number
  qid: string
  pretest: boolean
  answered: boolean
  correct: boolean
  timeMs: number
  flagged: boolean
}

export interface ExamScore {
  scored: ScoreLine
  byDomain: Record<DomainId, ScoreLine & { band: Band }>
  byTask: Record<string, ScoreLine>
  byApproach: Record<Approach, ScoreLine>
  byType: Record<string, ScoreLine>
  byDifficulty: Record<string, ScoreLine>
  items: ItemResult[]
  pretest: { qid: string; correct: boolean }[]
  timing: { totalMs: number; avgMs: number; thresholdMs: number; slow: { qid: string; index: number; ms: number }[] }
  unanswered: number
  bands: BandThresholds
}

export function scoreExam(
  items: ExamItem[],
  states: ItemState[],
  questions: Map<string, Question>,
  blueprint: Parameters<typeof slowThresholdMs>[0],
  bands: BandThresholds = DEFAULT_BANDS
): ExamScore {
  const scored = line()
  const byDomain = Object.fromEntries(DOMAIN_IDS.map((d) => [d, { ...line(), band: 'needs' as Band }])) as ExamScore['byDomain']
  const byTask: Record<string, ScoreLine> = {}
  const byApproach = { predictive: line(), agile: line(), hybrid: line() } as Record<Approach, ScoreLine>
  const byType: Record<string, ScoreLine> = {}
  const byDifficulty: Record<string, ScoreLine> = {}
  const results: ItemResult[] = []
  const pretest: ExamScore['pretest'] = []
  const thresholdMs = slowThresholdMs(blueprint)
  let totalMs = 0
  let unanswered = 0

  items.forEach((it, index) => {
    const st = states[index]
    const q = questions.get(it.qid)
    const answered = !!st.response
    const ok = q ? isCorrect(q, st.response) : false
    totalMs += st.timeMs
    results.push({ index, qid: it.qid, pretest: it.pretest, answered, correct: ok, timeMs: st.timeMs, flagged: st.flagged })
    if (it.pretest) {
      pretest.push({ qid: it.qid, correct: ok })
      return
    }
    if (!answered) unanswered++
    if (!q) return
    add(scored, ok)
    add(byDomain[q.domain], ok)
    add((byTask[`${q.domain}-${q.task}`] ??= line()), ok)
    add(byApproach[q.approach], ok)
    add((byType[q.type] ??= line()), ok)
    add((byDifficulty[String(q.difficulty)] ??= line()), ok)
  })

  finalize(scored)
  DOMAIN_IDS.forEach((d) => {
    finalize(byDomain[d])
    byDomain[d].band = bandFor(byDomain[d].pct, bands)
  })
  ;[...Object.values(byTask), ...Object.values(byApproach), ...Object.values(byType), ...Object.values(byDifficulty)].forEach(finalize)

  const slow = results.filter((r) => r.timeMs > thresholdMs).map((r) => ({ qid: r.qid, index: r.index, ms: r.timeMs }))
  return {
    scored,
    byDomain,
    byTask,
    byApproach,
    byType,
    byDifficulty,
    items: results,
    pretest,
    timing: { totalMs, avgMs: items.length ? totalMs / items.length : 0, thresholdMs, slow },
    unanswered,
    bands
  }
}

/* ------------------------------------------------------------------ */
/* Indicateur « Prêt pour l'examen »                                   */
/* ------------------------------------------------------------------ */

export interface ExamHistoryEntry {
  mode: 'full' | 'mini'
  pct: number
  domainBands: Band[]
  finishedAt: string
}

export const READY_PCT = 75

const fr = (n: number) => `${String(n).replace('.', ',')} %`

/**
 * Prêt = au moins 2 examens blancs complets consécutifs (les 2 derniers) à ≥ 75 %,
 * sans aucun domaine en Below Target ni Needs Improvement.
 */
export function readiness(history: ExamHistoryEntry[]): { ready: boolean; reason: string } {
  const full = history.filter((h) => h.mode === 'full').sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
  if (full.length < 2) {
    return { ready: false, reason: `${full.length} examen blanc complet terminé ; il en faut au moins 2 consécutifs à ${READY_PCT} % ou plus.` }
  }
  const last2 = full.slice(-2)
  const low = last2.filter((h) => h.pct < READY_PCT)
  if (low.length) {
    return { ready: false, reason: `Derniers examens complets : ${last2.map((h) => fr(h.pct)).join(' puis ')}. Objectif : ${READY_PCT} % sur les deux.` }
  }
  const weak = last2.some((h) => h.domainBands.some((b) => b === 'below' || b === 'needs'))
  if (weak) return { ready: false, reason: 'Score global atteint, mais au moins un domaine est sous la cible (Below Target ou Needs Improvement).' }
  return { ready: true, reason: `Deux examens complets consécutifs à ${last2.map((h) => fr(h.pct)).join(' et ')}, tous les domaines au moins en Target.` }
}
