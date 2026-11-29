import { describe, expect, it } from 'vitest'
import { makeFixtureBank } from '@shared/fixtureBank'
import { JOURNAL_COLUMNS, journalMarkdown, summarizeStem } from '@shared/journal'
import { isDue, MASTERED_BOX, nextCard, type LeitnerCard } from '@shared/leitner'
import { localDay, studyStreak } from '@shared/stats'

const NOW = new Date('2026-12-01T10:00:00')
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000)

describe('Leitner', () => {
  it('une erreur place la question en boîte 1, à revoir tout de suite', () => {
    const c = nextCard(null, 'q1', false, 'exam', NOW)!
    expect(c).toMatchObject({ box: 1, streak: 0 })
    expect(isDue(c, NOW)).toBe(true)
  })

  it('une bonne réponse hors révision ne change rien', () => {
    const c = nextCard(null, 'q1', false, 'exam', NOW)!
    expect(nextCard(c, 'q1', true, 'practice', NOW)).toBe(c)
    expect(nextCard(null, 'q2', true, 'exam', NOW)).toBeNull()
  })

  it('monte d\'une boîte à chaque bonne réponse en révision et espace les révisions', () => {
    let c: LeitnerCard = nextCard(null, 'q1', false, 'practice', NOW)!
    c = nextCard(c, 'q1', true, 'review', NOW)!
    expect(c).toMatchObject({ box: 2, streak: 1 })
    expect(isDue(c, days(1))).toBe(false)
    expect(isDue(c, days(2))).toBe(true)
    c = nextCard(c, 'q1', true, 'review', days(2))!
    expect(c).toMatchObject({ box: 3, streak: 2 })
    expect(isDue(c, days(5))).toBe(false)
    expect(isDue(c, days(6))).toBe(true)
  })

  it('est acquise après 3 bonnes réponses d\'affilée, et revient en boîte 1 après une erreur', () => {
    let c: LeitnerCard = nextCard(null, 'q1', false, 'exam', NOW)!
    for (let i = 0; i < 3; i++) c = nextCard(c, 'q1', true, 'review', days(30 * i))!
    expect(c.box).toBe(MASTERED_BOX)
    expect(isDue(c, days(400))).toBe(false)
    c = nextCard(c, 'q1', false, 'exam', days(100))!
    expect(c).toMatchObject({ box: 1, streak: 0 })
  })

  it('une erreur en cours de série remet le compteur à zéro', () => {
    let c: LeitnerCard = nextCard(null, 'q1', false, 'exam', NOW)!
    c = nextCard(c, 'q1', true, 'review', NOW)!
    c = nextCard(c, 'q1', false, 'review', days(2))!
    expect(c).toMatchObject({ box: 1, streak: 0 })
  })
})

describe('série de jours d\'étude', () => {
  it('compte les jours consécutifs jusqu\'à aujourd\'hui ou hier', () => {
    const d = (n: number) => localDay(days(n))
    expect(studyStreak([], NOW)).toBe(0)
    expect(studyStreak([d(0), d(-1), d(-2), d(-4)], NOW)).toBe(3)
    expect(studyStreak([d(-1), d(-2)], NOW)).toBe(2) // pas encore étudié aujourd'hui
    expect(studyStreak([d(-2), d(-3)], NOW)).toBe(0) // série rompue hier
  })
})

describe('export du journal d\'erreurs', () => {
  const q = makeFixtureBank(1, 0).questions[0]
  const wrong = q.interaction === 'single' ? (q.correct === 'a' ? 'b' : 'a') : 'a'

  it('reprend exactement les colonnes du journal', () => {
    const md = journalMarkdown([{ question: q, response: { kind: 'single', choice: wrong }, date: '2026-12-01T09:00:00Z' }])
    const [header, sep, row] = md.trim().split('\n')
    expect(header).toBe(`| ${JOURNAL_COLUMNS.join(' | ')} |`)
    expect(sep).toBe('|---|---|---|---|---|---|')
    expect(row.startsWith('| 1 | 01/12/2026 | Humain (People) — T1')).toBe(true)
    expect(row).toContain(`Option ${wrong.toUpperCase()} de`)
    expect(row).toContain('Règle :')
  })

  it('échappe les barres verticales et indique « Sans réponse »', () => {
    const tricky = { ...q, rule: 'A | B' }
    const md = journalMarkdown([{ question: tricky, response: null, date: '2026-12-01T09:00:00Z' }], 5)
    expect(md).toContain('A \\| B')
    expect(md).toContain('| 5 |')
    expect(md).toContain('Sans réponse')
  })

  it('résume un long énoncé en gardant la question finale', () => {
    const stem = `${'Contexte détaillé du projet. '.repeat(20)}Que doit faire le chef de projet en PREMIER ?`
    const s = summarizeStem(stem)
    expect(s.length).toBeLessThanOrEqual(230)
    expect(s.endsWith('Que doit faire le chef de projet en PREMIER ?')).toBe(true)
  })
})
