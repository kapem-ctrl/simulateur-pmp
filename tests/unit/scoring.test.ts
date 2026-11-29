import { describe, expect, it } from 'vitest'
import { FULL_EXAM } from '@shared/blueprint'
import { createExamState, type ExamItem } from '@shared/examEngine'
import { makeFixtureBank } from '@shared/fixtureBank'
import { bandFor, isCorrect, readiness, scoreExam, type ExamHistoryEntry } from '@shared/scoring'
import type { Question } from '@shared/schema'

const bank = makeFixtureBank(6, 0)
const single = bank.questions.find((q) => q.interaction === 'single')! as Extract<Question, { interaction: 'single' }>
const multiple = bank.questions.find((q) => q.interaction === 'multiple')! as Extract<Question, { interaction: 'multiple' }>

describe('correction', () => {
  it('QCM unique', () => {
    expect(isCorrect(single, { kind: 'single', choice: single.correct })).toBe(true)
    expect(isCorrect(single, { kind: 'single', choice: single.correct === 'a' ? 'b' : 'a' })).toBe(false)
    expect(isCorrect(single, undefined)).toBe(false)
  })

  it('réponses multiples : tout ou rien, ordre indifférent', () => {
    expect(isCorrect(multiple, { kind: 'multiple', choices: ['c', 'a'] })).toBe(true)
    expect(isCorrect(multiple, { kind: 'multiple', choices: ['a'] })).toBe(false)
    expect(isCorrect(multiple, { kind: 'multiple', choices: ['a', 'b'] })).toBe(false)
    expect(isCorrect(multiple, { kind: 'multiple', choices: ['a', 'c', 'd'] })).toBe(false)
  })
})

describe('score d\'examen', () => {
  const qs = bank.questions.slice(0, 12)
  const map = new Map(qs.map((q) => [q.id, q]))
  const items: ExamItem[] = qs.map((q, i) => ({ qid: q.id, section: 0, pretest: i === 0 }))
  const st = createExamState('x', FULL_EXAM, items)
  // réponses justes sur les 6 premières, fausses ensuite
  qs.forEach((q, i) => {
    st.states[i].timeMs = i === 3 ? 120_000 : 30_000
    if (q.interaction === 'single') st.states[i].response = { kind: 'single', choice: i < 6 ? q.correct : q.correct === 'a' ? 'b' : 'a' }
    if (q.interaction === 'multiple') st.states[i].response = { kind: 'multiple', choices: i < 6 ? q.correct : ['b'] }
  })
  const score = scoreExam(items, st.states, map, FULL_EXAM)

  it('exclut les pretest du score et les révèle à part', () => {
    expect(score.scored.total).toBe(11)
    expect(score.scored.correct).toBe(5)
    expect(score.pretest).toEqual([{ qid: qs[0].id, correct: true }])
  })

  it('détaille par domaine, tâche, approche, type et difficulté', () => {
    const sum = (o: Record<string, { total: number }>) => Object.values(o).reduce((s, l) => s + l.total, 0)
    expect(sum(score.byDomain)).toBe(11)
    expect(sum(score.byTask)).toBe(11)
    expect(sum(score.byApproach)).toBe(11)
    expect(sum(score.byType)).toBe(11)
    expect(sum(score.byDifficulty)).toBe(11)
  })

  it('repère les questions au-delà de 80 s', () => {
    expect(score.timing.thresholdMs).toBe(80_000)
    expect(score.timing.slow.map((s) => s.index)).toEqual([3])
  })
})

describe('bandes et indicateur Prêt', () => {
  it('classe selon les seuils par défaut', () => {
    expect(bandFor(85)).toBe('above')
    expect(bandFor(72)).toBe('target')
    expect(bandFor(60)).toBe('below')
    expect(bandFor(40)).toBe('needs')
  })

  const h = (pct: number, bands: ExamHistoryEntry['domainBands'], day: number, mode: 'full' | 'mini' = 'full'): ExamHistoryEntry => ({
    mode,
    pct,
    domainBands: bands,
    finishedAt: `2026-12-${String(day).padStart(2, '0')}`
  })

  it('exige 2 examens complets consécutifs à 75 % et aucun domaine sous la cible', () => {
    expect(readiness([h(80, ['target', 'target', 'target'], 1)]).ready).toBe(false)
    expect(readiness([h(80, ['target', 'above', 'target'], 1), h(77, ['target', 'target', 'above'], 2)]).ready).toBe(true)
    expect(readiness([h(80, ['target', 'above', 'target'], 1), h(74, ['target', 'target', 'above'], 2)]).ready).toBe(false)
    expect(readiness([h(80, ['target', 'above', 'target'], 1), h(78, ['below', 'target', 'above'], 2)]).ready).toBe(false)
    // un mini-examen ne compte pas
    expect(readiness([h(80, ['target', 'above', 'target'], 1), h(90, ['above', 'above', 'above'], 2, 'mini')]).ready).toBe(false)
    // seuls les 2 derniers comptent
    expect(readiness([h(60, ['needs', 'needs', 'needs'], 1), h(80, ['target', 'above', 'target'], 2), h(79, ['target', 'target', 'target'], 3)]).ready).toBe(true)
  })
})
