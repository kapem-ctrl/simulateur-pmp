import { describe, expect, it } from 'vitest'
import { FULL_EXAM } from '@shared/blueprint'
import { drawExam } from '@shared/draw'
import {
  createExamState,
  examReducer,
  remainingMs,
  sectionRange,
  sectionSummary,
  type ExamAction,
  type ExamState
} from '@shared/examEngine'
import { makeFixtureBank } from '@shared/fixtureBank'
import { toMeta } from '@shared/schema'

const NOW = '2026-11-29T10:00:00.000Z'
const bank = makeFixtureBank(10, 10)
const pool = [...bank.questions, ...bank.cases.flatMap((c) => c.questions)].map(toMeta)
const cases = bank.cases.map((c) => ({ id: c.id, questionIds: c.questions.map((q) => q.id) }))

function newExam(): ExamState {
  const r = drawExam({ pool, cases, blueprint: FULL_EXAM, seed: 11 })
  if (!r.ok) throw new Error(r.reason)
  return createExamState('s1', FULL_EXAM, r.items)
}

const run = (s: ExamState, ...actions: ExamAction[]) => actions.reduce(examReducer, s)

describe('déroulé de l\'examen', () => {
  it('démarre sur la première question de la section 1, chrono arrêté avant le départ', () => {
    let s = newExam()
    s = run(s, { type: 'tick', ms: 60_000, now: NOW })
    expect(s.elapsedMs).toBe(0)
    s = run(s, { type: 'openTutorial' }, { type: 'tick', ms: 60_000, now: NOW })
    expect(s.elapsedMs).toBe(0) // tutoriel hors chrono
    s = run(s, { type: 'start', now: NOW })
    expect(s.phase).toBe('question')
    expect(s.index).toBe(0)
    expect(s.states[0].visited).toBe(true)
  })

  it('enregistre réponse, drapeau, options barrées et temps par question', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    s = run(
      s,
      { type: 'answer', response: { kind: 'single', choice: 'b' } },
      { type: 'toggleFlag' },
      { type: 'toggleStrike', optionId: 'a' },
      { type: 'tick', ms: 5_000, now: NOW }
    )
    expect(s.states[0]).toMatchObject({ response: { kind: 'single', choice: 'b' }, flagged: true, struck: ['a'], timeMs: 5_000 })
    s = run(s, { type: 'toggleStrike', optionId: 'a' })
    expect(s.states[0].struck).toEqual([])
  })

  it('verrouille les sections : impossible de revenir après la pause', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    const [, end0] = sectionRange(s, 0)
    s = run(s, { type: 'goto', index: end0 }) // hors section : refusé
    expect(s.index).toBe(0)
    s = run(s, { type: 'openReview' }, { type: 'endSection', now: NOW })
    expect(s.phase).toBe('break')
    s = run(s, { type: 'tick', ms: 3 * 60_000, now: NOW })
    expect(s.elapsedMs).toBe(0) // la pause ne consomme pas le temps d'examen
    s = run(s, { type: 'endBreak' })
    expect(s.section).toBe(1)
    expect(s.index).toBe(end0)
    expect(s.breaks).toEqual([{ section: 0, ms: 180_000, skipped: false }])
    s = run(s, { type: 'goto', index: 0 }, { type: 'prev' })
    expect(s.index).toBe(end0)
  })

  it('reprend automatiquement à la fin des 10 minutes de pause', () => {
    let s = run(newExam(), { type: 'start', now: NOW }, { type: 'openReview' }, { type: 'endSection', now: NOW })
    s = run(s, { type: 'tick', ms: 10 * 60_000, now: NOW })
    expect(s.phase).toBe('question')
    expect(s.section).toBe(1)
  })

  it('permet de sauter une pause', () => {
    let s = run(newExam(), { type: 'start', now: NOW }, { type: 'openReview' }, { type: 'endSection', now: NOW }, { type: 'endBreak', skipped: true })
    expect(s.breaks[0].skipped).toBe(true)
    expect(s.section).toBe(1)
  })

  it('passe à l\'écran de révision après la dernière question de la section', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    const [start, end] = sectionRange(s)
    for (let i = start; i < end; i++) s = run(s, { type: 'next' })
    expect(s.phase).toBe('review')
  })

  it('revoit uniquement les questions marquées', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    s = run(s, { type: 'next' }, { type: 'next' }, { type: 'toggleFlag' }, { type: 'next' }, { type: 'next' }, { type: 'toggleFlag' })
    expect(sectionSummary(s).flagged).toBe(2)
    s = run(s, { type: 'openReview' }, { type: 'reviewItems', filter: 'flagged' })
    expect(s.index).toBe(2)
    s = run(s, { type: 'next' })
    expect(s.index).toBe(4)
    s = run(s, { type: 'next' })
    expect(s.phase).toBe('review')
  })

  it('termine l\'examen à la fin du temps', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    s = run(s, { type: 'tick', ms: 239 * 60_000, now: NOW })
    expect(remainingMs(s)).toBe(60_000)
    s = run(s, { type: 'tick', ms: 90_000, now: NOW })
    expect(s.phase).toBe('survey')
    expect(s.finishReason).toBe('timeout')
    expect(remainingMs(s)).toBe(0)
    s = run(s, { type: 'submitSurvey' })
    expect(s.phase).toBe('finished')
    expect(run(s, { type: 'answer', response: { kind: 'single', choice: 'a' } })).toBe(s)
  })

  it('parcourt les 3 sections et 2 pauses jusqu\'à la fin', () => {
    let s = run(newExam(), { type: 'start', now: NOW })
    for (let sec = 0; sec < 3; sec++) {
      s = run(s, { type: 'openReview' }, { type: 'endSection', now: NOW })
      if (sec < 2) {
        expect(s.phase).toBe('break')
        s = run(s, { type: 'endBreak' })
      }
    }
    expect(s.phase).toBe('survey')
    expect(s.finishReason).toBe('submitted')
    expect(s.breaks).toHaveLength(2)
  })

  it('l\'état est sérialisable en JSON (sauvegarde et reprise)', () => {
    let s = run(newExam(), { type: 'start', now: NOW }, { type: 'answer', response: { kind: 'multiple', choices: ['a', 'c'] } }, { type: 'tick', ms: 12_345, now: NOW })
    const restored = JSON.parse(JSON.stringify(s)) as ExamState
    expect(restored).toEqual(s)
    s = run(restored, { type: 'tick', ms: 1_000, now: NOW })
    expect(s.elapsedMs).toBe(13_345)
  })
})
