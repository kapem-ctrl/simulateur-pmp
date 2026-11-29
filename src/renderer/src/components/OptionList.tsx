import type { MultipleQuestion, Response, SingleQuestion } from '@shared/schema'
import { LETTERS } from '../api'

interface Props {
  question: SingleQuestion | MultipleQuestion
  /** Ordre d'affichage des options (ids). */
  order: string[]
  response?: Response
  struck?: string[]
  onChange?: (r: Response | undefined) => void
  onToggleStrike?: (optionId: string) => void
  /** Mode correction : affiche bonne réponse et réponse choisie. */
  reveal?: boolean
}

export function selectedIds(r: Response | undefined): string[] {
  if (!r) return []
  if (r.kind === 'single') return r.choice ? [r.choice] : []
  if (r.kind === 'multiple') return r.choices
  return []
}

/** Applique un choix d'option (clic ou clavier) et renvoie la nouvelle réponse. */
export function toggleChoice(q: SingleQuestion | MultipleQuestion, r: Response | undefined, optionId: string): Response | undefined {
  if (q.interaction === 'single') return { kind: 'single', choice: optionId }
  const current = selectedIds(r)
  if (current.includes(optionId)) {
    const next = current.filter((x) => x !== optionId)
    return next.length ? { kind: 'multiple', choices: next } : undefined
  }
  if (current.length >= q.selectCount) return r // limite atteinte : il faut d'abord désélectionner
  return { kind: 'multiple', choices: [...current, optionId] }
}

export function OptionList({ question: q, order, response, struck = [], onChange, onToggleStrike, reveal }: Props) {
  const byId = new Map<string, { id: string; text: string }>(q.options.map((o) => [o.id, o]))
  const selected = selectedIds(response)
  const correct: string[] = q.interaction === 'single' ? [q.correct] : q.correct
  const multiple = q.interaction === 'multiple'
  const name = `q-${q.id}`
  const limitReached = multiple && selected.length >= q.selectCount

  return (
    <div>
      <p className="instruction" id={`${name}-instr`}>
        {multiple ? `Choisissez ${q.selectCount} réponses.` : 'Choisissez une réponse.'}
        {multiple && !reveal && (
          <span className="muted small" style={{ fontWeight: 400 }}>
            {' '}
            ({selected.length}/{q.selectCount} sélectionnée{selected.length > 1 ? 's' : ''})
          </span>
        )}
      </p>
      <ul className="options" role={multiple ? 'group' : 'radiogroup'} aria-labelledby={`${name}-instr`}>
        {order.map((id, i) => {
          const o = byId.get(id)
          if (!o) return null
          const isSel = selected.includes(id)
          const isStruck = struck.includes(id)
          const isCorrect = correct.includes(id)
          const cls = ['option', isSel && 'selected', isStruck && 'struck', reveal && isCorrect && 'correct', reveal && isSel && !isCorrect && 'wrong']
            .filter(Boolean)
            .join(' ')
          const disabled = !onChange || (!isSel && limitReached && !reveal)
          return (
            <li key={id}>
              <label
                className={cls}
                onContextMenu={(e) => {
                  if (!onToggleStrike) return
                  e.preventDefault()
                  onToggleStrike(id)
                }}
              >
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={name}
                  checked={isSel}
                  disabled={disabled && !isSel}
                  onChange={() => onChange?.(toggleChoice(q, response, id))}
                  aria-describedby={isStruck ? `${name}-${id}-struck` : undefined}
                />
                <span className="letter" aria-hidden="true">
                  {LETTERS[i]}.
                </span>
                <span className="text">{o.text}</span>
                {isStruck && (
                  <span id={`${name}-${id}-struck`} className="sr-only">
                    (option barrée)
                  </span>
                )}
                {reveal && isCorrect && <span className="verdict">Bonne réponse</span>}
                {reveal && isSel && !isCorrect && <span className="verdict">Votre réponse</span>}
                {reveal && isSel && isCorrect && <span className="sr-only">(votre réponse)</span>}
                {onToggleStrike && !reveal && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm strike-btn"
                    aria-pressed={isStruck}
                    aria-label={`${isStruck ? 'Rétablir' : 'Barrer'} l'option ${LETTERS[i]}`}
                    title="Barrer cette option (ou clic droit)"
                    onClick={(e) => {
                      e.preventDefault()
                      onToggleStrike(id)
                    }}
                  >
                    {isStruck ? 'Rétablir' : <span style={{ textDecoration: 'line-through' }}>abc</span>}
                  </button>
                )}
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
