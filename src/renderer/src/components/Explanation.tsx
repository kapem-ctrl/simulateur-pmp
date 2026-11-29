import { taskLabel } from '@shared/eco'
import type { Question } from '@shared/schema'
import { LETTERS } from '../api'

const APPROACH_LABEL = { predictive: 'Prédictive', agile: 'Agile', hybrid: 'Hybride' } as const

function correctLines(q: Question, letterOf: (id: string) => string): string[] {
  switch (q.interaction) {
    case 'single':
      return [`Bonne réponse : ${letterOf(q.correct)}`]
    case 'multiple':
      return [`Bonnes réponses : ${q.correct.map(letterOf).sort().join(' et ')}`]
    case 'matching':
      return q.left.map((l) => `${l.text} → ${q.right.find((r) => r.id === q.correct[l.id])?.text ?? '?'}`)
    case 'dropdown':
      return q.blanks.map((b, i) => `Choix ${i + 1} : ${b.options[b.correct]}`)
    case 'hotspot':
      return [`Bonne zone : ${q.zones.filter((z) => q.correct.includes(z.id)).map((z) => z.label).join(', ')}`]
    case 'enhanced_matching':
      return q.tokens.map((t) => `${t.text} → ${q.targets.find((x) => x.id === q.correct[t.id])?.label ?? '?'}`)
  }
}

function rationaleLabel(q: Question, key: string, letterOf: (id: string) => string): string {
  switch (q.interaction) {
    case 'single':
    case 'multiple':
      return `${letterOf(key)}.`
    case 'matching':
      return `${q.left.find((l) => l.id === key)?.text ?? q.right.find((r) => r.id === key)?.text ?? key} :`
    case 'dropdown': {
      const i = q.blanks.findIndex((b) => b.id === key)
      return i >= 0 ? `Choix ${i + 1} :` : `${key} :`
    }
    case 'hotspot':
      return `${q.zones.find((z) => z.id === key)?.label ?? key} :`
    case 'enhanced_matching':
      return `${q.tokens.find((t) => t.id === key)?.text ?? q.targets.find((t) => t.id === key)?.label ?? key} :`
  }
}

/** Corrigé détaillé : raisonnement, distracteurs, rattachement ECO, règle à retenir. */
export function Explanation({ question: q, order }: { question: Question; order?: string[] }) {
  const letterOf = (id: string) => {
    const i = order ? order.indexOf(id) : ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(id)
    return i >= 0 ? LETTERS[i] : id.toUpperCase()
  }
  const rationale = q.distractorRationale ? Object.entries(q.distractorRationale) : []
  const lines = correctLines(q, letterOf)
  const optionsBased = q.interaction === 'single' || q.interaction === 'multiple'

  return (
    <section className="explanation" aria-label="Explication">
      {lines.length === 1 ? (
        <p>
          <strong>{lines[0]}</strong>
        </p>
      ) : (
        <>
          <p style={{ marginBottom: 0 }}>
            <strong>Bonnes réponses :</strong>
          </p>
          <ul>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
      <p>{q.explanation}</p>
      {rationale.length > 0 && (
        <>
          <p style={{ marginBottom: 0 }}>
            <strong>{optionsBased ? 'Pourquoi les autres options sont moins bonnes :' : 'Pièges fréquents :'}</strong>
          </p>
          <ul>
            {rationale
              .sort((a, b) => (optionsBased ? letterOf(a[0]).localeCompare(letterOf(b[0])) : 0))
              .map(([id, text]) => (
                <li key={id}>
                  <strong>{rationaleLabel(q, id, letterOf)}</strong> {text}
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
