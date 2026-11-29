import { describe, expect, it } from 'vitest'
import { FULL_EXAM, MINI_EXAM } from '@shared/blueprint'
import { drawExam } from '@shared/draw'
import { DOMAIN_IDS, DOMAINS } from '@shared/eco'
import { makeFixtureBank } from '@shared/fixtureBank'
import { QuestionSchema, toMeta } from '@shared/schema'

const bank = makeFixtureBank(10, 10)
const allQuestions = [...bank.questions, ...bank.cases.flatMap((c) => c.questions)]
const pool = allQuestions.map(toMeta)
const byId = new Map(pool.map((q) => [q.id, q]))
const cases = bank.cases.map((c) => ({ id: c.id, questionIds: c.questions.map((q) => q.id) }))

describe('banque synthétique', () => {
  it('respecte le schéma Zod', () => {
    for (const q of allQuestions) expect(QuestionSchema.safeParse(q).success).toBe(true)
  })
})

describe('tirage de l\'examen complet', () => {
  it('respecte les quotas sur 1 000 tirages', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const r = drawExam({ pool, cases, blueprint: FULL_EXAM, seed })
      if (!r.ok) throw new Error(r.reason)
      const items = r.items
      expect(items).toHaveLength(180)
      expect(new Set(items.map((i) => i.qid)).size).toBe(180)

      const pretest = items.filter((i) => i.pretest)
      expect(pretest).toHaveLength(10)
      expect(pretest.every((i) => !i.caseId)).toBe(true)

      const scored = items.filter((i) => !i.pretest).map((i) => byId.get(i.qid)!)
      expect(scored).toHaveLength(170)
      const perDomain = Object.fromEntries(DOMAIN_IDS.map((d) => [d, scored.filter((q) => q.domain === d).length]))
      expect(perDomain).toEqual({ people: 56, process: 70, business: 44 })

      for (const d of DOMAIN_IDS) {
        for (const t of DOMAINS[d].tasks) {
          expect(scored.some((q) => q.domain === d && q.task === t.n)).toBe(true)
        }
      }

      const pred = scored.filter((q) => q.approach === 'predictive').length / scored.length
      expect(pred).toBeGreaterThan(0.35)
      expect(pred).toBeLessThan(0.45)

      // Section 1 = études de cas, groupes contigus ; sections 2 et 3 équilibrées
      const s0 = items.filter((i) => i.section === 0)
      expect(s0.every((i) => i.caseId)).toBe(true)
      expect(s0.length).toBeGreaterThanOrEqual(16)
      expect(s0.length).toBeLessThanOrEqual(20)
      const s1 = items.filter((i) => i.section === 1).length
      const s2 = items.filter((i) => i.section === 2).length
      expect(Math.abs(s1 - s2)).toBeLessThanOrEqual(1)
      expect(items.filter((i) => i.section > 0).every((i) => !i.caseId)).toBe(true)
    }
  })

  it('est déterministe pour une graine donnée', () => {
    const a = drawExam({ pool, cases, blueprint: FULL_EXAM, seed: 42 })
    const b = drawExam({ pool, cases, blueprint: FULL_EXAM, seed: 42 })
    expect(a).toEqual(b)
  })

  it('évite les questions des derniers examens quand la banque le permet', () => {
    const first = drawExam({ pool, cases, blueprint: FULL_EXAM, seed: 7 })
    if (!first.ok) throw new Error(first.reason)
    const recent = new Set(first.items.map((i) => i.qid))
    const second = drawExam({ pool, cases, blueprint: FULL_EXAM, seed: 8, recent })
    if (!second.ok) throw new Error(second.reason)
    const overlap = second.items.filter((i) => recent.has(i.qid)).length
    // banque de 300 questions : le recouvrement doit être bien inférieur au hasard (~108)
    expect(overlap).toBeLessThan(80)
  })

  it('refuse proprement quand la banque est trop petite', () => {
    const small = makeFixtureBank(3, 2)
    const smallPool = [...small.questions, ...small.cases.flatMap((c) => c.questions)].map(toMeta)
    const r = drawExam({ pool: smallPool, cases: small.cases.map((c) => ({ id: c.id, questionIds: c.questions.map((q) => q.id) })), blueprint: FULL_EXAM, seed: 1 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.shortages.length).toBeGreaterThan(0)
  })

  it('bascule en sections égales sans étude de cas', () => {
    const r = drawExam({ pool: bank.questions.map(toMeta), cases: [], blueprint: FULL_EXAM, seed: 3 })
    if (!r.ok) throw new Error(r.reason)
    expect(r.warnings.join()).toMatch(/Aucune étude de cas/)
    expect([0, 1, 2].map((s) => r.items.filter((i) => i.section === s).length)).toEqual([60, 60, 60])
  })
})

describe('disposition en sections égales', () => {
  it('garde des sections de 60 même avec beaucoup de questions de cas', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const r = drawExam({ pool, cases, blueprint: { ...FULL_EXAM, layout: 'even', casesTarget: 36 }, seed })
      if (!r.ok) throw new Error(r.reason)
      expect([0, 1, 2].map((s) => r.items.filter((i) => i.section === s).length)).toEqual([60, 60, 60])
    }
  })
})

describe('tirage du mini-examen', () => {
  it('donne 60 questions en 2 sections, sans pretest', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const r = drawExam({ pool, cases, blueprint: MINI_EXAM, seed })
      if (!r.ok) throw new Error(r.reason)
      expect(r.items).toHaveLength(60)
      expect(r.items.filter((i) => i.pretest)).toHaveLength(0)
      expect(r.items.filter((i) => i.section === 0).length).toBe(30)
      expect(r.items.filter((i) => i.section === 1).length).toBe(30)
      const scored = r.items.map((i) => byId.get(i.qid)!)
      expect(Object.fromEntries(DOMAIN_IDS.map((d) => [d, scored.filter((q) => q.domain === d).length]))).toEqual({ people: 20, process: 24, business: 16 })
    }
  })
})
