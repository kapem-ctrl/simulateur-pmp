import type { Blueprint } from './blueprint'
import type { DrawnItem } from './draw'
import type { Response } from './schema'

/**
 * Machine à états d'un examen blanc. Fonctions pures : l'interface affiche l'état,
 * le processus principal le sauvegarde après chaque action.
 *
 * intro → (tutorial) → question ⇄ review → break → question … → survey → finished
 */
export type Phase = 'intro' | 'tutorial' | 'question' | 'review' | 'break' | 'survey' | 'finished'

export interface ExamItem extends DrawnItem {
  /** Ordre d'affichage des options (ids), mélangé au tirage. */
  optionOrder?: string[]
}

export interface ItemState {
  response?: Response
  flagged: boolean
  struck: string[]
  /** Passages surlignés dans l'énoncé : [début, fin[ en caractères. */
  highlights: [number, number][]
  timeMs: number
  visited: boolean
}

export interface ExamState {
  version: 1
  sessionId: string
  blueprint: Blueprint
  items: ExamItem[]
  states: ItemState[]
  phase: Phase
  section: number
  index: number
  /** File de navigation quand on revoit un sous-ensemble (marquées, non répondues). */
  reviewQueue?: number[]
  elapsedMs: number
  breakElapsedMs: number
  breaks: { section: number; ms: number; skipped: boolean }[]
  startedAt?: string
  finishedAt?: string
  finishReason?: 'submitted' | 'timeout'
  survey?: { difficulty?: number; comment?: string }
}

export type ReviewFilter = 'all' | 'unanswered' | 'flagged'

export type ExamAction =
  | { type: 'openTutorial' }
  | { type: 'start'; now: string }
  | { type: 'answer'; response: Response | undefined }
  | { type: 'toggleFlag' }
  | { type: 'toggleStrike'; optionId: string }
  | { type: 'setHighlights'; ranges: [number, number][] }
  | { type: 'goto'; index: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'openReview' }
  | { type: 'reviewItems'; filter: ReviewFilter }
  | { type: 'endSection'; now: string }
  | { type: 'endBreak'; skipped?: boolean }
  | { type: 'tick'; ms: number; now: string }
  | { type: 'submitSurvey'; survey?: ExamState['survey'] }

export function createExamState(sessionId: string, blueprint: Blueprint, items: ExamItem[]): ExamState {
  return {
    version: 1,
    sessionId,
    blueprint,
    items,
    states: items.map(() => ({ flagged: false, struck: [], highlights: [], timeMs: 0, visited: false })),
    phase: 'intro',
    section: 0,
    index: 0,
    elapsedMs: 0,
    breakElapsedMs: 0,
    breaks: []
  }
}

export function sectionCount(s: ExamState): number {
  return s.items.reduce((m, it) => Math.max(m, it.section + 1), 0)
}

/** Indices [début, fin[ des questions d'une section. */
export function sectionRange(s: ExamState, section = s.section): [number, number] {
  const start = s.items.findIndex((it) => it.section === section)
  if (start < 0) return [0, 0]
  let end = start
  while (end < s.items.length && s.items[end].section === section) end++
  return [start, end]
}

export function remainingMs(s: ExamState): number {
  return Math.max(0, s.blueprint.durationMinutes * 60_000 - s.elapsedMs)
}

export function breakRemainingMs(s: ExamState): number {
  return Math.max(0, s.blueprint.breakMinutes * 60_000 - s.breakElapsedMs)
}

export function isAnswered(r: Response | undefined): boolean {
  if (!r) return false
  switch (r.kind) {
    case 'single':
      return !!r.choice
    case 'multiple':
      return r.choices.length > 0
    case 'matching':
      return Object.keys(r.pairs).length > 0
    case 'hotspot':
      return r.zones.length > 0
    case 'enhanced_matching':
      return Object.keys(r.placements).length > 0
    case 'dropdown':
      return Object.keys(r.values).length > 0
  }
}

export function isLastSection(s: ExamState): boolean {
  return s.section >= sectionCount(s) - 1
}

function patchItem(s: ExamState, patch: Partial<ItemState>): ExamState {
  const states = s.states.slice()
  states[s.index] = { ...states[s.index], ...patch }
  return { ...s, states }
}

function visit(s: ExamState, index: number): ExamState {
  const states = s.states.slice()
  states[index] = { ...states[index], visited: true }
  return { ...s, index, states }
}

function finish(s: ExamState, now: string, reason: 'submitted' | 'timeout'): ExamState {
  return { ...s, phase: 'survey', finishedAt: now, finishReason: reason, reviewQueue: undefined }
}

