import { useCallback, useEffect, useState } from 'react'
import type { ReviewSummary } from '@shared/api'
import { LEITNER_INTERVALS_DAYS, MASTERED_BOX, MASTERY_STREAK } from '@shared/leitner'
import type { Question, Response } from '@shared/schema'
import { useApp } from '../App'
import { api, formatDate } from '../api'
import { Drill } from '../components/Drill'

export function ReviewErrors() {
  const { navigate } = useApp()
  const [summary, setSummary] = useState<ReviewSummary | null>(null)
  const [running, setRunning] = useState(false)
  const [score, setScore] = useState({ done: 0, ok: 0 })
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.review.summary().then(setSummary).catch((e) => setError(String(e)))
  }, [])
  useEffect(load, [load])

  const fetchNext = useCallback((exclude: string[]) => api.review.next(exclude), [])
  const record = useCallback(async (q: Question, r: Response, ok: boolean, ms: number) => {
    const card = await api.review.record(q.id, r, ok, ms)
    if (!card) return
    if (card.box >= MASTERED_BOX) return `Question acquise après ${MASTERY_STREAK} bonnes réponses d'affilée : elle sort de la révision.`
    if (!ok) return 'Retour en boîte 1 : elle reviendra à la prochaine révision.'
    return `Boîte ${card.box} sur ${LEITNER_INTERVALS_DAYS.length} : prochaine révision le ${formatDate(card.dueAt)}.`
  }, [])

  return (
    <main className="page" style={{ maxWidth: running ? 1300 : 860 }}>
      <header className="page-header">
        <h1>Révision des erreurs</h1>
        <div className="row">
          {running && (
            <>
              <span aria-live="polite">
                {score.done} révisée{score.done > 1 ? 's' : ''} · {score.ok} juste{score.ok > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setRunning(false)
                  load()
                }}
              >
                Terminer la révision
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={() => navigate({ name: 'home' })}>
            Accueil
          </button>
        </div>
      </header>

      {error && <p className="state-error">{error}</p>}
      {!summary && !error && <p className="state-loading" role="status">Chargement…</p>}

      {summary && !running && (
        <div className="stack">
          <section className="card stack">
            <p className="muted" style={{ margin: 0 }}>
              Chaque question ratée (en examen, en entraînement ou ici) entre en boîte 1. Une bonne réponse la fait monter d'une boîte et espace la
              révision suivante ({LEITNER_INTERVALS_DAYS.join(', ')} jours). Elle est acquise après {MASTERY_STREAK} bonnes réponses d'affilée ; une erreur la
              renvoie en boîte 1.
            </p>
            {summary.due > 0 ? (
              <div className="row">
                <strong style={{ fontSize: '1.2rem' }}>
                  {summary.due} question{summary.due > 1 ? 's' : ''} à revoir maintenant
                </strong>
                <span className="spacer" />
                <button type="button" className="btn btn-primary" onClick={() => setRunning(true)}>
                  Commencer la révision
                </button>
              </div>
            ) : (
              <div className="state-empty" style={{ padding: '1rem' }}>
                <p style={{ margin: 0 }}>
                  <strong>Aucune erreur à réviser maintenant.</strong>
                </p>
                <p style={{ margin: 0 }}>
                  {summary.nextDueAt
                    ? `Prochaine révision : ${formatDate(summary.nextDueAt)}.`
                    : summary.inQueue === 0
                      ? 'Les questions ratées en examen ou en entraînement apparaîtront ici.'
                      : ''}
                </p>
              </div>
            )}
          </section>

          <section className="card">
            <h2>Répartition</h2>
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Boîte</th>
                  <th scope="col">Intervalle</th>
                  <th scope="col" className="num">
                    Questions
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.byBox.map((n, i) => (
                  <tr key={i}>
                    <td>Boîte {i + 1}</td>
                    <td>
                      {LEITNER_INTERVALS_DAYS[i]} jour{LEITNER_INTERVALS_DAYS[i] > 1 ? 's' : ''}
                    </td>
                    <td className="num">{n}</td>
                  </tr>
                ))}
                <tr>
                  <td>Acquises</td>
                  <td>—</td>
                  <td className="num">{summary.mastered}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>
      )}

      {running && (
        <Drill
          fetchNext={fetchNext}
          record={record}
          onScore={setScore}
          emptyState={
            <>
              <p>Révision terminée : plus aucune question à revoir pour le moment.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setRunning(false)
                  load()
                }}
              >
                Retour au résumé
              </button>
            </>
          }
        />
      )}
    </main>
  )
}
