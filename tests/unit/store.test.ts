import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { copyFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/main/db'
import { Store } from '../../src/main/store'
import { makeFixtureBank } from '@shared/fixtureBank'
import { MASTERED_BOX } from '@shared/leitner'
import type { Question } from '@shared/schema'

function fixtureContent(): string {
  const dir = mkdtempSync(join(tmpdir(), 'pmp-store-content-'))
  const bank = makeFixtureBank(4, 4)
  const files = new Map<string, { domain: string; task: number; questions: unknown[] }>()
  for (const q of bank.questions) {
    const k = `${q.domain}/t${String(q.task).padStart(2, '0')}.json`
    if (!files.has(k)) files.set(k, { domain: q.domain, task: q.task, questions: [] })
    files.get(k)!.questions.push(q)
  }
  for (const [k, v] of files) {
    mkdirSync(join(dir, 'questions', k, '..'), { recursive: true })
    writeFileSync(join(dir, 'questions', k), JSON.stringify(v))
  }
  mkdirSync(join(dir, 'cases'))
  for (const c of bank.cases) writeFileSync(join(dir, 'cases', `${c.id}.json`), JSON.stringify(c))
  copyFileSync(resolve(__dirname, '../../content/bank.config.json'), join(dir, 'bank.config.json'))
  return dir
}

const content = fixtureContent()
const newStore = () => {
  const s = new Store(openDatabase(join(mkdtempSync(join(tmpdir(), 'pmp-store-db-')), 'pmp.db')))
  s.importBank(content, ['table', 'dashboard'])
  return s
}
const wrongResponse = (q: Question) =>
  q.interaction === 'single' ? { kind: 'single' as const, choice: q.correct === 'a' ? 'b' : 'a' } : { kind: 'multiple' as const, choices: ['b'] }
const rightResponse = (q: Question) =>
  q.interaction === 'single' ? { kind: 'single' as const, choice: q.correct } : { kind: 'multiple' as const, choices: q.interaction === 'multiple' ? q.correct : [] }

describe('Store (SQLite réel)', () => {
  let store: Store
  let q1: Question
  let q2: Question
  beforeEach(() => {
    store = newStore()
    ;[q1, q2] = store.getQuestions(['PEO-T01-0001', 'PRO-T05-0002'])
  })

  it('une erreur en entraînement alimente la révision espacée', () => {
    store.recordPractice(q1.id, wrongResponse(q1), false, 30_000)
    store.recordPractice(q2.id, rightResponse(q2), true, 20_000)
    const sum = store.reviewSummary()
    expect(sum).toMatchObject({ due: 1, inQueue: 1, mastered: 0 })
    expect(store.reviewNext([])?.id).toBe(q1.id)
    expect(store.reviewNext([q1.id])).toBeNull()
  })

  it('une bonne réponse en révision espace la question, 3 d\'affilée la rendent acquise', () => {
    store.recordPractice(q1.id, wrongResponse(q1), false, 1000)
    const c1 = store.recordReview(q1.id, rightResponse(q1), true, 1000)!
    expect(c1.box).toBe(2)
    expect(store.reviewSummary().due).toBe(0)
    store.recordReview(q1.id, rightResponse(q1), true, 1000)
    const c3 = store.recordReview(q1.id, rightResponse(q1), true, 1000)!
    expect(c3.box).toBe(MASTERED_BOX)
    expect(store.reviewSummary()).toMatchObject({ inQueue: 0, mastered: 1 })
  })

  it('exporte le journal d\'erreurs au bon format, une ligne par question', () => {
    store.recordPractice(q1.id, wrongResponse(q1), false, 1000)
    store.recordPractice(q1.id, wrongResponse(q1), false, 1000)
    store.recordPractice(q2.id, wrongResponse(q2), false, 1000)
    const { markdown, count } = store.journal(null)
    expect(count).toBe(2)
    const lines = markdown.trim().split('\n')
    expect(lines[0]).toBe('| # | Date | Domaine/Thème | Question (résumé) | Mon erreur | Bonne réponse & règle à retenir |')
    expect(lines).toHaveLength(4)
  })

  it('le tableau de bord compte la dernière tentative de chaque question', () => {
    store.recordPractice(q1.id, wrongResponse(q1), false, 60_000)
    store.recordPractice(q1.id, rightResponse(q1), true, 60_000)
    store.recordPractice(q2.id, wrongResponse(q2), false, 60_000)
    const d = store.dashboard()
    expect(d.seen).toBe(2)
    expect(d.attempts).toBe(3)
    expect(d.byTask['people-1']).toEqual({ total: 1, correct: 1 })
    expect(d.byTask['process-5']).toEqual({ total: 1, correct: 0 })
    expect(d.streak).toBe(1)
    expect(d.studySeconds).toBe(180)
  })

  it('un export réimporté dans une autre base restitue les données', () => {
    store.recordPractice(q1.id, wrongResponse(q1), false, 1000)
    store.setSettings({ fontSize: 22 })
    const created = store.createExam('mini')
    expect(created.ok).toBe(true)
    const json = store.exportData('test')

    const other = newStore()
    expect(other.previewImport(json)).toMatchObject({ ok: true, attempts: 1 })
    other.importData(json)
    expect(other.getSettings().fontSize).toBe(22)
    expect(other.reviewSummary().due).toBe(1)
    expect(other.activeExam()?.items).toHaveLength(60)
    expect(other.journal(null).count).toBe(1)
  })

  it('refuse un fichier qui n\'est pas un export', () => {
    expect(store.previewImport('{"a":1}').ok).toBe(false)
    expect(store.previewImport('pas du json').ok).toBe(false)
    expect(() => store.importData('{"a":1}')).toThrow()
  })
})
