import { useEffect, useMemo, useRef, useState } from 'react'
import { checkNumeric, evmSeries, fr, type EvmExercise } from '@shared/evm'
import { randomSeed } from '@shared/rng'
import { useApp } from '../App'
import { LETTERS } from '../api'

const FORMULAS: [string, string][] = [
  ['CV = EV − AC', 'Écart de coût : négatif = dépassement'],
  ['SV = EV − PV', 'Écart de délai : négatif = retard'],
  ['CPI = EV / AC', '< 1 : dépassement de coût'],
  ['SPI = EV / PV', '< 1 : retard'],
  ['EAC = BAC / CPI', 'L\'écart actuel va se poursuivre (cas typique)'],
  ['EAC = AC + (BAC − EV)', 'Écart ponctuel : le reste au coût prévu'],
  ['EAC = AC + (BAC − EV) / (CPI × SPI)', 'Coût et délai pèsent tous deux (date imposée)'],
  ['EAC = AC + ETC ascendant', 'Estimations initiales invalides : on réestime'],
  ['ETC = EAC − AC', 'Reste à dépenser'],
  ['VAC = BAC − EAC', 'Écart prévu à la fin : négatif = dépassement'],
  ['TCPI = (BAC − EV) / (BAC − AC)', 'Efficacité nécessaire pour tenir le BAC'],
  ['EMV = Σ probabilité × impact', 'Opportunités en positif, menaces en négatif']
]

export function EvmSeries() {
  const { navigate } = useApp()
  const [seed, setSeed] = useState(randomSeed)
  const series = useMemo<EvmExercise[]>(() => evmSeries(seed, 10), [seed])
  const [i, setI] = useState(0)
  const [input, setInput] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<boolean[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const ex = series[i]
  const done = i >= series.length

  useEffect(() => {
    if (!done && ex?.kind === 'numeric') inputRef.current?.focus()
  }, [i, done, ex])

  const ok = !ex ? false : ex.kind === 'numeric' ? checkNumeric(ex, input) : choice === ex.correct
  const canCheck = ex && (ex.kind === 'numeric' ? input.trim() !== '' : choice !== null)

  const validate = () => {
    if (!canCheck || checked) return
    setChecked(true)
    setResults((r) => [...r, ok])
  }
  const next = () => {
    setI((k) => k + 1)
    setInput('')
    setChoice(null)
    setChecked(false)
  }
  const restart = () => {
    setSeed(randomSeed())
    setI(0)
    setInput('')
    setChoice(null)
    setChecked(false)
    setResults([])
  }

  return (
    <main className="page" style={{ maxWidth: 980 }}>
      <header className="page-header">
        <h1>Séries de calculs EVM</h1>
        <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
          Accueil
        </button>
      </header>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(260px, 1fr)', alignItems: 'start' }}>
        <section className="card stack">
          {done ? (
            <div className="state-empty">
              <p style={{ fontSize: '1.3rem' }}>
                <strong>
                  {results.filter(Boolean).length} / {results.length}
                </strong>{' '}
                bonnes réponses
              </p>
              <button type="button" className="btn btn-primary" onClick={restart}>
                Nouvelle série
              </button>
            </div>
          ) : (
            <>
              <p className="muted small" style={{ margin: 0 }}>
                Exercice {i + 1} sur {series.length} · {results.filter(Boolean).length} juste{results.filter(Boolean).length > 1 ? 's' : ''}
              </p>
              <p className="stem" style={{ margin: 0 }}>
                {ex.prompt}
              </p>
              {ex.kind === 'numeric' ? (
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (checked) next()
                    else validate()
                  }}
                >
                  <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                    Votre réponse
                    <input
                      ref={inputRef}
                      type="text"
                      inputMode="decimal"
                      value={input}
                      disabled={checked}
                      onChange={(e) => setInput(e.target.value)}
                      style={{ width: '9rem' }}
                      aria-describedby="evm-unit"
                    />
                  </label>
                  <span id="evm-unit" className="muted">
                    {ex.unit || '(indice, 2 décimales)'}
                  </span>
                  <span className="spacer" />
                  <button type="submit" className="btn btn-primary" disabled={!checked && !canCheck}>
                    {checked ? 'Suivant' : 'Valider'} <kbd>Entrée</kbd>
                  </button>
                </form>
              ) : (
                <fieldset className="options-group">
                  <legend className="instruction">Choisissez une réponse.</legend>
                  <ul className="options">
                    {ex.options.map((o, k) => {
                      const cls = ['option', choice === k && 'selected', checked && k === ex.correct && 'correct', checked && choice === k && k !== ex.correct && 'wrong']
                        .filter(Boolean)
                        .join(' ')
                      return (
                        <li key={k}>
                          <label className={cls}>
                            <input type="radio" name="evm-choice" checked={choice === k} disabled={checked} onChange={() => setChoice(k)} />
                            <span className="letter">{LETTERS[k]}.</span>
                            <span className="text">{o}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </fieldset>
              )}

              {checked && (
                <div className={`banner ${ok ? 'banner-ok' : 'banner-bad'}`} role="status">
                  <strong>{ok ? '✓ Juste.' : '✗ Incorrect.'}</strong>{' '}
                  {ex.kind === 'numeric' && (
                    <>
                      Réponse attendue : <strong>{fr(ex.answer)}</strong> {ex.unit}
                    </>
                  )}
                </div>
              )}
              {checked && (
                <div className="explanation">
                  <p style={{ marginBottom: '0.25rem' }}>
                    <strong>Corrigé pas à pas</strong>
                  </p>
                  <ol style={{ margin: '0 0 0.5rem', paddingLeft: '1.25rem' }}>
                    {ex.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                  <p className="rule" style={{ margin: 0 }}>
                    {ex.interpretation}
                  </p>
                </div>
              )}
              {ex.kind === 'choice' && (
                <div className="row">
                  <span className="spacer" />
                  {checked ? (
                    <button type="button" className="btn btn-primary" onClick={next}>
                      Suivant
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary" disabled={!canCheck} onClick={validate}>
                      Valider
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        <aside className="card">
          <h2>Formules</h2>
          <table className="data small">
            <tbody>
              {FORMULAS.map(([f, d]) => (
                <tr key={f}>
                  <th scope="row" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {f}
                  </th>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
            L'examen 2026 contient peu de calculs : il teste surtout l'interprétation des indices et l'action du chef de projet.
          </p>
        </aside>
      </div>
    </main>
  )
}
