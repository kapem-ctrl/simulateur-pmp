import { useEffect, useRef, useState } from 'react'
import type { PracticeFilter } from '@shared/api'
import { DOMAINS, DOMAIN_IDS, type DomainId } from '@shared/eco'
import { isCorrect } from '@shared/scoring'
import type { CaseStudy, Question, Response } from '@shared/schema'
import { useApp } from '../App'
import { api } from '../api'
import { CasePanel } from '../components/CasePanel'
import { Exhibit } from '../components/Exhibit'
import { Explanation } from '../components/Explanation'
import { FlagDialog } from '../components/FlagDialog'
import { OptionList, toggleChoice } from '../components/OptionList'

export function Practice() {
  const { navigate } = useApp()
  const [filter, setFilter] = useState<PracticeFilter>({ status: 'all' })
  const [count, setCount] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [q, setQ] = useState<Question | null>(null)
  const [caseData, setCaseData] = useState<CaseStudy | null>(null)
  const [response, setResponse] = useState<Response | undefined>()
  const [checked, setChecked] = useState(false)
  const [seen, setSeen] = useState<string[]>([])
  const [score, setScore] = useState({ done: 0, ok: 0 })
  const [finished, setFinished] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const [error, setError] = useState('')
  const startedAt = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    setCount(null)
    api.practice.count(filter).then(setCount).catch((e) => setError(String(e)))
  }, [filter])

  const next = async (exclude = seen) => {
    setResponse(undefined)
    setChecked(false)
    const n = await api.practice.next(filter, exclude)
    if (!n) {
      setFinished(true)
      setQ(null)
      return
    }
    setQ(n)
    setCaseData(n.caseId ? ((await api.bank.getCases([n.caseId]))[0] ?? null) : null)
    startedAt.current = performance.now()
    setTimeout(() => heading.current?.focus(), 0)
  }

  const begin = () => {
    setRunning(true)
    setFinished(false)
    setSeen([])
    setScore({ done: 0, ok: 0 })
    next([])
  }

  const validate = async () => {
    if (!q || !response) return
    const ok = isCorrect(q, response)
    setChecked(true)
    setScore((s) => ({ done: s.done + 1, ok: s.ok + (ok ? 1 : 0) }))
    setSeen((s) => [...s, q.id])
    await api.practice.record(q.id, response, ok, performance.now() - startedAt.current)
  }

  // Raccourcis : lettres pour répondre, Entrée pour valider puis passer à la suivante
  useEffect(() => {
    if (!running || !q) return
    const onKey = (e: KeyboardEvent) => {
      if (flagging || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input[type="text"], textarea, select')) return
      const k = e.key.toLowerCase()
      if (k === 'enter') {
        e.preventDefault()
        if (!checked && response) validate()
        else if (checked) next()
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

  const set = (patch: Partial<PracticeFilter>) => setFilter((f) => ({ ...f, ...patch }))
  const domain = filter.domain as DomainId | undefined

  if (!running) {
    return (
      <main className="page" style={{ maxWidth: 860 }}>
        <header className="page-header">
          <h1>Entraînement ciblé</h1>
          <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
            Accueil
          </button>
        </header>
        <div className="card stack">
          <div className="grid grid-3">
            <label className="field">
              Domaine
              <select value={filter.domain ?? ''} onChange={(e) => set({ domain: (e.target.value || undefined) as DomainId | undefined, task: undefined })}>
                <option value="">Tous</option>
                {DOMAIN_IDS.map((d) => (
                  <option key={d} value={d}>
                    {DOMAINS[d].fr} ({DOMAINS[d].en})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Tâche ECO
              <select value={filter.task ?? ''} disabled={!domain} onChange={(e) => set({ task: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Toutes</option>
                {domain &&
                  DOMAINS[domain].tasks.map((t) => (
                    <option key={t.n} value={t.n}>
                      {t.n}. {t.fr}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              Approche
              <select value={filter.approach ?? ''} onChange={(e) => set({ approach: (e.target.value || undefined) as PracticeFilter['approach'] })}>
                <option value="">Toutes</option>
                <option value="predictive">Prédictive</option>
                <option value="agile">Agile</option>
                <option value="hybrid">Hybride</option>
              </select>
            </label>
            <label className="field">
              Type
              <select value={filter.type ?? ''} onChange={(e) => set({ type: (e.target.value || undefined) as PracticeFilter['type'] })}>
                <option value="">Tous</option>
                <option value="single">QCM réponse unique</option>
                <option value="multiple">Réponses multiples</option>
                <option value="case">Étude de cas</option>
              </select>
            </label>
            <label className="field">
              Difficulté
              <select value={filter.difficulty ?? ''} onChange={(e) => set({ difficulty: e.target.value ? (Number(e.target.value) as 1 | 2 | 3) : undefined })}>
                <option value="">Toutes</option>
                <option value="1">Facile</option>
                <option value="2">Moyenne</option>
                <option value="3">Difficile</option>
              </select>
            </label>
            <label className="field">
              Statut
              <select value={filter.status ?? 'all'} onChange={(e) => set({ status: e.target.value as PracticeFilter['status'] })}>
                <option value="all">Toutes</option>
                <option value="unseen">Jamais vues</option>
                <option value="missed">Ratées (dernière tentative)</option>
                <option value="flagged">Marquées en examen</option>
              </select>
            </label>
          </div>
          {error && <p className="state-error">{error}</p>}
          <div className="row">
            <span aria-live="polite">{count === null ? 'Calcul…' : `${count} question${count > 1 ? 's' : ''} correspondante${count > 1 ? 's' : ''}`}</span>
            <span className="spacer" />
            <button type="button" className="btn btn-primary" disabled={!count} onClick={begin}>
              Commencer
            </button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="page" style={{ maxWidth: caseData ? 1300 : 900 }}>
      <header className="page-header">
        <h1>Entraînement ciblé</h1>
        <div className="row">
          <span aria-live="polite">
            {score.done} répondue{score.done > 1 ? 's' : ''} · {score.done ? Math.round((score.ok / score.done) * 100) : 0} % de réussite
          </span>
          <button type="button" className="btn" onClick={() => setRunning(false)}>
            Changer les filtres
          </button>
          <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
            Accueil
          </button>
        </div>
      </header>

      {finished ? (
        <div className="card state-empty">
          <p>Plus aucune question pour ces filtres dans cette série.</p>
          <button type="button" className="btn btn-primary" onClick={begin}>
            Recommencer
          </button>
        </div>
      ) : !q ? (
        <p className="state-loading">Chargement…</p>
      ) : (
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
              <OptionList
                question={q}
                order={q.options.map((o) => o.id)}
                response={response}
                onChange={checked ? undefined : setResponse}
                reveal={checked}
              />
            )}
            {checked && (
              <p className={`verdict-banner banner ${isCorrect(q, response) ? 'banner-ok' : 'banner-bad'}`} role="status" style={{ marginTop: '1rem' }}>
                {isCorrect(q, response) ? 'Bonne réponse.' : 'Réponse incorrecte.'}
              </p>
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
                <button type="button" className="btn btn-primary" onClick={() => next()}>
                  Question suivante <kbd>Entrée</kbd>
                </button>
              )}
            </div>
          </section>
        </div>
      )}
      {flagging && q && <FlagDialog questionId={q.id} onClose={() => setFlagging(false)} />}
    </main>
  )
}