export function examReducer(s: ExamState, a: ExamAction): ExamState {
  if (s.phase === 'finished') return s
  const [start, end] = sectionRange(s)

  switch (a.type) {
    case 'openTutorial':
      return s.phase === 'intro' ? { ...s, phase: 'tutorial' } : s

    case 'start':
      if (s.phase !== 'intro' && s.phase !== 'tutorial') return s
      return visit({ ...s, phase: 'question', section: 0, startedAt: a.now }, sectionRange(s, 0)[0])

    case 'answer':
      if (s.phase !== 'question') return s
      return patchItem(s, { response: a.response })

    case 'toggleFlag':
      if (s.phase !== 'question') return s
      return patchItem(s, { flagged: !s.states[s.index].flagged })

    case 'toggleStrike': {
      if (s.phase !== 'question') return s
      const struck = s.states[s.index].struck
      return patchItem(s, { struck: struck.includes(a.optionId) ? struck.filter((x) => x !== a.optionId) : [...struck, a.optionId] })
    }

    case 'setHighlights':
      if (s.phase !== 'question') return s
      return patchItem(s, { highlights: a.ranges })

    case 'goto':
      // Verrouillage : impossible de sortir de la section en cours.
      if (s.phase !== 'question' && s.phase !== 'review') return s
      if (a.index < start || a.index >= end) return s
      return visit({ ...s, phase: 'question', reviewQueue: s.phase === 'review' ? undefined : s.reviewQueue }, a.index)

    case 'next': {
      if (s.phase !== 'question') return s
      if (s.reviewQueue) {
        const pos = s.reviewQueue.indexOf(s.index)
        const nextIdx = s.reviewQueue[pos + 1]
        if (nextIdx === undefined) return { ...s, phase: 'review', reviewQueue: undefined }
        return visit(s, nextIdx)
      }
      if (s.index + 1 >= end) return { ...s, phase: 'review' }
      return visit(s, s.index + 1)
    }

    case 'prev': {
      if (s.phase !== 'question') return s
      if (s.reviewQueue) {
        const pos = s.reviewQueue.indexOf(s.index)
        return pos > 0 ? visit(s, s.reviewQueue[pos - 1]) : s
      }
      return s.index > start ? visit(s, s.index - 1) : s
    }

    case 'openReview':
      if (s.phase !== 'question') return s
      return { ...s, phase: 'review', reviewQueue: undefined }

    case 'reviewItems': {
      if (s.phase !== 'review') return s
      const idx: number[] = []
      for (let i = start; i < end; i++) {
        const st = s.states[i]
        if (a.filter === 'all' || (a.filter === 'flagged' && st.flagged) || (a.filter === 'unanswered' && !isAnswered(st.response))) idx.push(i)
      }
      if (idx.length === 0) return s
      return visit({ ...s, phase: 'question', reviewQueue: a.filter === 'all' ? undefined : idx }, idx[0])
    }

    case 'endSection':
      if (s.phase !== 'review' && s.phase !== 'question') return s
      if (isLastSection(s)) return finish(s, a.now, 'submitted')
      return { ...s, phase: 'break', breakElapsedMs: 0, reviewQueue: undefined }

    case 'endBreak': {
      if (s.phase !== 'break') return s
      const nextSection = s.section + 1
      const breaks = [...s.breaks, { section: s.section, ms: s.breakElapsedMs, skipped: !!a.skipped }]
      return visit({ ...s, phase: 'question', section: nextSection, breakElapsedMs: 0, breaks }, sectionRange(s, nextSection)[0])
    }

    case 'tick': {
      if (a.ms <= 0) return s
      if (s.phase === 'break') {
        const breakElapsedMs = s.breakElapsedMs + a.ms
        const next = { ...s, breakElapsedMs }
        return breakElapsedMs >= s.blueprint.breakMinutes * 60_000 ? examReducer(next, { type: 'endBreak' }) : next
      }
      if (s.phase !== 'question' && s.phase !== 'review') return s
      const elapsedMs = s.elapsedMs + a.ms
      let next: ExamState = { ...s, elapsedMs }
      if (s.phase === 'question') {
        const states = s.states.slice()
        states[s.index] = { ...states[s.index], timeMs: states[s.index].timeMs + a.ms }
        next = { ...next, states }
      }
      if (elapsedMs >= s.blueprint.durationMinutes * 60_000) {
        return finish({ ...next, elapsedMs: s.blueprint.durationMinutes * 60_000 }, a.now, 'timeout')
      }
      return next
    }

    case 'submitSurvey':
      if (s.phase !== 'survey') return s
      return { ...s, phase: 'finished', survey: a.survey }
  }
}

export interface SectionSummary {
  total: number
  answered: number
  unanswered: number
  flagged: number
}

export function sectionSummary(s: ExamState, section = s.section): SectionSummary {
  const [start, end] = sectionRange(s, section)
  let answered = 0
  let flagged = 0
  for (let i = start; i < end; i++) {
    if (isAnswered(s.states[i].response)) answered++
    if (s.states[i].flagged) flagged++
  }
  return { total: end - start, answered, unanswered: end - start - answered, flagged }
}
