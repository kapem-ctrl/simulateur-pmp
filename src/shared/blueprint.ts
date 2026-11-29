import type { DomainId } from './eco'

/**
 * Disposition des sections.
 * - "cases-first" : section 1 = études de cas, puis les questions indépendantes en (n-1) sections.
 *   C'est le préréglage décrit dans le cahier des charges. L'ECO ne le confirme pas : estimation.
 * - "even" : sections de taille égale, études de cas réparties entre les sections.
 */
export type Layout = 'cases-first' | 'even'

export type ExamMode = 'full' | 'mini'

export interface Blueprint {
  mode: ExamMode
  label: string
  totalQuestions: number
  pretestCount: number
  durationMinutes: number
  sectionCount: number
  breakMinutes: number
  layout: Layout
  /** Nombre visé de questions d'études de cas (approximatif : les cas ont 3 à 5 questions). */
  casesTarget: number
  domainWeights: Record<DomainId, number>
  predictiveShare: number
}

export const DOMAIN_WEIGHTS: Record<DomainId, number> = { people: 0.33, process: 0.41, business: 0.26 }

/** Format officiel (ECO 2026) : 180 questions, 170 notées, 10 pretest, 240 min, 2 pauses de 10 min. */
export const FULL_EXAM: Blueprint = {
  mode: 'full',
  label: 'Examen blanc complet',
  totalQuestions: 180,
  pretestCount: 10,
  durationMinutes: 240,
  sectionCount: 3,
  breakMinutes: 10,
  layout: 'cases-first',
  casesTarget: 18,
  domainWeights: DOMAIN_WEIGHTS,
  predictiveShare: 0.4
}

/** Mini-examen : 60 questions en 80 min, une pause, même répartition. */
export const MINI_EXAM: Blueprint = {
  mode: 'mini',
  label: 'Mini-examen',
  totalQuestions: 60,
  pretestCount: 0,
  durationMinutes: 80,
  sectionCount: 2,
  breakMinutes: 10,
  layout: 'even',
  casesTarget: 8,
  domainWeights: DOMAIN_WEIGHTS,
  predictiveShare: 0.4
}

/** Réglages modifiables par l'utilisateur (les valeurs non publiées par PMI sont des estimations). */
export interface ExamSettings {
  layout: Layout
  casesTarget: number
}

export const DEFAULT_EXAM_SETTINGS: ExamSettings = { layout: 'cases-first', casesTarget: 18 }

export function blueprintFor(mode: ExamMode, settings: ExamSettings = DEFAULT_EXAM_SETTINGS): Blueprint {
  if (mode === 'mini') return MINI_EXAM
  return { ...FULL_EXAM, layout: settings.layout, casesTarget: settings.casesTarget }
}

/** Seuil « question lente » : temps moyen disponible par question (240 min / 180 = 80 s). */
export function slowThresholdMs(bp: Blueprint): number {
  return (bp.durationMinutes * 60_000) / bp.totalQuestions
}
