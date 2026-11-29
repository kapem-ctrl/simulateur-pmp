import { describe, expect, it } from 'vitest'
import { checkNumeric, evmSeries, metrics, parseNumber, scenario, type NumericExercise } from '@shared/evm'
import { makeRng } from '@shared/rng'

describe('formules EVM', () => {
  const base = { context: 'test', BAC: 1000, PV: 500, EV: 400, AC: 500 }

  it('CPI, SPI, CV, SV, TCPI', () => {
    const m = metrics({ ...base, variance: 'typique' })
    expect(m).toMatchObject({ CPI: 0.8, SPI: 0.8, CV: -100, SV: -100, TCPI: 1.2 })
  })

  it('choisit la formule d\'EAC selon la nature de l\'écart', () => {
    expect(metrics({ ...base, variance: 'typique' }).EAC).toBe(1250) // 1000 / 0,8
    expect(metrics({ ...base, variance: 'atypique' }).EAC).toBe(1100) // 500 + 600
    expect(Math.abs(metrics({ ...base, variance: 'cout-delai' }).EAC - 1437.5)).toBeLessThanOrEqual(0.5) // 500 + 600 / 0,64
    expect(metrics({ ...base, variance: 'reestimation', newETC: 700 }).EAC).toBe(1200)
  })

  it('ETC et VAC découlent de l\'EAC', () => {
    const m = metrics({ ...base, variance: 'atypique' })
    expect(m.ETC).toBe(600)
    expect(m.VAC).toBe(-100)
  })
})

describe('séries générées', () => {
  it('produit des scénarios cohérents', () => {
    const rng = makeRng(5)
    for (let i = 0; i < 500; i++) {
      const s = scenario(rng)
      expect(s.PV).toBeLessThan(s.BAC)
      expect(s.EV).toBeGreaterThan(0)
      expect(s.AC).toBeGreaterThan(0)
      const m = metrics(s)
      expect(Number.isFinite(m.EAC)).toBe(true)
      expect(m.CPI).toBeGreaterThan(0.6)
      expect(m.CPI).toBeLessThan(1.4)
    }
  })

  it('la bonne réponse de chaque exercice est acceptée, une réponse fausse est refusée', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const ex of evmSeries(seed, 10)) {
        if (ex.kind === 'numeric') {
          expect(checkNumeric(ex, String(ex.answer).replace('.', ','))).toBe(true)
          expect(checkNumeric(ex, String(ex.answer + ex.tolerance * 3 + 0.05))).toBe(false)
          expect(ex.steps.length).toBeGreaterThan(0)
        } else {
          expect(ex.correct).toBeGreaterThanOrEqual(0)
          expect(new Set(ex.options).size).toBe(ex.options.length)
        }
      }
    }
  })

  it('lit les saisies françaises', () => {
    expect(parseNumber('0,85')).toBe(0.85)
    expect(parseNumber(' -1 250 k€')).toBe(-1250)
    expect(parseNumber('abc')).toBeNull()
    const ex = evmSeries(3, 10).find((e): e is NumericExercise => e.kind === 'numeric' && e.unit === '')!
    expect(checkNumeric(ex, String(ex.answer))).toBe(true)
  })
})
