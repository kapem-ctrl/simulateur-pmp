import { useEffect, useState } from 'react'
import type { BankSummary, ReviewSummary } from '@shared/api'
import type { ExamMode } from '@shared/blueprint'
import { DOMAINS, DOMAIN_IDS } from '@shared/eco'
import { remainingMs, type ExamState } from '@shared/examEngine'
import { readiness, type ExamHistoryEntry } from '@shared/scoring'
import { useApp } from '../App'
import { api, formatDuration, pct } from '../api'
import { Dialog } from '../components/Dialog'

export function Home() {
  const { navigate } = useApp()
  const [summary, setSummary] = useState<BankSummary | null>(null)
  const [active, setActive] = useState<ExamState | null>(null)
  const [history, setHistory] = useState<ExamHistoryEntry[]>([])
  const [review, setReview] = useState<ReviewSummary | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmMode, setConfirmMode] = useState<ExamMode | null>(null)
  const [confirmAbandon, setConfirmAbandon] = useState(false)

  const load = () =>
    Promise.all([api.bank.summary(), api.exam.active(), api.exam.history(), api.review.summary()])
      .then(([s, a, h, r]) => {
        setReview(r)
        setSummary(s)
        setActive(a)
        setHistory(h)
      })
      .catch((e) => setError(String(e)))

  useEffect(() => {
    load()
  }, [])

  const start = async (mode: ExamMode) => {
    setBusy(true)
    setError('')
    try {
      const r = await api.exam.create(mode)
      if (r.ok) navigate({ name: 'exam', state: r.state })
      else setError(`${r.reason} ${r.shortages.join(' ; ')}`)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const onStart = (mode: ExamMode) => (active ? setConfirmMode(mode) : start(mode))
  const ready = readiness(history)

  if (error && !summary) return <p className="state-error">Erreur au chargement : {error}</p>
  if (!summary) return <p className="state-loading" role="status">Chargement…</p>

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>Simulateur PMP 2026</h1>
          <p className="muted" style={{ margin: 0 }}>
            Banque : {summary.total} questions, dont {summary.cases} études de cas ·{' '}
            {DOMAIN_IDS.map((d) => `${DOMAINS[d].fr} ${summary.byDomain[d]}`).join(' · ')}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => navigate({ name: 'dashboard' })}>
            Tableau de bord
          </button>
          <button type="button" className="btn" onClick={() => navigate({ name: 'history' })}>
            Historique
          </button>
          <button type="button" className="btn" onClick={() => navigate({ name: 'settings' })}>
            Réglages
          </button>
        </div>
      </header>

      {active && (
        <div className="banner banner-info row" style={{ marginBottom: '1.25rem' }} role="status">
          <div>
            <strong>{active.blueprint.label} en cours</strong> — question {active.index + 1} sur {active.items.length}, {formatDuration(remainingMs(active))}{' '}
            restantes.
          </div>
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={() => navigate({ name: 'exam', state: active })}>
            Reprendre l'examen
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setConfirmAbandon(true)}>
            Abandonner
          </button>
        </div>
      )}

      {error && (
        <p className="banner banner-bad" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </p>
      )}

      <div className={`banner ${ready.ready ? 'banner-ok' : ''}`} style={{ marginBottom: '1.25rem' }}>
        <strong>{ready.ready ? 'Prêt pour l\'examen' : 'Pas encore prêt'}</strong> — {ready.reason}
      </div>

      <div className="grid grid-2">
        <section className="card home-card">
          <h2>Examen blanc complet</h2>
          <p className="muted">180 questions (170 notées + 10 pretest), 240 minutes, 3 sections et 2 pauses de 10 minutes. Format de l'ECO 2026.</p>
          {!summary.full.ok && (
            <div className="banner banner-warn small">
              <p style={{ margin: 0 }}>
                Pas encore disponible : la banque compte {summary.total} questions, il en faut assez dans chaque domaine pour tirer 180 questions sans
                répétition. Il s'activera avec l'extension de la banque.
              </p>
              <details>
                <summary>Détail par domaine</summary>
                <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                  {summary.full.shortages.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </details>
            </div>
          )}
          <button type="button" className="btn btn-primary" disabled={!summary.full.ok || busy} onClick={() => onStart('full')}>
            Commencer l'examen complet
          </button>
        </section>

        <section className="card home-card">
          <h2>Mini-examen</h2>
          <p className="muted">60 questions en 80 minutes, 2 sections et 1 pause. Même répartition par domaine et par approche.</p>
          {!summary.mini.ok && <p className="banner banner-warn small">{summary.mini.shortages.join(' ; ')}</p>}
          <button type="button" className="btn btn-primary" disabled={!summary.mini.ok || busy} onClick={() => onStart('mini')}>
            Commencer le mini-examen
          </button>
        </section>

        <section className="card home-card">
          <h2>Entraînement ciblé</h2>
          <p className="muted">Filtrez par domaine, tâche ECO, approche, difficulté ou statut (jamais vues, ratées, marquées). Correction immédiate.</p>
          <button type="button" className="btn" onClick={() => navigate({ name: 'practice' })}>
            S'entraîner
          </button>
        </section>

        <section className="card home-card">
          <h2>Séries EVM</h2>
          <p className="muted">Calculs générés au hasard (CPI, SPI, EAC selon la situation, TCPI…) avec corrigé pas à pas, et questions d'interprétation.</p>
          <button type="button" className="btn" onClick={() => navigate({ name: 'evm' })}>
            Lancer une série
          </button>
        </section>

        <section className="card home-card">
          <h2>Mode Scrum et agile</h2>
          <p className="muted">Fiche mémo (rôles, événements, artefacts, Kanban, métriques, hybride) et entraînement ciblé sur l'agile.</p>
          <button type="button" className="btn" onClick={() => navigate({ name: 'agile' })}>
            Ouvrir
          </button>
        </section>

        <section className="card home-card">
          <h2>Révision des erreurs</h2>
          <p className="muted">
            {!review
              ? '…'
              : review.due > 0
                ? `${review.due} question${review.due > 1 ? 's' : ''} ratée${review.due > 1 ? 's' : ''} à revoir maintenant (répétition espacée).`
                : review.inQueue > 0
                  ? 'Aucune erreur à réviser maintenant. Les prochaines reviendront à leur date.'
                  : 'Aucune erreur à réviser. Les questions ratées apparaîtront ici.'}
          </p>
          <button type="button" className={`btn ${review?.due ? 'btn-primary' : ''}`} onClick={() => navigate({ name: 'review' })}>
            Réviser mes erreurs
          </button>
        </section>

        <section className="card home-card">
          <h2>Résultats</h2>
          <p className="muted">
            {history.length === 0
              ? 'Aucun examen terminé pour le moment.'
              : `${history.length} examen${history.length > 1 ? 's' : ''} terminé${history.length > 1 ? 's' : ''}, dernier score : ${pct(history[history.length - 1].pct)}.`}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => navigate({ name: 'dashboard' })}>
              Tableau de bord
            </button>
            <button type="button" className="btn" onClick={() => navigate({ name: 'history' })}>
              Historique
            </button>
          </div>
        </section>
      </div>

      {confirmMode && (
        <Dialog
          title="Un examen est déjà en cours"
          onClose={() => setConfirmMode(null)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmMode(null)} data-autofocus>
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  const m = confirmMode
                  setConfirmMode(null)
                  start(m)
                }}
              >
                Abandonner et commencer un nouvel examen
              </button>
            </>
          }
        >
          <p>L'examen en cours sera abandonné et ne comptera pas dans vos statistiques.</p>
        </Dialog>
      )}

      {confirmAbandon && active && (
        <Dialog
          title="Abandonner l'examen en cours ?"
          onClose={() => setConfirmAbandon(false)}
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirmAbandon(false)} data-autofocus>
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  setConfirmAbandon(false)
                  await api.exam.abandon(active.sessionId)
                  load()
                }}
              >
                Abandonner
              </button>
            </>
          }
        >
          <p>Il ne comptera pas dans vos statistiques. Cette action est définitive.</p>
        </Dialog>
      )}
    </main>
  )
}
