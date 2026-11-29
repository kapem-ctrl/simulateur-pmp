import { taskLabel } from '@shared/eco'
import type { Question } from '@shared/schema'
import { LETTERS } from '../api'

const APPROACH_LABEL = { predictive: 'Prédictive', agile: 'Agile', hybrid: 'Hybride' } as const

/** Corrigé détaillé : raisonnement, distracteurs, rattachement ECO, règle à retenir. */
export function Explanation({ question: q, order }: { question: Question; order?: string[] }) {
  const letterOf = (id: string) => {
    const i = order ? order.indexOf(id) : ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(id)
    return i >= 0 ? LETTERS[i] : id.toUpperCase()
  }
  const rationale = 'distractorRationale' in q && q.distractorRationale ? Object.entries(q.distractorRationale) : []
  const correct = q.interaction === 'single' ? [q.correct] : q.interaction === 'multiple' ? q.correct : []

  return (
    <section className="explanation" aria-label="Explication">
      {correct.length > 0 && (
        <p>
          <strong>Bonne réponse : {correct.map(letterOf).sort().join(' et ')}</strong>
        </p>
      )}
      <p>{q.explanation}</p>
      {rationale.length > 0 && (
        <>
          <p style={{ marginBottom: 0 }}>
            <strong>Pourquoi les autres options sont moins bonnes :</strong>
          </p>
          <ul>
            {rationale
              .sort((a, b) => letterOf(a[0]).localeCompare(letterOf(b[0])))
              .map(([id, text]) => (
                <li key={id}>
                  <strong>{letterOf(id)}.</strong> {text}
                </li>
              ))}
          </ul>
        </>
      )}
      <p className="rule">À retenir : {q.rule}</p>
      <p className="small muted" style={{ marginBottom: 0 }}>
        {taskLabel(q.domain, q.task)} · Approche {APPROACH_LABEL[q.approach].toLowerCase()} · Difficulté {q.difficulty}/3 · {q.id}
      </p>
    </section>
  )
}
