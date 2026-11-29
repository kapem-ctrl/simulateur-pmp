import { Fragment, useMemo } from 'react'
import { makeRng, seedFrom, shuffle } from '@shared/rng'
import type { DropdownQuestion, Response } from '@shared/schema'

interface Props {
  question: DropdownQuestion
  response?: Response
  onChange?: (r: Response | undefined) => void
  reveal?: boolean
}

/** Liste déroulante intégrée au texte. Les options sont mélangées à l'affichage ; la réponse garde l'index d'origine. */
export function DropdownInput({ question: q, response, onChange, reveal }: Props) {
  const values = response?.kind === 'dropdown' ? response.values : {}
  const orders = useMemo(
    () => Object.fromEntries(q.blanks.map((b) => [b.id, shuffle(b.options.map((_, i) => i), makeRng(seedFrom(`${q.id}-${b.id}`)))])),
    [q]
  )
  const parts = q.template.split(/(\{\{\w+\}\})/g)
  let n = 0

  const set = (blankId: string, v: string) => {
    const next = { ...values }
    if (v === '') delete next[blankId]
    else next[blankId] = Number(v)
    onChange?.(Object.keys(next).length ? { kind: 'dropdown', values: next } : undefined)
  }

  return (
    <div>
      <p className="instruction">Choisissez la bonne réponse dans chaque liste.</p>
      <p className="dropdown-text">
        {parts.map((part, i) => {
          const m = /^\{\{(\w+)\}\}$/.exec(part)
          if (!m) return <Fragment key={i}>{part}</Fragment>
          const blank = q.blanks.find((b) => b.id === m[1])
          if (!blank) return <Fragment key={i}>{part}</Fragment>
          n++
          const v = values[blank.id]
          const ok = reveal ? v === blank.correct : undefined
          return (
            <Fragment key={i}>
              <select
                aria-label={`Choix ${n}`}
                value={v === undefined ? '' : String(v)}
                disabled={!onChange || reveal}
                className={ok === true ? 'ok' : ok === false ? 'ko' : undefined}
                onChange={(e) => set(blank.id, e.target.value)}
              >
                <option value="">Sélectionner…</option>
                {orders[blank.id].map((idx) => (
                  <option key={idx} value={idx}>
                    {blank.options[idx]}
                  </option>
                ))}
              </select>
              {reveal && ok === false && (
                <strong style={{ color: 'var(--ok)' }} className="small">
                  {' '}
                  (bonne réponse : {blank.options[blank.correct]}){' '}
                </strong>
              )}
            </Fragment>
          )
        })}
      </p>
    </div>
  )
}
