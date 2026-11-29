import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { loadBank } from '@shared/bankLoader'
import { QuestionSchema, type Question } from '@shared/schema'
import { isSvgExhibit, QuestionChart } from '../../src/renderer/src/charts/QuestionChart'
import { EnhancedMatchingInput, HotspotInput } from '../../src/renderer/src/components/ChartInputs'
import { DropdownInput } from '../../src/renderer/src/components/DropdownInput'
import { MatchingInput } from '../../src/renderer/src/components/MatchingInput'

const content = resolve(__dirname, '../../content')
const config = JSON.parse(readFileSync(resolve(content, 'bank.config.json'), 'utf-8'))
const bank = loadBank(content, { renderableKinds: config.renderableExhibitKinds })
const examples = (JSON.parse(readFileSync(resolve(content, 'examples/types-lot3.json'), 'utf-8')).questions as unknown[]).map((q) => QuestionSchema.parse(q))
const all: Question[] = [...bank.questions, ...examples]

describe('rendu des graphiques et des nouveaux types', () => {
  it('dessine chaque graphique SVG de la banque', () => {
    const charts = all.filter((q) => q.chart && isSvgExhibit(q.chart))
    expect(charts.length).toBeGreaterThan(0)
    for (const q of charts) {
      const html = renderToStaticMarkup(<QuestionChart data={q.chart as never} />)
      expect(html, q.id).toContain('<svg')
      expect(html, q.id).not.toContain('NaN')
    }
  })

  it('dessine les zones des questions pointer-cliquer et appariement amélioré', () => {
    for (const q of all) {
      if (q.interaction === 'hotspot') {
        const html = renderToStaticMarkup(<HotspotInput question={q} reveal response={{ kind: 'hotspot', zones: q.correct }} />)
        expect((html.match(/role="button"/g) ?? []).length, q.id).toBe(q.zones.length)
        expect(html, q.id).not.toContain('NaN')
      }
      if (q.interaction === 'enhanced_matching') {
        const html = renderToStaticMarkup(<EnhancedMatchingInput question={q} reveal response={{ kind: 'enhanced_matching', placements: q.correct }} />)
        expect((html.match(/role="button"/g) ?? []).length, q.id).toBe(q.targets.length)
        expect(html, q.id).not.toContain('NaN')
      }
    }
  })

  it('affiche les listes déroulantes et les appariements', () => {
    for (const q of all) {
      if (q.interaction === 'dropdown') {
        const html = renderToStaticMarkup(<DropdownInput question={q} />)
        expect((html.match(/<select/g) ?? []).length, q.id).toBe(q.blanks.length)
      }
      if (q.interaction === 'matching') {
        const html = renderToStaticMarkup(<MatchingInput question={q} />)
        expect((html.match(/class="slot/g) ?? []).length, q.id).toBe(q.right.length)
      }
    }
  })
})
