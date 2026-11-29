import { useMemo, useState } from 'react'
import { makeRng, seedFrom, shuffle } from '@shared/rng'
import type { MatchingQuestion, Response } from '@shared/schema'

interface Props {
  question: MatchingQuestion
  response?: Response
  onChange?: (r: Response | undefined) => void
  reveal?: boolean
}

/**
 * Appariement : colonne 1 = éléments à glisser, colonne 2 = emplacements, colonne 3 = descriptions.
 * Souris : glisser-déposer, ou cliquer un élément puis un emplacement. Clavier : Entrée sur l'élément, puis sur l'emplacement.
 */
export function MatchingInput({ question: q, response, onChange, reveal }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const pairs = response?.kind === 'matching' ? response.pairs : {}
  const leftOrder = useMemo(() => shuffle(q.left, makeRng(seedFrom(`${q.id}-left`))), [q])
  const rightOrder = useMemo(() => shuffle(q.right, makeRng(seedFrom(`${q.id}-right`))), [q])
  const byLeft = new Map(q.left.map((l) => [l.id, l]))
  const inSlot = (rightId: string) => Object.keys(pairs).find((l) => pairs[l] === rightId)
  const disabled = !onChange || reveal

  const commit = (next: Record<string, string>) => onChange?.(Object.keys(next).length ? { kind: 'matching', pairs: next } : undefined)

  const place = (leftId: string, rightId: string) => {
    const next = { ...pairs }
    const occupant = inSlot(rightId)
    if (occupant) delete next[occupant]
    next[leftId] = rightId
    commit(next)
    setPicked(null)
  }

  const clickSlot = (rightId: string) => {
    if (disabled) return
    if (picked) return place(picked, rightId)
    const occupant = inSlot(rightId)
    if (occupant) {
      const next = { ...pairs }
      delete next[occupant]
      commit(next)
    }
  }

  return (
    <div>
      <p className="instruction">
        Associez chaque élément à sa description : glissez-le dans l'emplacement, ou cliquez l'élément puis l'emplacement.
      </p>
      {!reveal && (
        <p className="sr-only" aria-live="polite">
          {picked ? `${byLeft.get(picked)?.text} sélectionné. Choisissez un emplacement.` : ''}
        </p>
      )}
      <div className="match-grid">
        <div className="match-items" role="group" aria-label="Éléments à placer">
          {leftOrder.map((l) => {
            const placed = pairs[l.id] !== undefined
            return (
              <button
                key={l.id}
                type="button"
                className={`token ${placed ? 'placed' : ''}`}
                draggable={!disabled}
                disabled={disabled}
                aria-pressed={picked === l.id}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', l.id)
                  setPicked(l.id)
                }}
                onClick={() => setPicked((p) => (p === l.id ? null : l.id))}
              >
                {l.text}
                {placed && <span className="sr-only"> (déjà placé)</span>}
              </button>
            )
          })}
        </div>
        <div className="match-items" style={{ gridColumn: '2 / span 2' }}>
          {rightOrder.map((r, k) => {
            const occupant = inSlot(r.id)
            const expected = Object.keys(q.correct).find((l) => q.correct[l] === r.id)
            const ok = reveal ? occupant === expected : undefined
            return (
              <div key={r.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.45fr)', gap: '1rem' }}>
                <div>
                  <button
                    type="button"
                    className={`slot ${occupant ? 'filled' : ''} ${ok === true ? 'ok' : ok === false ? 'ko' : ''}`}
                    disabled={disabled}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const id = e.dataTransfer.getData('text/plain')
                      if (id && byLeft.has(id)) place(id, r.id)
                    }}
                    onClick={() => clickSlot(r.id)}
                    aria-label={`Emplacement ${k + 1} : ${occupant ? byLeft.get(occupant)?.text : 'vide'}. Description : ${r.text}`}
                  >
                    {occupant ? byLeft.get(occupant)?.text : <span className="muted small">Déposer ici</span>}
                  </button>
                  {reveal && ok === false && expected && (
                    <div className="small" style={{ color: 'var(--ok)', fontWeight: 600, marginTop: '0.2rem' }}>
                      Bonne réponse : {byLeft.get(expected)?.text}
                    </div>
                  )}
                </div>
                <div className="desc">{r.text}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
