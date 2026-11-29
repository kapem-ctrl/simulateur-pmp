import { useCallback, useEffect, useState } from 'react'
import type { PracticeFilter } from '@shared/api'
import { DOMAINS, DOMAIN_IDS, type DomainId } from '@shared/eco'
import { useApp } from '../App'
import { api } from '../api'
import { Drill } from '../components/Drill'

export function Practice({ initialFilter }: { initialFilter?: PracticeFilter }) {
  const { navigate } = useApp()
  const [filter, setFilter] = useState<PracticeFilter>(initialFilter ?? { status: 'all' })
  const [count, setCount] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [run, setRun] = useState(0)
  const [score, setScore] = useState({ done: 0, ok: 0 })
  const [error, setError] = useState('')

  useEffect(() => {
    setCount(null)
    api.practice.count(filter).then(setCount).catch((e) => setError(String(e)))
  }, [filter])

  const fetchNext = useCallback((exclude: string[]) => api.practice.next(filter, exclude), [filter, run])
  const record = useCallback(async (q: { id: string }, r: Parameters<typeof api.practice.record>[1], ok: boolean, ms: number) => {
    await api.practice.record(q.id, r, ok, ms)
  }, [])
  const begin = () => {
    setRun((n) => n + 1)
    setRunning(true)
  }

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
                <option value="graphic">Graphique</option>
                <option value="matching">Appariement</option>
                <option value="enhanced_matching">Appariement amélioré</option>
                <option value="hotspot">Pointer-cliquer</option>
                <option value="dropdown">Liste déroulante</option>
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
    <main className="page" style={{ maxWidth: 1300 }}>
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
      <Drill
        key={run}
        fetchNext={fetchNext}
        record={record}
        onScore={setScore}
        emptyState={
          <>
            <p>Plus aucune question pour ces filtres dans cette série.</p>
            <button type="button" className="btn btn-primary" onClick={begin}>
              Recommencer
            </button>
          </>
        }
      />
    </main>
  )
}
