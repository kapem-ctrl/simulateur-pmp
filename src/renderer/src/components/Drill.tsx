import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { DOMAINS } from '@shared/eco'
import { isCorrect } from '@shared/scoring'
import type { CaseStudy, Question, Response } from '@shared/schema'
import { api } from '../api'
import { CasePanel } from './CasePanel'
import { Exhibit } from './Exhibit'
import { Explanation } from './Explanation'
import { FlagDialog } from './FlagDialog'
import { OptionList, toggleChoice } from './OptionList'

interface Props {
  /** Question suivante, en excluant celles déjà vues dans la série. */
  fetchNext: (exclude: string[]) => Promise<Question | null>
  /** Enregistre la tentative ; peut renvoyer un message affiché sous la correction. */
  record: (q: Question, response: Response, correct: boolean, timeMs: number) => Promise<ReactNode | void>
  /** Contenu affiché quand la série est épuisée. */
  emptyState: ReactNode
  onScore?: (s: { done: number; ok: number }) => void
}

/** Série de questions avec correction immédiate (entraînement ciblé et révision des erreurs). */
export function Drill({ fetchNext, record, emptyState, onScore }: Props) {
  const [q, setQ] = useState<Question | null>(null)
  const [caseData, setCaseData] = useState<CaseStudy | null>(null)
  const [response, setResponse] = useState<Response | undefined>()
  const [checked, setChecked] = useState(false)
  const [note, setNote] = useState<ReactNode>(null)
  const [seen, setSeen] = useState<string[]>([])
  const [score, setScore] = useState({ done: 0, ok: 0 })
  const [finished, setFinished] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const [error, setError] = useState('')
  const startedAt = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)

  const next = useCallback(
    async (exclude: string[]) => {
      setResponse(undefined)
      setChecked(false)
      setNote(null)
      try {
        const n = await fetchNext(exclude)
        if (!n) {
          setFinished(true)
          setQ(null)
          return
        }
        setQ(n)
        setCaseData(n.caseId ? ((await api.bank.getCases([n.caseId]))[0] ?? null) : null)
        startedAt.current = performance.now()
        setTimeout(() => heading.current?.focus(), 0)
      } catch (e) {
        setError(String(e))
      }
    },
    [fetchNext]
  )

  useEffect(() => {
    next([])
  }, [next])

  useEffect(() => onScore?.(score), [score, onScore])

  const validate = async () => {
    if (!q || !response || checked) return
    const ok = isCorrect(q, response)
    setChecked(true)
    setScore((s) => ({ done: s.done + 1, ok: s.ok + (ok ? 1 : 0) }))
    setSeen((s) => [...s, q.id])
    try {
      const msg = await record(q, response, ok, performance.now() - startedAt.current)
      if (msg) setNote(msg)
    } catch (e) {
      setError(`Réponse non enregistrée : ${String(e)}`)
    }
  }

  // Raccourcis : lettres ou chiffres pour répondre, Entrée pour valider puis passer à la suivante
  useEffect(() => {
    if (!q) return
    const onKey = (e: KeyboardEvent) => {
      if (flagging || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement
      if (target.closest('input[type="text"], textarea, select')) return
      const k = e.key.toLowerCase()
      // Sur un bouton, Entrée et Espace gardent leur comportement natif
      if ((k === 'enter' || k === ' ') && target.closest('button')) return
      if (k === 'enter') {
        e.preventDefault()
        if (!checked && response) validate()
        else if (checked) next([...seen])
        return
      }
      if (checked || (q.interaction !== 'single' && q.interaction !== 'multiple')) return
      let idx = -1
      if (/^[1-6]$/.test(k)) idx = Number(k) - 1
      else if (/^[a-f]$/.test(k)) idx = k.charCodeAt(0) - 97
      if (idx >= 0 && idx < q.options.length) {
        e.preventDefault()
        setResponse((r) => toggleChoice(q, r, q.options[idx].id))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (error) return <p className="state-error">{error}</p>
  if (finished) return <div className="card state-empty">{emptyState}</div>
  if (!q) return <p className="state-loading" role="status">Chargement…</p>

  const ok = checked && isCorrect(q, response)
  return (
    <div className={caseData ? 'grid grid-2' : ''} style={caseData ? { alignItems: 'start' } : undefined}>
      {caseData && (
        <div className="card" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
          <CasePanel data={caseData} />
        </div>
      )}
      <section className="card">
        <h2 ref={heading} tabIndex={-1} className="small muted" style={{ fontWeight: 600 }}>
          {DOMAINS[q.domain].fr} · tâche {q.task}
        </h2>
        <div className="stem">{q.stem}</div>
        {q.chart && <Exhibit data={q.chart} />}
        {(q.interaction === 'single' || q.interaction === 'multiple') && (
          <OptionList question={q} order={q.options.map((o) => o.id)} response={response} onChange={checked ? undefined : setResponse} reveal={checked} />
        )}
        {checked && (
          <div className={`verdict-banner banner ${ok ? 'banner-ok' : 'banner-bad'}`} role="status" style={{ marginTop: '1rem' }}>
            {ok ? '✓ Bonne réponse.' : '✗ Réponse incorrecte.'}
            {note && <div className="small" style={{ fontWeight: 400, marginTop: '0.25rem' }}>{note}</div>}
          </div>
        )}
        {checked && <Explanation question={q} />}
        <div className="row" style={{ marginTop: '1rem' }}>
          <button type="button" className="btn btn-sm" onClick={() => setFlagging(true)}>
            Signaler cette question
          </button>
          <span className="spacer" />
          {!checked ? (
            <button type="button" className="btn btn-primary" disabled={!response} onClick={validate}>
              Valider <kbd>Entrée</kbd>
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => next([...seen])}>
              Question suivante <kbd>Entrée</kbd>
            </button>
          )}
        </div>
      </section>
      {flagging && <FlagDialog questionId={q.id} onClose={() => setFlagging(false)} />}
    </div>
  )
}
