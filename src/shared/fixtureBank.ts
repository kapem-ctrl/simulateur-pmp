import { DOMAIN_CODE, ECO, type DomainId } from './eco'
import type { Approach, CaseStudy, Question } from './schema'

/**
 * Banque synthétique (questions factices mais conformes au schéma) pour les tests
 * automatisés et le mode démonstration. Ne contient aucune vraie question.
 */
export function makeFixtureBank(perTask = 8, caseCount = 8): { questions: Question[]; cases: (Omit<CaseStudy, 'questionIds'> & { questions: Question[] })[] } {
  const approaches: Approach[] = ['predictive', 'agile', 'hybrid', 'predictive', 'agile']
  const letters = ['a', 'b', 'c', 'd'] as const
  const questions: Question[] = []
  let k = 0
  for (const d of ECO.domains) {
    for (const t of d.tasks) {
      for (let i = 1; i <= perTask; i++) {
        k++
        const id = `${DOMAIN_CODE[d.id]}-T${String(t.n).padStart(2, '0')}-${String(i).padStart(4, '0')}`
        const multiple = i % 6 === 0
        const base = {
          id,
          version: 1,
          domain: d.id,
          task: t.n,
          enablers: [1],
          approach: approaches[k % approaches.length],
          difficulty: ((k % 3) + 1) as 1 | 2 | 3,
          stem: `Question de démonstration ${id} sur la tâche « ${t.fr} ». Le chef de projet constate une situation à traiter et doit choisir la meilleure action selon le mindset PMI (servant leadership).`,
          explanation: `Explication de démonstration pour ${id}. Domaine : ${d.fr} (${d.en}), tâche ${t.n} : ${t.fr}.`,
          rule: 'Règle de démonstration à retenir.',
          tags: [] as never[]
        }
        if (multiple) {
          questions.push({
            ...base,
            type: 'multiple',
            interaction: 'multiple',
            options: ['a', 'b', 'c', 'd', 'e'].map((o) => ({ id: o as 'a', text: `Option ${o.toUpperCase()} de ${id}` })),
            selectCount: 2,
            correct: ['a', 'c'],
            distractorRationale: { b: 'Raison de démonstration B.', d: 'Raison de démonstration D.', e: 'Raison de démonstration E.' }
          })
        } else {
          const correct = letters[k % 4]
          questions.push({
            ...base,
            type: 'single',
            interaction: 'single',
            options: letters.map((o) => ({ id: o, text: `Option ${o.toUpperCase()} de ${id}` })),
            correct,
            distractorRationale: Object.fromEntries(letters.filter((l) => l !== correct).map((l) => [l, `Raison de démonstration ${l.toUpperCase()}.`]))
          })
        }
      }
    }
  }

  const domainsCycle: DomainId[] = ['people', 'process', 'business', 'process']
  const cases = Array.from({ length: caseCount }, (_, c) => {
    const id = `CASE-${String(c + 1).padStart(3, '0')}`
    const approach = approaches[c % 3]
    const qs: Question[] = [1, 2, 3, 4].map((n) => {
      const domain = domainsCycle[(c + n) % domainsCycle.length]
      return {
        id: `${id}-Q${n}`,
        version: 1,
        caseId: id,
        type: 'case',
        interaction: 'single',
        domain,
        task: ((c + n) % 8) + 1,
        enablers: [1],
        approach,
        difficulty: 2,
        stem: `Question ${n} de l'étude de cas de démonstration ${id}.`,
        options: letters.map((o) => ({ id: o, text: `Option ${o.toUpperCase()} de ${id}-Q${n}` })),
        correct: letters[n % 4],
        distractorRationale: Object.fromEntries(letters.filter((l) => l !== letters[n % 4]).map((l) => [l, `Raison de démonstration ${l.toUpperCase()}.`])),
        explanation: `Explication de démonstration pour ${id}-Q${n}, rattachée à l'ECO (démonstration).`,
        rule: 'Règle de démonstration à retenir.',
        tags: []
      } as Question
    })
    return {
      id,
      version: 1,
      title: `Étude de cas de démonstration ${c + 1}`,
      approach,
      scenario: Array.from({ length: 3 }, (_, p) => `Paragraphe ${p + 1} du scénario de démonstration ${id}. `.repeat(6)).join('\n\n'),
      exhibits: [{ kind: 'table' as const, title: 'Tableau de démonstration', columns: ['Élément', 'Valeur'], rows: [['CPI', 0.9], ['SPI', 1.05]] }],
      questions: qs
    }
  })
  return { questions, cases }
}
